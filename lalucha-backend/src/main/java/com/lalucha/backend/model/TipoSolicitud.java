package com.lalucha.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Immutable;

/**
 * Catalogo de servicios (lalucha.tipos_solicitud, database/solicitudes.sql).
 * REQ-INFO-01 consulta, REQ-ACC-01 acceso de personal, REQ-ACC-02 alta en el catalogo.
 * Las horas de respuesta y de SLA son laborables (lunes a sabado, 9:00 a 18:00).
 */
@Entity
@Immutable
@Table(name = "tipos_solicitud")
public class TipoSolicitud {

    public static final String INFORMACION = "REQ-INFO-01";
    public static final String ACCESO_PERSONAL = "REQ-ACC-01";
    public static final String ALTA_CATALOGO = "REQ-ACC-02";

    @Id
    @Column(length = 20)
    private String codigo;

    @Column(nullable = false, length = 120)
    private String nombre;

    @Column(nullable = false, length = 20)
    private String categoria;

    @Column(name = "requiere_aprobacion", nullable = false)
    private boolean requiereAprobacion;

    @Column(nullable = false, length = 10)
    private String prioridad;

    @Column(name = "horas_respuesta", nullable = false)
    private Integer horasRespuesta;

    @Column(name = "horas_sla", nullable = false)
    private Integer horasSla;

    public TipoSolicitud() {
    }

    public String getCodigo() { return codigo; }

    public String getNombre() { return nombre; }

    public String getCategoria() { return categoria; }

    public boolean isRequiereAprobacion() { return requiereAprobacion; }

    public String getPrioridad() { return prioridad; }

    public Integer getHorasRespuesta() { return horasRespuesta; }

    public Integer getHorasSla() { return horasSla; }

    public boolean esInformacion() { return INFORMACION.equals(codigo); }
}
