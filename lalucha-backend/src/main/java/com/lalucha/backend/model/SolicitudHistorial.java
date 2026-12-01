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
import org.hibernate.annotations.Immutable;

import java.time.OffsetDateTime;

/**
 * Un cambio de estado de una solicitud (lalucha.solicitud_historial).
 * Es de solo insercion: un trigger de la BD rechaza cualquier UPDATE o DELETE.
 */
@Entity
@Immutable
@Table(name = "solicitud_historial")
public class SolicitudHistorial {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "solicitud_id", nullable = false)
    private Long solicitudId;

    @Column(name = "estado_anterior", length = 15)
    private String estadoAnterior;

    @Column(name = "estado_nuevo", nullable = false, length = 15)
    private String estadoNuevo;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "usuario_id", nullable = false)
    private Usuario usuario;

    @Column(length = 1000)
    private String comentario;

    @Generated
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    protected SolicitudHistorial() {
    }

    public SolicitudHistorial(Long solicitudId, String estadoAnterior, String estadoNuevo,
                              Usuario usuario, String comentario) {
        this.solicitudId = solicitudId;
        this.estadoAnterior = estadoAnterior;
        this.estadoNuevo = estadoNuevo;
        this.usuario = usuario;
        this.comentario = comentario;
    }

    public Long getId() { return id; }

    public Long getSolicitudId() { return solicitudId; }

    public String getEstadoAnterior() { return estadoAnterior; }

    public String getEstadoNuevo() { return estadoNuevo; }

    public Usuario getUsuario() { return usuario; }

    public String getComentario() { return comentario; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
}
