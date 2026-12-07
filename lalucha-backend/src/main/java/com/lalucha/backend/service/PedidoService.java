package com.lalucha.backend.service;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;

/**
 * Pedidos con recojo en tienda y pasarela de pago simulada (HU-08).
 *
 * Flujo: el cliente elige la sede y paga -> PAGADO -> EN_PREPARACION -> LISTO -> ENTREGADO.
 * El personal puede CANCELAR antes de entregar (el pago queda REEMBOLSADO).
 * Para entregar, el personal pide al cliente el codigo de recojo de 4 digitos que recibio al pagar.
 *
 * Pasarela simulada (no hay cobro real ni se guardan datos de tarjeta):
 *  - Tarjeta: al servidor solo llegan la marca y los ultimos 4 digitos. Terminada en 0002 = rechazada.
 *  - Yape: celular de 9 digitos y codigo de aprobacion de 6 digitos. Codigo 000000 = rechazado.
 * El precio de cada producto se toma siempre de la base de datos, no del navegador.
 */
@Service
public class PedidoService {

    public static final List<String> ESTADOS_ACTIVOS = List.of("PAGADO", "EN_PREPARACION", "LISTO");
    public static final Set<String> MARCAS = Set.of("VISA", "MASTERCARD", "AMEX", "DINERS");

    /** Transiciones que puede hacer el personal desde el panel. */
    private static final Map<String, List<String>> TRANSICIONES = Map.of(
            "PAGADO", List.of("EN_PREPARACION", "CANCELADO"),
            "EN_PREPARACION", List.of("LISTO", "CANCELADO"),
            "LISTO", List.of("ENTREGADO", "CANCELADO"));

    private static final Map<String, String> NOMBRE_ESTADO = Map.of(
            "PAGADO", "Pagado",
            "EN_PREPARACION", "En preparación",
            "LISTO", "Listo para recoger",
            "ENTREGADO", "Entregado",
            "CANCELADO", "Cancelado");

    private static final String ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final JdbcTemplate jdbc;
    private final EmailService correo;
    private final SecureRandom azar = new SecureRandom();

    public PedidoService(JdbcTemplate jdbc, EmailService correo) {
        this.jdbc = jdbc;
        this.correo = correo;
    }

    // ---------------------------------------------------------------- datos de entrada y salida

    public record ItemPedido(
            @NotNull(message = "El producto es obligatorio.")
            @Positive(message = "El producto no es válido.") Long productoId,
            @NotNull(message = "La cantidad es obligatoria.")
            @Min(value = 1, message = "La cantidad mínima es 1.")
            @Max(value = 20, message = "La cantidad máxima por producto es 20.") Integer cantidad) {
    }

    public record DatosPago(
            @NotBlank(message = "Elige el medio de pago.")
            @Pattern(regexp = "TARJETA|YAPE", message = "El medio de pago debe ser TARJETA o YAPE.") String metodo,
            String marca,
            @Pattern(regexp = "\\d{4}", message = "Los últimos 4 dígitos de la tarjeta no son válidos.") String ultimos4,
            @Size(max = 80, message = "El nombre del titular es demasiado largo.") String titular,
            @Pattern(regexp = "9\\d{8}", message = "El celular de Yape debe tener 9 dígitos y empezar con 9.") String celular,
            @Pattern(regexp = "\\d{6}", message = "El código de aprobación de Yape tiene 6 dígitos.") String codigoAprobacion) {
    }

    public record DatosCheckout(
            @NotBlank(message = "Elige la sede donde recogerás tu pedido.") String sede,
            @NotEmpty(message = "Tu carrito está vacío.")
            @Size(max = 30, message = "El pedido tiene demasiados productos distintos.") List<@Valid ItemPedido> items,
            @NotNull(message = "Faltan los datos del pago.") @Valid DatosPago pago,
            @Size(max = 255, message = "La nota no puede superar los 255 caracteres.") String notas) {
    }

