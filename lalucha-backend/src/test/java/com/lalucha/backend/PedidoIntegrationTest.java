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

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.matchesPattern;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Checkout con recojo en tienda y pasarela simulada (HU-08) contra la BD real (schema.sql + seed.sql).
 * Usuarios del seed: juan.perez (CLIENTE), lucia.staff (STAFF), ivan.p (ADMIN).
 */
@SpringBootTest
@AutoConfigureMockMvc
class PedidoIntegrationTest {

    private static final String CLIENTE = "juan.perez@example.com";
    private static final String STAFF = "lucia.staff@example.net";
    private static final String PASSWORD = "Password123!";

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

    private long producto(String sku) {
        return jdbc.queryForObject("SELECT id FROM lalucha.productos WHERE sku = ?", Long.class, sku);
    }

    private int pedidos() {
        return jdbc.queryForObject("SELECT count(*) FROM lalucha.pedidos", Integer.class);
    }

    /** 2 sanguches de chicharron (17.90) + 1 chicha (5.90) = 41.70, pagados con la tarjeta indicada. */
    private String pedidoConTarjeta(String sede, String ultimos4) {
        return """
                {"sede":"%s",
                 "items":[{"productoId":%d,"cantidad":1,"precioUnitario":0.01},
                          {"productoId":%d,"cantidad":1},
                          {"productoId":%d,"cantidad":1}],
                 "pago":{"metodo":"TARJETA","marca":"VISA","ultimos4":"%s","titular":"JUAN PEREZ"},
                 "notas":"Sin aji, por favor"}
                """.formatted(sede, producto("SG-CHI-01"), producto("SG-CHI-01"), producto("BB-CHI-01"), ultimos4);
    }

    private String pagar(String token, String cuerpo, int estadoEsperado) throws Exception {
        return mockMvc.perform(post("/api/checkout").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().is(estadoEsperado))
                .andReturn().getResponse().getContentAsString();
    }

    private void cambiar(String token, long id, String cuerpo, int estadoEsperado) throws Exception {
        mockMvc.perform(patch("/api/admin/pedidos/" + id + "/estado").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().is(estadoEsperado));
    }

    @Test
    @DisplayName("Las dos sedes de recojo estan disponibles")
    void sedesDeRecojo() throws Exception {
        mockMvc.perform(get("/api/checkout/sedes").header("Authorization", login(CLIENTE)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].codigo", hasItem("LIM-SALAVERRY")))
                .andExpect(jsonPath("$[*].codigo", hasItem("AQP-MERCADERES")));
    }

    @Test
    @DisplayName("Pago aprobado: el pedido queda PAGADO con el precio de la base, no el del navegador")
    void pagoAprobado() throws Exception {
        String cliente = login(CLIENTE);
        String json = pagar(cliente, pedidoConTarjeta("LIM-SALAVERRY", "1111"), 201);

        assertEquals("PAGADO", JsonPath.read(json, "$.estado"));
        assertEquals(41.70, ((Number) JsonPath.read(json, "$.total")).doubleValue(), 0.001);
        assertEquals("LIM-SALAVERRY", JsonPath.read(json, "$.sedeCodigo"));
        assertEquals("APROBADO", JsonPath.read(json, "$.estadoPago"));
        assertEquals(2, ((Number) JsonPath.read(json, "$.detalle[0].cantidad")).intValue());

        mockMvc.perform(get("/api/checkout/pedidos").header("Authorization", cliente))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].codigo", matchesPattern("LL-\\d{4}-\\d{5}")))
                .andExpect(jsonPath("$[0].codigoRecojo", matchesPattern("\\d{4}")));
    }

    @Test
    @DisplayName("Pago rechazado (tarjeta 0002 o Yape 000000): 402 y no se registra el pedido")
    void pagoRechazado() throws Exception {
        String cliente = login(CLIENTE);
        int antes = pedidos();
        pagar(cliente, pedidoConTarjeta("AQP-MERCADERES", "0002"), 402);

        String yape = """
                {"sede":"AQP-MERCADERES","items":[{"productoId":%d,"cantidad":1}],
                 "pago":{"metodo":"YAPE","celular":"987654321","codigoAprobacion":"000000"}}
                """.formatted(producto("BB-CHI-01"));
        pagar(cliente, yape, 402);
        assertEquals(antes, pedidos());
    }

    @Test
    @DisplayName("Datos invalidos: sede inexistente o carrito vacio responden 400")
    void datosInvalidos() throws Exception {
        String cliente = login(CLIENTE);
        pagar(cliente, pedidoConTarjeta("CUSCO-CENTRO", "1111"), 400);
        pagar(cliente, """
                {"sede":"LIM-SALAVERRY","items":[],"pago":{"metodo":"YAPE","celular":"987654321","codigoAprobacion":"123456"}}
                """, 400);
    }

    @Test
    @DisplayName("El personal prepara, avisa y entrega con el codigo de recojo; el cliente no entra a la bandeja")
    void flujoDeAtencion() throws Exception {
        String cliente = login(CLIENTE);
        String staff = login(STAFF);
        String json = pagar(cliente, pedidoConTarjeta("AQP-MERCADERES", "4242"), 201);
        long id = ((Number) JsonPath.read(json, "$.id")).longValue();
        String codigo = JsonPath.read(json, "$.codigoRecojo");
        String otroCodigo = "0000".equals(codigo) ? "1111" : "0000";

        mockMvc.perform(get("/api/admin/pedidos").header("Authorization", cliente))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/pedidos?sede=AQP-MERCADERES").header("Authorization", staff))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem((int) id)));

        cambiar(staff, id, "{\"estado\":\"ENTREGADO\",\"codigoRecojo\":\"" + codigo + "\"}", 409);
        cambiar(staff, id, "{\"estado\":\"EN_PREPARACION\"}", 200);
        cambiar(staff, id, "{\"estado\":\"LISTO\"}", 200);
        cambiar(staff, id, "{\"estado\":\"ENTREGADO\",\"codigoRecojo\":\"" + otroCodigo + "\"}", 400);
        cambiar(staff, id, "{\"estado\":\"ENTREGADO\",\"codigoRecojo\":\"" + codigo + "\"}", 200);
        cambiar(staff, id, "{\"estado\":\"CANCELADO\",\"comentario\":\"Prueba\"}", 409);

        assertEquals(4, jdbc.queryForObject(
                "SELECT count(*) FROM lalucha.pedido_historial WHERE pedido_id = ?", Integer.class, id));
    }

    @Test
    @DisplayName("Cancelar exige motivo y deja el pago como REEMBOLSADO")
    void cancelacion() throws Exception {
        String staff = login(STAFF);
        String json = pagar(login(CLIENTE), pedidoConTarjeta("LIM-SALAVERRY", "1111"), 201);
        long id = ((Number) JsonPath.read(json, "$.id")).longValue();

        cambiar(staff, id, "{\"estado\":\"CANCELADO\"}", 400);
        cambiar(staff, id, "{\"estado\":\"CANCELADO\",\"comentario\":\"Sin stock de chicharron\"}", 200);
        assertEquals("REEMBOLSADO", jdbc.queryForObject(
                "SELECT estado FROM lalucha.pagos WHERE pedido_id = ?", String.class, id));
    }
}
