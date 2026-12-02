package com.lalucha.backend.service;

import com.lalucha.backend.model.AuditoriaAcceso;
import com.lalucha.backend.model.Rol;
import com.lalucha.backend.model.Solicitud;
import com.lalucha.backend.model.SolicitudHistorial;
import com.lalucha.backend.model.TipoSolicitud;
import com.lalucha.backend.model.Usuario;
import com.lalucha.backend.repository.AuditoriaAccesoRepository;
import com.lalucha.backend.repository.RolRepository;
import com.lalucha.backend.repository.SolicitudHistorialRepository;
import com.lalucha.backend.repository.SolicitudRepository;
import com.lalucha.backend.repository.TipoSolicitudRepository;
import com.lalucha.backend.repository.UsuarioRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * Gestion de solicitudes de servicio (diseno de la Semana 10, mejora 3 del APF3).
 *
 * Ciclo de vida: REGISTRADA -> VALIDADA (automatica) -> [APROBADA | RECHAZADA] -> RESUELTA -> CERRADA.
 * - REQ-INFO-01 no necesita aprobacion: el personal (STAFF o ADMIN) responde y queda RESUELTA.
 * - REQ-ACC-01 y REQ-ACC-02 necesitan que un ADMIN distinto del solicitante apruebe, y que
 *   otro ADMIN distinto del aprobador ejecute (segregacion de funciones, SoD).
 * - Al ejecutar REQ-ACC-01 se cambia el rol del solicitante y se deja constancia en
 *   auditoria_accesos (cadena SHA-256) dentro de la misma transaccion.
 * - El solicitante cierra la solicitud con una encuesta de satisfaccion (1 a 5).
 * Cada cambio de estado queda en solicitud_historial, que es de solo insercion.
 */
@Service
public class SolicitudService {

    public static final List<String> CATEGORIAS_CONSULTA =
            List.of("ESTADO_PEDIDO", "PRODUCTO_ALERGENOS", "HORARIO_DELIVERY");
    public static final List<String> ROLES_PERSONAL = List.of("STAFF", "ADMIN");

    private final SolicitudRepository solicitudes;
    private final SolicitudHistorialRepository historial;
    private final AuditoriaAccesoRepository auditoria;
    private final TipoSolicitudRepository tipos;
    private final UsuarioRepository usuarios;
    private final RolRepository roles;

    public SolicitudService(SolicitudRepository solicitudes, SolicitudHistorialRepository historial,
                            AuditoriaAccesoRepository auditoria, TipoSolicitudRepository tipos,
                            UsuarioRepository usuarios, RolRepository roles) {
        this.solicitudes = solicitudes;
        this.historial = historial;
        this.auditoria = auditoria;
        this.tipos = tipos;
        this.usuarios = usuarios;
        this.roles = roles;
    }

    // ---------------------------------------------------------------- datos de entrada y salida

    /** Formulario de registro. Los campos opcionales dependen del tipo de solicitud. */
    public record DatosSolicitud(
            @NotBlank(message = "Elige el tipo de solicitud.")
            String tipo,

            @NotBlank(message = "El asunto es obligatorio.")
            @Size(max = 100, message = "El asunto admite hasta 100 caracteres.")
            String asunto,

            @NotBlank(message = "Cuentanos el detalle de tu solicitud.")
            @Size(max = 500, message = "El detalle admite hasta 500 caracteres.")
            String detalle,

            @Size(max = 40) String categoriaConsulta,

            @Size(max = 30, message = "El numero de pedido admite hasta 30 caracteres.")
            @Pattern(regexp = "[A-Za-z0-9-]*", message = "El numero de pedido solo admite letras, numeros y guiones.")
            String numeroPedido,

            @Size(max = 30) String rolSolicitado,

            @Size(max = 40, message = "El area admite hasta 40 caracteres.")
            String area,

            @Size(max = 120, message = "El supervisor admite hasta 120 caracteres.")
            String supervisor,

            LocalDate vigenciaDesde,
            LocalDate vigenciaHasta) {
    }

    /** Cambio de estado que hace el personal desde la bandeja. */
    public record CambioEstado(
            @NotBlank(message = "Indica el nuevo estado.")
            String estado,

            @Size(max = 1000, message = "El comentario admite hasta 1000 caracteres.")
            String comentario) {
    }

    /** Encuesta de satisfaccion con la que el solicitante cierra la solicitud. */
    public record Encuesta(
            @NotNull(message = "Elige una calificacion de 1 a 5.")
            @Min(value = 1, message = "La calificacion minima es 1.")
            @Max(value = 5, message = "La calificacion maxima es 5.")
            Short calificacion,

            @Size(max = 300, message = "El comentario admite hasta 300 caracteres.")
            String comentario) {
    }