    public record CambioEstado(
            @NotBlank(message = "Indica el nuevo estado.") String estado,
            @Size(max = 255, message = "El comentario no puede superar los 255 caracteres.") String comentario,
            String codigoRecojo) {
    }

    public record SedeVista(String codigo, String nombre, String ciudad, String direccion, String referencia,
                            int tiempoPreparacionMin) {
    }

    public record DetalleVista(String producto, int cantidad, BigDecimal precioUnitario, BigDecimal subtotal) {
    }

    public record HistorialVista(String estadoAnterior, String estadoNuevo, String usuario, String comentario,
                                 OffsetDateTime fecha) {
    }

    public record PedidoVista(Long id, String codigo, String estado, String estadoNombre,
                              String sedeCodigo, String sedeNombre, String sedeDireccion,
                              String codigoRecojo, BigDecimal total, String metodoPago, String referenciaPago,
                              String estadoPago, String cliente, String clienteEmail, String clienteTelefono,
                              String notas, OffsetDateTime creadoEn, OffsetDateTime recojoEstimado,
                              OffsetDateTime listoEn, OffsetDateTime entregadoEn, String motivoCancelacion,
                              List<String> siguientesEstados, List<DetalleVista> detalle,
                              List<HistorialVista> historial) {
    }

    private record Usuario(Long id, String nombre, String email) {
    }

    private record Linea(Long productoId, String nombre, int cantidad, BigDecimal precio) {
        BigDecimal subtotal() {
            return precio.multiply(BigDecimal.valueOf(cantidad)).setScale(2, RoundingMode.HALF_UP);
        }
    }

    // ---------------------------------------------------------------- consultas

    @Transactional(readOnly = true)
    public List<SedeVista> sedes() {
        return jdbc.query("""
                SELECT codigo, nombre, ciudad, direccion, referencia, tiempo_preparacion_min
                FROM sedes WHERE activa ORDER BY id
                """, (rs, i) -> new SedeVista(rs.getString("codigo"), rs.getString("nombre"),
                rs.getString("ciudad"), rs.getString("direccion"), rs.getString("referencia"),
                rs.getInt("tiempo_preparacion_min")));
    }

    @Transactional(readOnly = true)
    public List<PedidoVista> misPedidos(String email) {
        List<Long> ids = jdbc.queryForList("""
                SELECT p.id FROM pedidos p
                JOIN clientes c ON c.id = p.cliente_id
                JOIN usuarios u ON u.id = c.usuario_id
                WHERE lower(u.email) = lower(?)
                ORDER BY p.created_at DESC
                LIMIT 20
                """, Long.class, email);
        return ids.stream().map(this::vista).toList();
    }

    /**
     * Bandeja del personal. estado: ACTIVOS (por defecto: pagados, en preparacion y listos),
     * TODOS, o un estado puntual. Los activos salen del mas antiguo al mas nuevo (orden de atencion).
     */
    @Transactional(readOnly = true)
    public List<PedidoVista> bandeja(String sede, String estado) {
        String filtroEstado = texto(estado) == null ? "ACTIVOS" : estado.trim().toUpperCase();
        StringBuilder sql = new StringBuilder("""
                SELECT p.id FROM pedidos p LEFT JOIN sedes s ON s.id = p.sede_id WHERE 1 = 1
                """);
        List<Object> args = new ArrayList<>();
        if (texto(sede) != null) {
            sql.append(" AND s.codigo = ?");
            args.add(sede.trim().toUpperCase());
        }
        switch (filtroEstado) {
            case "ACTIVOS" -> sql.append(" AND p.estado IN ('PAGADO', 'EN_PREPARACION', 'LISTO') ORDER BY p.created_at ASC");
            case "TODOS" -> sql.append(" ORDER BY p.created_at DESC");
            default -> {
                if (!NOMBRE_ESTADO.containsKey(filtroEstado)) {
                    throw new IllegalArgumentException("El estado " + filtroEstado + " no existe.");
                }
                sql.append(" AND p.estado = ? ORDER BY p.created_at DESC");
                args.add(filtroEstado);
            }
        }
        sql.append(" LIMIT 100");
        List<Long> ids = jdbc.queryForList(sql.toString(), Long.class, args.toArray());
        return ids.stream().map(this::vista).toList();
    }

