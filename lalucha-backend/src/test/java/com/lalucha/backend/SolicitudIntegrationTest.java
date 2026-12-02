package com.lalucha.backend;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.matchesPattern;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Gestion de solicitudes de servicio contra la BD real (schema.sql + seed.sql).
 * Usuarios del seed: juan.perez (CLIENTE), lucia.staff (STAFF), ivan.p y soporte.ti (ADMIN).
 * Las pruebas que cambian roles usan un usuario temporal para no alterar al resto.
 */
@SpringBootTest
@AutoConfigureMockMvc
class SolicitudIntegrationTest {

    private static final String CLIENTE = "juan.perez@example.com";
    private static final String STAFF = "lucia.staff@example.net";
    private static final String ADMIN = "ivan.p@example.net";
    private static final String ADMIN_2 = "soporte.ti@example.net";
    private static final String PASSWORD = "Password123!";
    private static final String HASH_SEED = "$2a$10$rWHVyXuEfnwt/OWo1Jj3ieWwajx7WL/r.2u11uoyRw3dN05K74knG";

    private static final String CONSULTA = """
            {"tipo":"REQ-INFO-01","categoriaConsulta":"PRODUCTO_ALERGENOS",
             "asunto":"Alergenos del sanguche de chicharron",
             "detalle":"Soy alergico al gluten. Quisiera saber si el pan del chicharron lo contiene."}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbc;

    private String login(String email) throws Exception {
        String json = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.read(json, "$.token");
    }

    /** Cliente nuevo, verificado y activo, solo para esta prueba. */
    private String clienteTemporal() {
        String email = "temporal." + UUID.randomUUID().toString().substring(0, 8) + "@example.org";
        jdbc.update("""
                INSERT INTO lalucha.usuarios (rol_id, email, password_hash, nombres, apellidos, email_verificado, activo)
                VALUES ((SELECT id FROM lalucha.roles WHERE codigo = 'CLIENTE'), ?, ?, 'Nuevo', 'Colaborador', TRUE, TRUE)
                """, email, HASH_SEED);
        return email;
    }

    private String registrar(String token, String cuerpo) throws Exception {
        return mockMvc.perform(post("/api/cliente/solicitudes")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpo))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    private ResultActions cambiar(String token, Number id, String estado,
                                  String comentario) throws Exception {
        return mockMvc.perform(patch("/api/admin/solicitudes/" + id + "/estado")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"estado\":\"" + estado + "\",\"comentario\":\"" + comentario + "\"}"));
    }

    @Test
    @DisplayName("Sin sesion no se registran solicitudes (401) y un cliente no entra a la bandeja (403)")
    void accesoProtegido() throws Exception {
        mockMvc.perform(post("/api/cliente/solicitudes")
                        .contentType(MediaType.APPLICATION_JSON).content(CONSULTA))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/solicitudes").header("Authorization", login(CLIENTE)))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("El catalogo trae los 3 servicios con su SLA de la Semana 10")
    void catalogo() throws Exception {
        mockMvc.perform(get("/api/cliente/solicitudes/catalogo").header("Authorization", login(CLIENTE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.codigo == 'REQ-INFO-01')].horasSla").value(hasItem(16)))
                .andExpect(jsonPath("$[?(@.codigo == 'REQ-ACC-01')].horasSla").value(hasItem(8)))
                .andExpect(jsonPath("$[?(@.codigo == 'REQ-ACC-02')].disponible").value(hasItem(false)));
    }

    @Test
    @DisplayName("Consulta REQ-INFO-01: registrada, validada, respondida por STAFF y cerrada con encuesta")
    void cicloCompletoConsulta() throws Exception {
        String cliente = login(CLIENTE);
        String staff = login(STAFF);

        String creada = registrar(cliente, CONSULTA);
        Number id = JsonPath.read(creada, "$.id");
        String estado = JsonPath.read(creada, "$.estado");
        String codigo = JsonPath.read(creada, "$.codigo");
        String estadoSla = JsonPath.read(creada, "$.estadoSla");
        assertEquals("VALIDADA", estado);
        assertTrue(codigo.matches("REQ-INFO-01-\\d{4}"), codigo);
        assertEquals("EN_PLAZO", estadoSla);

        // El STAFF la ve en su bandeja y responde
        mockMvc.perform(get("/api/admin/solicitudes?estado=VALIDADA").header("Authorization", staff))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id").value(hasItem(id.intValue())));
        cambiar(staff, id, "RESUELTA", "El pan de chicharron contiene gluten; tenemos pan sin gluten a pedido.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RESUELTA"))
                .andExpect(jsonPath("$.ejecutor").value(notNullValue()))
                .andExpect(jsonPath("$.estadoSla").value("CUMPLIDO"));

        // No se puede resolver dos veces
        cambiar(staff, id, "RESUELTA", "otra vez").andExpect(status().isConflict());

        // El cliente califica y cierra
        mockMvc.perform(post("/api/cliente/solicitudes/" + id + "/encuesta")
                        .header("Authorization", cliente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"calificacion\":5,\"comentario\":\"Respuesta rapida y clara\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("CERRADA"))
                .andExpect(jsonPath("$.calificacion").value(5));

        // Historial completo: REGISTRADA, VALIDADA, RESUELTA, CERRADA
        mockMvc.perform(get("/api/cliente/solicitudes/" + id).header("Authorization", cliente))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.historial.length()").value(4))
                .andExpect(jsonPath("$.historial[3].estadoNuevo").value("CERRADA"));
    }

    @Test
    @DisplayName("REQ-ACC-01 con segregacion de funciones: quien aprueba no ejecuta y el rol cambia con auditoria")
    void accesoConSegregacionDeFunciones() throws Exception {
        String emailNuevo = clienteTemporal();
        String nuevo = login(emailNuevo);
        String admin = login(ADMIN);
        String admin2 = login(ADMIN_2);
        String hoy = LocalDate.now(ZoneId.of("America/Lima")).toString();

        String creada = registrar(nuevo, """
                {"tipo":"REQ-ACC-01","rolSolicitado":"STAFF","area":"Atencion al cliente",
                 "supervisor":"Rodrigo Bello","vigenciaDesde":"%s",
                 "asunto":"Acceso a la bandeja de consultas",
                 "detalle":"Ingreso como agente de atencion y necesito responder consultas de clientes."}
                """.formatted(hoy));
        Number id = JsonPath.read(creada, "$.id");

        // Sin aprobacion no se ejecuta
        cambiar(admin2, id, "RESUELTA", "").andExpect(status().isConflict());
        // Un STAFF no aprueba
        cambiar(login(STAFF), id, "APROBADA", "").andExpect(status().isForbidden());

        cambiar(admin, id, "APROBADA", "Aprobado por el administrador del sistema.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("APROBADA"));

        // SoD: el mismo administrador que aprobo no puede ejecutar
        cambiar(admin, id, "RESUELTA", "").andExpect(status().isForbidden());

        cambiar(admin2, id, "RESUELTA", "Rol STAFF asignado.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RESUELTA"));

        String rol = jdbc.queryForObject("""
                SELECT r.codigo FROM lalucha.usuarios u JOIN lalucha.roles r ON r.id = u.rol_id WHERE u.email = ?
                """, String.class, emailNuevo);
        assertEquals("STAFF", rol);

        // Auditoria inmutable con hash SHA-256 de 64 caracteres hexadecimales
        mockMvc.perform(get("/api/admin/solicitudes/" + id).header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.auditoria[0].rolAnterior").value("CLIENTE"))
                .andExpect(jsonPath("$.auditoria[0].rolNuevo").value("STAFF"))
                .andExpect(jsonPath("$.auditoria[0].hash").value(matchesPattern("[0-9a-f]{64}")));
        assertThrows(Exception.class, () -> jdbc.update(
                "UPDATE lalucha.auditoria_accesos SET rol_nuevo = 'ADMIN' WHERE solicitud_id = ?", id.longValue()));
    }

    @Test
    @DisplayName("Un administrador no aprueba su propia solicitud (SoD) y el rechazo exige motivo")
    void noSeApruebaLoPropio() throws Exception {
        String admin = login(ADMIN);
        String creada = registrar(admin, """
                {"tipo":"REQ-ACC-02","area":"Cocina",
                 "asunto":"Alta del combo Lechon familiar",
                 "detalle":"Combo para 4 personas con lechon, camote frito y chicha morada. Precio sugerido S/ 89."}
                """);
        Number id = JsonPath.read(creada, "$.id");

        cambiar(admin, id, "APROBADA", "").andExpect(status().isForbidden());
        cambiar(login(ADMIN_2), id, "RECHAZADA", "").andExpect(status().isBadRequest());
        cambiar(login(ADMIN_2), id, "RECHAZADA", "Falta la ficha de costos del combo.")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RECHAZADA"));
    }

    @Test
    @DisplayName("Validaciones: un cliente no pide altas de catalogo y la consulta exige categoria")
    void validaciones() throws Exception {
        String cliente = login(CLIENTE);
        mockMvc.perform(post("/api/cliente/solicitudes").header("Authorization", cliente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"REQ-ACC-02\",\"asunto\":\"Nuevo producto\",\"detalle\":\"Quiero agregarlo\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/cliente/solicitudes").header("Authorization", cliente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"REQ-INFO-01\",\"asunto\":\"Hola\",\"detalle\":\"Una consulta\"}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/cliente/solicitudes").header("Authorization", cliente)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tipo\":\"REQ-INFO-01\",\"asunto\":\"\",\"detalle\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errores.asunto").value(notNullValue()));
    }

    @Test
    @DisplayName("El historial de estados es de solo insercion y el STAFF no ve solicitudes de acceso")
    void historialInmutableYBandejaStaff() throws Exception {
        String creada = registrar(login(CLIENTE), CONSULTA);
        Number id = JsonPath.read(creada, "$.id");
        assertThrows(Exception.class, () -> jdbc.update(
                "UPDATE lalucha.solicitud_historial SET comentario = 'alterado' WHERE solicitud_id = ?", id.longValue()));
        assertThrows(Exception.class, () -> jdbc.update(
                "DELETE FROM lalucha.solicitud_historial WHERE solicitud_id = ?", id.longValue()));

        mockMvc.perform(get("/api/admin/solicitudes").header("Authorization", login(STAFF)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].categoria").value(not(hasItem("ACCESO"))));
    }
}
