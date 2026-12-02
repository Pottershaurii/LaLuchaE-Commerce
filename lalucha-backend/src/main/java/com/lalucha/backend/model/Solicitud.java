package com.lalucha.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * Solicitud de servicio (lalucha.solicitudes, database/solicitudes.sql).
 * La BD genera el codigo (REQ-INFO-01-0001...) y la fecha de registro; Hibernate los lee
 * de vuelta despues del INSERT. Las restricciones de segregacion de funciones (SoD)
 * tambien estan en la BD: quien aprueba no es quien pidio ni quien ejecuta.
 */
@Entity
@Table(name = "solicitudes")
public class Solicitud {

    public static final String REGISTRADA = "REGISTRADA";
    public static final String VALIDADA = "VALIDADA";
    public static final String APROBADA = "APROBADA";
    public static final String RECHAZADA = "RECHAZADA";
    public static final String RESUELTA = "RESUELTA";
    public static final String CERRADA = "CERRADA";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Generated
    @Column(nullable = false, unique = true, length = 30, insertable = false, updatable = false)
    private String codigo;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "tipo_codigo", nullable = false, updatable = false)
    private TipoSolicitud tipo;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "solicitante_id", nullable = false, updatable = false)
    private Usuario solicitante;

    @Column(nullable = false, length = 100)
    private String asunto;

    @Column(nullable = false, length = 500)
    private String detalle;

    @Column(name = "categoria_consulta", length = 40)
    private String categoriaConsulta;

    @Column(name = "numero_pedido", length = 30)
    private String numeroPedido;

    @Column(name = "rol_solicitado", length = 30)
    private String rolSolicitado;

    @Column(length = 40)
    private String area;

    @Column(length = 120)
    private String supervisor;

    @Column(name = "vigencia_desde")
    private LocalDate vigenciaDesde;

    @Column(name = "vigencia_hasta")
    private LocalDate vigenciaHasta;

    @Column(nullable = false, length = 15)
    private String estado = REGISTRADA;

    @Column(length = 1000)
    private String respuesta;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "aprobador_id")
    private Usuario aprobador;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "ejecutor_id")
    private Usuario ejecutor;

    private Short calificacion;

    @Column(name = "comentario_encuesta", length = 300)
    private String comentarioEncuesta;

    @Column(name = "primera_respuesta_at")
    private OffsetDateTime primeraRespuestaAt;

    @Column(name = "resuelta_at")
    private OffsetDateTime resueltaAt;

    @Column(name = "cerrada_at")
    private OffsetDateTime cerradaAt;

    @Generated
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public Solicitud() {
    }

    public Long getId() { return id; }

    public String getCodigo() { return codigo; }

    public TipoSolicitud getTipo() { return tipo; }
    public void setTipo(TipoSolicitud tipo) { this.tipo = tipo; }

    public Usuario getSolicitante() { return solicitante; }
    public void setSolicitante(Usuario solicitante) { this.solicitante = solicitante; }

    public String getAsunto() { return asunto; }
    public void setAsunto(String asunto) { this.asunto = asunto; }

    public String getDetalle() { return detalle; }
    public void setDetalle(String detalle) { this.detalle = detalle; }

    public String getCategoriaConsulta() { return categoriaConsulta; }
    public void setCategoriaConsulta(String categoriaConsulta) { this.categoriaConsulta = categoriaConsulta; }

    public String getNumeroPedido() { return numeroPedido; }
    public void setNumeroPedido(String numeroPedido) { this.numeroPedido = numeroPedido; }

    public String getRolSolicitado() { return rolSolicitado; }
    public void setRolSolicitado(String rolSolicitado) { this.rolSolicitado = rolSolicitado; }

    public String getArea() { return area; }
    public void setArea(String area) { this.area = area; }

    public String getSupervisor() { return supervisor; }
    public void setSupervisor(String supervisor) { this.supervisor = supervisor; }

    public LocalDate getVigenciaDesde() { return vigenciaDesde; }
    public void setVigenciaDesde(LocalDate vigenciaDesde) { this.vigenciaDesde = vigenciaDesde; }

    public LocalDate getVigenciaHasta() { return vigenciaHasta; }
    public void setVigenciaHasta(LocalDate vigenciaHasta) { this.vigenciaHasta = vigenciaHasta; }

    public String getEstado() { return estado; }
    public void setEstado(String estado) { this.estado = estado; }

    public String getRespuesta() { return respuesta; }
    public void setRespuesta(String respuesta) { this.respuesta = respuesta; }

    public Usuario getAprobador() { return aprobador; }
    public void setAprobador(Usuario aprobador) { this.aprobador = aprobador; }

    public Usuario getEjecutor() { return ejecutor; }
    public void setEjecutor(Usuario ejecutor) { this.ejecutor = ejecutor; }

    public Short getCalificacion() { return calificacion; }
    public void setCalificacion(Short calificacion) { this.calificacion = calificacion; }

    public String getComentarioEncuesta() { return comentarioEncuesta; }
    public void setComentarioEncuesta(String comentarioEncuesta) { this.comentarioEncuesta = comentarioEncuesta; }

    public OffsetDateTime getPrimeraRespuestaAt() { return primeraRespuestaAt; }
    public void setPrimeraRespuestaAt(OffsetDateTime primeraRespuestaAt) { this.primeraRespuestaAt = primeraRespuestaAt; }

    public OffsetDateTime getResueltaAt() { return resueltaAt; }
    public void setResueltaAt(OffsetDateTime resueltaAt) { this.resueltaAt = resueltaAt; }

    public OffsetDateTime getCerradaAt() { return cerradaAt; }
    public void setCerradaAt(OffsetDateTime cerradaAt) { this.cerradaAt = cerradaAt; }

    public OffsetDateTime getCreatedAt() { return createdAt; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
