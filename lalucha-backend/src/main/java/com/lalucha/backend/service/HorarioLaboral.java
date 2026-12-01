package com.lalucha.backend.service;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Calendario de atencion de La Lucha para medir los SLA (Semana 10):
 * lunes a sabado de 9:00 a 18:00, hora de Lima. Los domingos y las horas fuera de ese
 * rango no corren. (Los feriados no se descuentan; queda anotado como mejora.)
 */
public final class HorarioLaboral {

    public static final ZoneId LIMA = ZoneId.of("America/Lima");
    static final LocalTime APERTURA = LocalTime.of(9, 0);
    static final LocalTime CIERRE = LocalTime.of(18, 0);

    private HorarioLaboral() {
    }

    /** Fecha y hora en que vencen {@code horas} laborables contadas desde {@code inicio}. */
    public static OffsetDateTime sumar(OffsetDateTime inicio, int horas) {
        if (horas < 0) {
            throw new IllegalArgumentException("Las horas no pueden ser negativas.");
        }
        ZonedDateTime t = inicio.atZoneSameInstant(LIMA);
        long minutos = horas * 60L;
        while (true) {
            t = ajustarAlHorario(t);
            long disponibles = ChronoUnit.MINUTES.between(t.toLocalTime(), CIERRE);
            if (minutos <= disponibles) {
                return t.plusMinutes(minutos).toOffsetDateTime();
            }
            minutos -= disponibles;
            t = t.toLocalDate().plusDays(1).atTime(APERTURA).atZone(LIMA);
        }
    }

    /** Mueve la hora al siguiente momento de atencion (si ya lo es, la deja igual). */
    private static ZonedDateTime ajustarAlHorario(ZonedDateTime t) {
        ZonedDateTime r = t.truncatedTo(ChronoUnit.MINUTES);
        if (!r.toLocalTime().isBefore(CIERRE)) {
            r = r.toLocalDate().plusDays(1).atTime(APERTURA).atZone(LIMA);
        } else if (r.toLocalTime().isBefore(APERTURA)) {
            r = r.toLocalDate().atTime(APERTURA).atZone(LIMA);
        }
        if (r.getDayOfWeek() == DayOfWeek.SUNDAY) {
            r = r.toLocalDate().plusDays(1).atTime(APERTURA).atZone(LIMA);
        }
        return r;
    }
}