    public record TipoVista(String codigo, String nombre, String categoria, boolean requiereAprobacion,
                            String prioridad, Integer horasRespuesta, Integer horasSla, boolean disponible) {
    }

    public record SolicitudVista(
            Long id, String codigo, String tipo, String tipoNombre, String categoria, String prioridad,
            String asunto, String detalle, String categoriaConsulta, String numeroPedido,
            String rolSolicitado, String area, String supervisor, LocalDate vigenciaDesde, LocalDate vigenciaHasta,
            String estado, String respuesta, String solicitante, String solicitanteEmail,
            String aprobador, String ejecutor, Short calificacion, String comentarioEncuesta,
            OffsetDateTime fechaRegistro, OffsetDateTime primeraRespuesta, OffsetDateTime fechaResolucion,
            OffsetDateTime fechaCierre, OffsetDateTime venceRespuesta, OffsetDateTime venceSla,
            String estadoSla, List<String> acciones) {
    }

    public record HistorialVista(String estadoAnterior, String estadoNuevo, String usuario,
                                 String comentario, OffsetDateTime fecha) {
    }

    public record AuditoriaVista(String rolAnterior, String rolNuevo, LocalDate vigenciaHasta,
                                 OffsetDateTime fecha, String hashAnterior, String hash) {
    }

    // ---------------------------------------------------------------- consultas

