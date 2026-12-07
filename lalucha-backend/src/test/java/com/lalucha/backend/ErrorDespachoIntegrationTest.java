package com.lalucha.backend;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Un error 500 de un endpoint protegido no debe convertirse en un 401 falso.
 * Spring reenvia los errores a /error (despacho ERROR, sin filtro JWT); si /error exigiera sesion,
 * el navegador recibiria "Debes iniciar sesion" y la tienda cerraria la sesion del usuario.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ErrorDespachoIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("La pagina /error es publica: devuelve el error real y no 401")
    void paginaDeErrorPublica() throws Exception {
        mockMvc.perform(get("/error")).andExpect(status().isInternalServerError());
    }

    @Test
    @DisplayName("Las rutas protegidas siguen pidiendo sesion")
    void rutasProtegidasSiguenCerradas() throws Exception {
        mockMvc.perform(get("/api/incidentes")).andExpect(status().isUnauthorized());
    }
}
