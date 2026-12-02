package com.lalucha.backend.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** SLA en horas laborables: lunes a sabado de 9:00 a 18:00 (hora de Lima). */
class HorarioLaboralTest {

    private static OffsetDateTime lima(String fechaHora) {
        return LocalDateTime.parse(fechaHora).atZone(HorarioLaboral.LIMA).toOffsetDateTime();
    }

    @ParameterizedTest(name = "{0} + {1} h laborables = {2}")
    @DisplayName("Calcula el vencimiento del SLA saltando noches y domingos")
    @CsvSource({
            // martes en horario: suma directa (REQ-INFO-01, respuesta 4 h)
            "2026-12-01T10:00, 4, 2026-12-01T14:00",
            // pasa la hora de cierre: 2 h el martes y 2 h el miercoles
            "2026-12-01T16:00, 4, 2026-12-02T11:00",
            // sabado 17:00 + 2 h: 1 h el sabado, el domingo no corre, 1 h el lunes
            "2026-12-05T17:00, 2, 2026-12-07T10:00",
            // registrada en domingo: el reloj empieza el lunes a las 9:00
            "2026-12-06T12:00, 1, 2026-12-07T10:00",
            // registrada de noche, SLA de 16 h (REQ-INFO-01): miercoles completo y 7 h del jueves
            "2026-12-01T20:30, 16, 2026-12-03T16:00",
            // antes de abrir: empieza a las 9:00
            "2026-12-01T07:00, 8, 2026-12-01T17:00",
            // una jornada completa termina justo al cierre
            "2026-12-01T09:00, 9, 2026-12-01T18:00"
    })
    void sumaHorasLaborables(String inicio, int horas, String esperado) {
        assertEquals(lima(esperado).toInstant(), HorarioLaboral.sumar(lima(inicio), horas).toInstant());
    }
}