    @Transactional(readOnly = true)
    public List<TipoVista> catalogo(String email) {
        boolean personal = esPersonal(usuario(email));
        return tipos.findAll().stream()
                .map(t -> new TipoVista(t.getCodigo(), t.getNombre(), t.getCategoria(), t.isRequiereAprobacion(),
                        t.getPrioridad(), t.getHorasRespuesta(), t.getHorasSla(),
                        !TipoSolicitud.ALTA_CATALOGO.equals(t.getCodigo()) || personal))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<SolicitudVista> misSolicitudes(String email) {
        Usuario actor = usuario(email);
        return solicitudes.findBySolicitanteEmailOrderByCreatedAtDesc(email).stream()
                .map(s -> vista(s, actor))
                .toList();
    }

    /** Bandeja del personal. El STAFF solo atiende consultas de informacion; el ADMIN ve todo. */
    @Transactional(readOnly = true)
    public List<SolicitudVista> bandeja(String email, String estado) {
        Usuario actor = usuario(email);
        if (!esPersonal(actor)) {
            throw new AccionNoPermitidaException("La bandeja de solicitudes es solo para el personal.");
        }
        List<Solicitud> lista = esAdmin(actor)
                ? solicitudes.findAllByOrderByCreatedAtDesc()
                : solicitudes.findByTipoCategoriaOrderByCreatedAtDesc("INFORMACION");
        return lista.stream()
                .filter(s -> estado == null || estado.isBlank() || s.getEstado().equalsIgnoreCase(estado.trim()))
                .map(s -> vista(s, actor))
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> detalle(Long id, String email) {
        Usuario actor = usuario(email);
        Solicitud s = solicitud(id);
        boolean propia = s.getSolicitante().getId().equals(actor.getId());
        boolean puedeAtender = esAdmin(actor) || (esPersonal(actor) && s.getTipo().esInformacion());
        if (!propia && !puedeAtender) {
            throw new AccionNoPermitidaException("No tienes acceso a esta solicitud.");
        }
        Map<String, Object> datos = new LinkedHashMap<>();
        datos.put("solicitud", vista(s, actor));
        datos.put("historial", historial.findBySolicitudIdOrderByIdAsc(id).stream()
                .map(h -> new HistorialVista(h.getEstadoAnterior(), h.getEstadoNuevo(),
                        h.getUsuario().getNombreCompleto(), h.getComentario(), h.getCreatedAt()))
                .toList());
        if (esAdmin(actor)) {
            datos.put("auditoria", auditoria.findBySolicitudId(id).stream()
                    .map(a -> new AuditoriaVista(a.getRolAnterior(), a.getRolNuevo(), a.getVigenciaHasta(),
                            a.getCreatedAt(), a.getHashAnterior(), a.getHash()))
                    .toList());
        }
        return datos;
    }

    // ---------------------------------------------------------------- registro y validacion

    @Transactional
    public SolicitudVista registrar(String email, DatosSolicitud d) {
        Usuario solicitante = usuario(email);
        TipoSolicitud tipo = tipos.findById(d.tipo().trim())
                .orElseThrow(() -> new IllegalArgumentException("El tipo de solicitud no existe en el catalogo."));

        Solicitud s = new Solicitud();
        s.setTipo(tipo);
        s.setSolicitante(solicitante);
        s.setAsunto(d.asunto().trim());
        s.setDetalle(d.detalle().trim());

        switch (tipo.getCodigo()) {
            case TipoSolicitud.INFORMACION -> {
                String categoria = texto(d.categoriaConsulta());
                if (categoria == null || !CATEGORIAS_CONSULTA.contains(categoria)) {
                    throw new IllegalArgumentException("Elige la categoria de tu consulta: estado de pedido, "
                            + "producto o alergenos, u horario y delivery.");
                }
                s.setCategoriaConsulta(categoria);
                s.setNumeroPedido(texto(d.numeroPedido()));
            }
            case TipoSolicitud.ACCESO_PERSONAL -> {
                String rol = texto(d.rolSolicitado());
                if (rol == null || !ROLES_PERSONAL.contains(rol)) {
                    throw new IllegalArgumentException("El rol solicitado debe ser STAFF o ADMIN.");
                }
                if (rol.equals(solicitante.getRol().getCodigo())) {
                    throw new IllegalArgumentException("Ya cuentas con el rol " + rol + ".");
                }
                if (texto(d.area()) == null || texto(d.supervisor()) == null) {
                    throw new IllegalArgumentException("Indica el area y el supervisor que respalda el acceso.");
                }
                if (d.vigenciaDesde() == null) {
                    throw new IllegalArgumentException("Indica desde cuando necesitas el acceso.");
                }
                if (d.vigenciaDesde().isBefore(LocalDate.now(HorarioLaboral.LIMA))) {
                    throw new IllegalArgumentException("La vigencia no puede empezar en una fecha pasada.");
                }
                if (d.vigenciaHasta() != null && d.vigenciaHasta().isBefore(d.vigenciaDesde())) {
                    throw new IllegalArgumentException("La fecha de fin de la vigencia no puede ser anterior al inicio.");
                }
                s.setRolSolicitado(rol);
                s.setArea(texto(d.area()));
                s.setSupervisor(texto(d.supervisor()));
                s.setVigenciaDesde(d.vigenciaDesde());
                s.setVigenciaHasta(d.vigenciaHasta());
            }
            case TipoSolicitud.ALTA_CATALOGO -> {
                if (!esPersonal(solicitante)) {
                    throw new AccionNoPermitidaException("Solo el personal de La Lucha puede pedir altas en el catalogo.");
                }
                s.setArea(texto(d.area()));
            }
            default -> throw new IllegalArgumentException("El tipo de solicitud no esta habilitado.");
        }

        // Validacion automatica (Semana 10, Paso 2): campos obligatorios completos (arriba) y solicitante activo
        if (!solicitante.isActivo()) {
            throw new AccionNoPermitidaException("Tu cuenta no esta activa.");
        }
        s = solicitudes.saveAndFlush(s);
        registrarHistorial(s, null, Solicitud.REGISTRADA, solicitante, "Solicitud registrada por " + solicitante.getNombreCompleto() + ".");
        s.setEstado(Solicitud.VALIDADA);
        registrarHistorial(s, Solicitud.REGISTRADA, Solicitud.VALIDADA, solicitante,
                "Validacion automatica: campos obligatorios completos y solicitante activo."
                        + (tipo.isRequiereAprobacion() ? " Pendiente de aprobacion de un administrador." : ""));
        return vista(solicitudes.saveAndFlush(s), solicitante);
    }

    // ---------------------------------------------------------------- atencion

    @Transactional
    public SolicitudVista cambiarEstado(Long id, String email, CambioEstado cambio) {
        Usuario actor = usuario(email);
        Solicitud s = solicitud(id);
        String nuevo = cambio.estado().trim().toUpperCase();
        String comentario = texto(cambio.comentario());
        String anterior = s.getEstado();
        OffsetDateTime ahora = OffsetDateTime.now();

        switch (nuevo) {
            case Solicitud.APROBADA, Solicitud.RECHAZADA -> {
                // Primero el permiso (403) y despues el estado (409): quien no puede decidir no conoce el estado
                exigir(esAdmin(actor), new AccionNoPermitidaException("Solo un administrador aprueba o rechaza."));
                exigir(!actor.getId().equals(s.getSolicitante().getId()), new AccionNoPermitidaException(
                        "Segregacion de funciones: no puedes aprobar ni rechazar tu propia solicitud."));
                exigir(s.getTipo().isRequiereAprobacion(), new TransicionNoValidaException(
                        "Las solicitudes " + s.getTipo().getCodigo() + " no necesitan aprobacion."));
                exigir(Solicitud.VALIDADA.equals(anterior), new TransicionNoValidaException(
                        "Solo se aprueba o rechaza una solicitud VALIDADA (esta en " + anterior + ")."));
                if (Solicitud.RECHAZADA.equals(nuevo)) {
                    exigir(comentario != null, new IllegalArgumentException("Explica el motivo del rechazo."));
                    s.setRespuesta(comentario);
                }
                s.setAprobador(actor);
                marcarPrimeraRespuesta(s, ahora);
            }
            case Solicitud.RESUELTA -> {
                if (s.getTipo().isRequiereAprobacion()) {
                    exigir(Solicitud.APROBADA.equals(anterior), new TransicionNoValidaException(
                            "Primero debe aprobarse la solicitud (esta en " + anterior + ")."));
                    exigir(esAdmin(actor), new AccionNoPermitidaException("Solo un administrador ejecuta esta solicitud."));
                    exigir(!actor.getId().equals(s.getAprobador().getId()), new AccionNoPermitidaException(
                            "Segregacion de funciones: quien aprobo no puede ejecutar. Debe hacerlo otro administrador."));
                    if (TipoSolicitud.ACCESO_PERSONAL.equals(s.getTipo().getCodigo())) {
                        otorgarRol(s, actor);
                    }
                    s.setRespuesta(comentario != null ? comentario : "Solicitud ejecutada.");
                } else {
                    exigir(Solicitud.VALIDADA.equals(anterior), new TransicionNoValidaException(
                            "Esta consulta ya fue atendida (esta en " + anterior + ")."));
                    exigir(esPersonal(actor), new AccionNoPermitidaException("Solo el personal responde consultas."));
                    exigir(comentario != null, new IllegalArgumentException("Escribe la respuesta para el cliente."));
                    s.setRespuesta(comentario);
                }
                s.setEjecutor(actor);
                s.setResueltaAt(ahora);
                marcarPrimeraRespuesta(s, ahora);
            }
            default -> throw new IllegalArgumentException(
                    "Estado no valido. Usa APROBADA, RECHAZADA o RESUELTA (el cierre lo hace el cliente con la encuesta).");
        }

        s.setEstado(nuevo);
        registrarHistorial(s, anterior, nuevo, actor, comentario);
        return vista(solicitudes.saveAndFlush(s), actor);
    }

    @Transactional
    public SolicitudVista cerrarConEncuesta(Long id, String email, Encuesta encuesta) {
        Usuario actor = usuario(email);
        Solicitud s = solicitud(id);
        exigir(s.getSolicitante().getId().equals(actor.getId()),
                new AccionNoPermitidaException("Solo quien registro la solicitud responde la encuesta."));
        exigir(Solicitud.RESUELTA.equals(s.getEstado()), new TransicionNoValidaException(
                "La encuesta se responde cuando la solicitud esta RESUELTA (esta en " + s.getEstado() + ")."));
        s.setCalificacion(encuesta.calificacion());
        s.setComentarioEncuesta(texto(encuesta.comentario()));
        s.setCerradaAt(OffsetDateTime.now());
        s.setEstado(Solicitud.CERRADA);
        registrarHistorial(s, Solicitud.RESUELTA, Solicitud.CERRADA, actor,
                "Encuesta de satisfaccion: " + encuesta.calificacion() + "/5"
                        + (texto(encuesta.comentario()) != null ? " - " + texto(encuesta.comentario()) : ""));
        return vista(solicitudes.saveAndFlush(s), actor);
    }

    // ---------------------------------------------------------------- apoyo

    /** REQ-ACC-01: cambia el rol del solicitante y deja el registro inmutable de auditoria. */
    private void otorgarRol(Solicitud s, Usuario ejecutor) {
        Usuario beneficiario = s.getSolicitante();
        String rolAnterior = beneficiario.getRol().getCodigo();
        if (rolAnterior.equals(s.getRolSolicitado())) {
            throw new TransicionNoValidaException("El usuario ya tiene el rol " + rolAnterior + ".");
        }
        Rol nuevo = roles.findByCodigo(s.getRolSolicitado())
                .orElseThrow(() -> new IllegalStateException("No existe el rol " + s.getRolSolicitado()));
        beneficiario.setRol(nuevo);
        usuarios.save(beneficiario);
        auditoria.save(new AuditoriaAcceso(s.getId(), beneficiario.getId(), rolAnterior, nuevo.getCodigo(),
                s.getAprobador().getId(), ejecutor.getId(), s.getVigenciaHasta()));
    }

    private SolicitudVista vista(Solicitud s, Usuario actor) {
        TipoSolicitud t = s.getTipo();
        OffsetDateTime inicio = s.getCreatedAt() != null ? s.getCreatedAt() : OffsetDateTime.now();
        OffsetDateTime venceRespuesta = HorarioLaboral.sumar(inicio, t.getHorasRespuesta());
        OffsetDateTime venceSla = HorarioLaboral.sumar(inicio, t.getHorasSla());
        return new SolicitudVista(
                s.getId(), s.getCodigo(), t.getCodigo(), t.getNombre(), t.getCategoria(), t.getPrioridad(),
                s.getAsunto(), s.getDetalle(), s.getCategoriaConsulta(), s.getNumeroPedido(),
                s.getRolSolicitado(), s.getArea(), s.getSupervisor(), s.getVigenciaDesde(), s.getVigenciaHasta(),
                s.getEstado(), s.getRespuesta(), s.getSolicitante().getNombreCompleto(), s.getSolicitante().getEmail(),
                s.getAprobador() == null ? null : s.getAprobador().getNombreCompleto(),
                s.getEjecutor() == null ? null : s.getEjecutor().getNombreCompleto(),
                s.getCalificacion(), s.getComentarioEncuesta(),
                s.getCreatedAt(), s.getPrimeraRespuestaAt(), s.getResueltaAt(), s.getCerradaAt(),
                venceRespuesta, venceSla, estadoSla(s, venceSla), acciones(s, actor));
    }

    /** EN_PLAZO / VENCIDO mientras esta abierta; CUMPLIDO / INCUMPLIDO cuando ya se atendio. */
    static String estadoSla(Solicitud s, OffsetDateTime venceSla) {
        OffsetDateTime fin = s.getResueltaAt() != null ? s.getResueltaAt()
                : Solicitud.RECHAZADA.equals(s.getEstado()) ? s.getPrimeraRespuestaAt() : null;
        if (fin != null) {
            return fin.isAfter(venceSla) ? "INCUMPLIDO" : "CUMPLIDO";
        }
        return OffsetDateTime.now().isAfter(venceSla) ? "VENCIDO" : "EN_PLAZO";
    }

    /** Botones que la pantalla debe mostrarle a este usuario para esta solicitud. */
    private List<String> acciones(Solicitud s, Usuario actor) {
        List<String> lista = new ArrayList<>();
        boolean propia = s.getSolicitante().getId().equals(actor.getId());
        boolean aprobacion = s.getTipo().isRequiereAprobacion();
        switch (s.getEstado()) {
            case Solicitud.VALIDADA -> {
                if (aprobacion && esAdmin(actor) && !propia) {
                    lista.add(Solicitud.APROBADA);
                    lista.add(Solicitud.RECHAZADA);
                } else if (!aprobacion && esPersonal(actor)) {
                    lista.add(Solicitud.RESUELTA);
                }
            }
            case Solicitud.APROBADA -> {
                if (esAdmin(actor) && !actor.getId().equals(s.getAprobador().getId())) {
                    lista.add(Solicitud.RESUELTA);
                }
            }
            case Solicitud.RESUELTA -> {
                if (propia) {
                    lista.add("ENCUESTA");
                }
            }
            default -> {
                // RECHAZADA y CERRADA son estados finales
            }
        }
        return lista;
    }

    private void marcarPrimeraRespuesta(Solicitud s, OffsetDateTime ahora) {
        if (s.getPrimeraRespuestaAt() == null) {
            s.setPrimeraRespuestaAt(ahora);
        }
    }

    private void registrarHistorial(Solicitud s, String anterior, String nuevo, Usuario usuario, String comentario) {
        historial.save(new SolicitudHistorial(s.getId(), anterior, nuevo, usuario, comentario));
    }

    private Usuario usuario(String email) {
        return usuarios.findByEmail(email)
                .orElseThrow(() -> new NoSuchElementException("Usuario no encontrado."));
    }

    private Solicitud solicitud(Long id) {
        return solicitudes.findById(id)
                .orElseThrow(() -> new NoSuchElementException("No existe la solicitud " + id + "."));
    }

    private static boolean esAdmin(Usuario u) {
        return "ADMIN".equals(u.getRol().getCodigo());
    }

    private static boolean esPersonal(Usuario u) {
        return ROLES_PERSONAL.contains(u.getRol().getCodigo());
    }

    private static String texto(String valor) {
        return valor == null || valor.isBlank() ? null : valor.trim();
    }

    private static void exigir(boolean condicion, RuntimeException error) {
        if (!condicion) {
            throw error;
        }
    }
}