    // ---------------------------------------------------------------- checkout

    @Transactional
    public PedidoVista crearPedido(String email, DatosCheckout datos) {
        Usuario cliente = usuario(email);

        Map<String, Object> sede = jdbc.queryForList("""
                SELECT id, nombre, direccion, tiempo_preparacion_min FROM sedes WHERE codigo = ? AND activa
                """, datos.sede().trim().toUpperCase()).stream().findFirst()
                .orElseThrow(() -> new IllegalArgumentException("La sede elegida no existe o no está disponible."));

        // Un mismo producto agregado dos veces se suma en una sola linea
        Map<Long, Integer> cantidades = new LinkedHashMap<>();
        for (ItemPedido item : datos.items()) {
            cantidades.merge(item.productoId(), item.cantidad(), Integer::sum);
        }

        List<Linea> lineas = new ArrayList<>();
        for (Map.Entry<Long, Integer> e : cantidades.entrySet()) {
            if (e.getValue() > 20) {
                throw new IllegalArgumentException("La cantidad máxima por producto es 20.");
            }
            Map<String, Object> p = jdbc.queryForList("""
                    SELECT nombre, precio, precio_oferta, activo FROM productos WHERE id = ?
                    """, e.getKey()).stream().findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Uno de los productos ya no existe en la carta."));
            if (!Boolean.TRUE.equals(p.get("activo"))) {
                throw new IllegalArgumentException("El producto " + p.get("nombre") + " ya no está disponible.");
            }
            BigDecimal precio = (BigDecimal) p.get("precio");
            BigDecimal oferta = (BigDecimal) p.get("precio_oferta");
            if (oferta != null && oferta.compareTo(precio) < 0) {
                precio = oferta;
            }
            lineas.add(new Linea(e.getKey(), (String) p.get("nombre"), e.getValue(), precio));
        }

        BigDecimal total = lineas.stream().map(Linea::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        // Pasarela simulada: si no aprueba, no se registra nada
        String referencia = autorizarPago(datos.pago());

        Long clienteId = jdbc.queryForList("SELECT id FROM clientes WHERE usuario_id = ?", Long.class, cliente.id())
                .stream().findFirst()
                .orElseGet(() -> jdbc.queryForObject(
                        "INSERT INTO clientes (usuario_id) VALUES (?) RETURNING id", Long.class, cliente.id()));

        long numero = jdbc.queryForObject("SELECT nextval('pedido_codigo_seq')", Long.class);
        String codigo = String.format("LL-%d-%05d", LocalDate.now(HorarioLaboral.LIMA).getYear(), numero);
        String codigoRecojo = String.format("%04d", azar.nextInt(10_000));

        Long pedidoId = jdbc.queryForObject("""
                INSERT INTO pedidos (codigo, cliente_id, estado, tipo_entrega, subtotal, costo_envio, total,
                                     notas, sede_id, codigo_recojo)
                VALUES (?, ?, 'PAGADO', 'RECOJO', ?, 0, ?, ?, ?, ?)
                RETURNING id
                """, Long.class, codigo, clienteId, total, total, texto(datos.notas()),
                ((Number) sede.get("id")).longValue(), codigoRecojo);

        for (Linea l : lineas) {
            jdbc.update("""
                    INSERT INTO pedido_detalle (pedido_id, producto_id, cantidad, precio_unitario, subtotal)
                    VALUES (?, ?, ?, ?, ?)
                    """, pedidoId, l.productoId(), l.cantidad(), l.precio(), l.subtotal());
        }

        jdbc.update("""
                INSERT INTO pagos (pedido_id, metodo, estado, monto, referencia_pasarela, pagado_en)
                VALUES (?, ?, 'APROBADO', ?, ?, NOW())
                """, pedidoId, datos.pago().metodo(), total, referencia);

        registrarHistorial(pedidoId, null, "PAGADO", cliente.id(), "Pago aprobado (pasarela simulada).");

        PedidoVista vista = vista(pedidoId);
        despuesDeConfirmar(() -> correo.enviarAviso(cliente.email(),
                "Pedido " + codigo + " confirmado - La Lucha",
                "Hola " + cliente.nombre() + ",\n\n"
                        + "Recibimos tu pago de S/ " + total + ". Tu pedido " + codigo + " ya está en cola.\n\n"
                        + "Recojo en: " + sede.get("nombre") + " (" + sede.get("direccion") + ")\n"
                        + "Tiempo estimado de preparación: " + sede.get("tiempo_preparacion_min") + " minutos.\n"
                        + "Código de recojo: " + codigoRecojo + "\n\n"
                        + "Te avisaremos por este medio cuando esté listo. Al llegar, muestra el código de recojo "
                        + "en caja.\n\nLa Lucha Sanguchería Criolla"));
        return vista;
    }

    /** Devuelve la referencia de la operacion o lanza PagoRechazadoException. */
    private String autorizarPago(DatosPago pago) {
        if ("TARJETA".equals(pago.metodo())) {
            String marca = texto(pago.marca()) == null ? null : pago.marca().trim().toUpperCase();
            if (marca == null || !MARCAS.contains(marca)) {
                throw new IllegalArgumentException("No reconocemos la marca de la tarjeta.");
            }
            if (pago.ultimos4() == null) {
                throw new IllegalArgumentException("Faltan los datos de la tarjeta.");
            }
            if ("0002".equals(pago.ultimos4())) {
                throw new PagoRechazadoException("Pago rechazado: la tarjeta no tiene fondos suficientes. "
                        + "Prueba con otra tarjeta o paga con Yape.");
            }
            return "SIM-" + referencia() + " " + marca + " ****" + pago.ultimos4();
        }
        if (pago.celular() == null || pago.codigoAprobacion() == null) {
            throw new IllegalArgumentException("Ingresa tu celular y el código de aprobación de Yape.");
        }
        if ("000000".equals(pago.codigoAprobacion())) {
            throw new PagoRechazadoException("Pago rechazado: el código de aprobación de Yape no es válido "
                    + "o ya venció. Genera uno nuevo en tu app de Yape.");
        }
        return "SIM-" + referencia() + " YAPE ***" + pago.celular().substring(6);
    }

    // ---------------------------------------------------------------- gestion del personal

    @Transactional
    public PedidoVista cambiarEstado(Long id, String email, CambioEstado cambio) {
        Usuario personal = usuario(email);
        Map<String, Object> pedido = jdbc.queryForList(
                        "SELECT estado, codigo, codigo_recojo FROM pedidos WHERE id = ? FOR UPDATE", id)
                .stream().findFirst()
                .orElseThrow(() -> new NoSuchElementException("El pedido no existe."));

        String actual = (String) pedido.get("estado");
        String nuevo = cambio.estado().trim().toUpperCase();
        if (!TRANSICIONES.getOrDefault(actual, List.of()).contains(nuevo)) {
            throw new TransicionNoValidaException("El pedido está " + nombre(actual).toLowerCase()
                    + " y no puede pasar a " + nombre(nuevo).toLowerCase() + ".");
        }

        String comentario = texto(cambio.comentario());
        switch (nuevo) {
            case "LISTO" -> jdbc.update("UPDATE pedidos SET estado = 'LISTO', listo_en = NOW() WHERE id = ?", id);
            case "ENTREGADO" -> {
                String codigo = cambio.codigoRecojo() == null ? "" : cambio.codigoRecojo().trim();
                if (!codigo.equals(pedido.get("codigo_recojo"))) {
                    throw new IllegalArgumentException("El código de recojo no coincide. Pídele al cliente "
                            + "el código de 4 dígitos que recibió al pagar.");
                }
                jdbc.update("UPDATE pedidos SET estado = 'ENTREGADO', entregado_en = NOW() WHERE id = ?", id);
            }
            case "CANCELADO" -> {
                if (comentario == null) {
                    throw new IllegalArgumentException("Indica el motivo de la cancelación.");
                }
                jdbc.update("UPDATE pedidos SET estado = 'CANCELADO', motivo_cancelacion = ? WHERE id = ?",
                        comentario, id);
                jdbc.update("UPDATE pagos SET estado = 'REEMBOLSADO' WHERE pedido_id = ? AND estado = 'APROBADO'",
                        id);
            }
            default -> jdbc.update("UPDATE pedidos SET estado = ? WHERE id = ?", nuevo, id);
        }
        registrarHistorial(id, actual, nuevo, personal.id(), comentario);

        PedidoVista vista = vista(id);
        if ("LISTO".equals(nuevo)) {
            despuesDeConfirmar(() -> correo.enviarAviso(vista.clienteEmail(),
                    "Tu pedido " + vista.codigo() + " está listo - La Lucha",
                    "Hola " + vista.cliente() + ",\n\n"
                            + "Tu pedido " + vista.codigo() + " ya está listo para recoger en "
                            + vista.sedeNombre() + " (" + vista.sedeDireccion() + ").\n\n"
                            + "Muestra en caja tu código de recojo: " + vista.codigoRecojo() + "\n\n"
                            + "La Lucha Sanguchería Criolla"));
        } else if ("CANCELADO".equals(nuevo)) {
            despuesDeConfirmar(() -> correo.enviarAviso(vista.clienteEmail(),
                    "Pedido " + vista.codigo() + " cancelado - La Lucha",
                    "Hola " + vista.cliente() + ",\n\n"
                            + "Tu pedido " + vista.codigo() + " fue cancelado. Motivo: " + comentario + "\n"
                            + "El pago de S/ " + vista.total() + " queda registrado para su devolución.\n\n"
                            + "Si tienes dudas, escríbenos desde el Centro de ayuda de la tienda.\n\n"
                            + "La Lucha Sanguchería Criolla"));
        }
        return vista;
    }

    // ---------------------------------------------------------------- apoyo

    private PedidoVista vista(Long id) {
        Map<String, Object> p = jdbc.queryForMap("""
                SELECT p.id, p.codigo, p.estado, p.codigo_recojo, p.total, p.notas, p.created_at, p.listo_en,
                       p.entregado_en, p.motivo_cancelacion,
                       s.codigo AS sede_codigo, s.nombre AS sede_nombre, s.direccion AS sede_direccion,
                       COALESCE(s.tiempo_preparacion_min, 20) AS tiempo_prep,
                       trim(u.nombres || ' ' || u.apellidos) AS cliente, u.email, u.telefono,
                       pg.metodo, pg.referencia_pasarela, pg.estado AS estado_pago
                FROM pedidos p
                JOIN clientes c ON c.id = p.cliente_id
                JOIN usuarios u ON u.id = c.usuario_id
                LEFT JOIN sedes s ON s.id = p.sede_id
                LEFT JOIN LATERAL (SELECT metodo, referencia_pasarela, estado FROM pagos
                                   WHERE pedido_id = p.id ORDER BY id DESC LIMIT 1) pg ON TRUE
                WHERE p.id = ?
                """, id);

        List<DetalleVista> detalle = jdbc.query("""
                SELECT pr.nombre, d.cantidad, d.precio_unitario, d.subtotal
                FROM pedido_detalle d JOIN productos pr ON pr.id = d.producto_id
                WHERE d.pedido_id = ? ORDER BY d.id
                """, (rs, i) -> new DetalleVista(rs.getString(1), rs.getInt(2), rs.getBigDecimal(3),
                rs.getBigDecimal(4)), id);

        List<HistorialVista> historial = jdbc.query("""
                SELECT h.estado_anterior, h.estado_nuevo, trim(u.nombres || ' ' || u.apellidos), h.comentario,
                       h.created_at
                FROM pedido_historial h LEFT JOIN usuarios u ON u.id = h.usuario_id
                WHERE h.pedido_id = ? ORDER BY h.created_at, h.id
                """, (rs, i) -> new HistorialVista(rs.getString(1), rs.getString(2), rs.getString(3),
                rs.getString(4), rs.getObject(5, OffsetDateTime.class)), id);

        String estado = (String) p.get("estado");
        OffsetDateTime creado = fecha(p.get("created_at"));
        OffsetDateTime estimado = creado == null ? null
                : creado.plusMinutes(((Number) p.get("tiempo_prep")).longValue());

        return new PedidoVista(id, (String) p.get("codigo"), estado, nombre(estado),
                (String) p.get("sede_codigo"), (String) p.get("sede_nombre"), (String) p.get("sede_direccion"),
                (String) p.get("codigo_recojo"), (BigDecimal) p.get("total"), (String) p.get("metodo"),
                (String) p.get("referencia_pasarela"), (String) p.get("estado_pago"), (String) p.get("cliente"),
                (String) p.get("email"), (String) p.get("telefono"), (String) p.get("notas"), creado, estimado,
                fecha(p.get("listo_en")), fecha(p.get("entregado_en")), (String) p.get("motivo_cancelacion"),
                TRANSICIONES.getOrDefault(estado, List.of()), detalle, historial);
    }

    private void registrarHistorial(Long pedidoId, String anterior, String nuevo, Long usuarioId, String comentario) {
        jdbc.update("""
                INSERT INTO pedido_historial (pedido_id, estado_anterior, estado_nuevo, usuario_id, comentario)
                VALUES (?, ?, ?, ?, ?)
                """, pedidoId, anterior, nuevo, usuarioId, comentario);
    }

    private Usuario usuario(String email) {
        return jdbc.query("""
                        SELECT id, trim(nombres || ' ' || apellidos) AS nombre, email
                        FROM usuarios WHERE lower(email) = lower(?) AND activo
                        """, (rs, i) -> new Usuario(rs.getLong("id"), rs.getString("nombre"), rs.getString("email")),
                email).stream().findFirst().orElseThrow(() -> new NoSuchElementException("El usuario no existe."));
    }

    /** Los correos salen solo si el pedido quedo guardado, y nunca hacen fallar la operacion. */
    private void despuesDeConfirmar(Runnable envio) {
        Runnable seguro = () -> {
            try {
                envio.run();
            } catch (RuntimeException e) {
                System.out.println("No se pudo enviar el aviso del pedido: " + e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    new Thread(seguro, "aviso-pedido").start();
                }
            });
        } else {
            new Thread(seguro, "aviso-pedido").start();
        }
    }

    private String referencia() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            sb.append(ALFABETO.charAt(azar.nextInt(ALFABETO.length())));
        }
        return sb.toString();
    }

    private static OffsetDateTime fecha(Object valor) {
        if (valor == null) {
            return null;
        }
        if (valor instanceof OffsetDateTime odt) {
            return odt;
        }
        if (valor instanceof java.sql.Timestamp ts) {
            return ts.toInstant().atOffset(java.time.ZoneOffset.UTC);
        }
        return null;
    }

    private static String nombre(String estado) {
        return NOMBRE_ESTADO.getOrDefault(estado, estado);
    }

    private static String texto(String valor) {
        return valor == null || valor.isBlank() ? null : valor.trim();
    }
}
