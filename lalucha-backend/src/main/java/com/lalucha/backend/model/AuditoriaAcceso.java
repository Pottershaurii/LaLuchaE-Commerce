package com.lalucha.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.Immutable;

import java.time.LocalDate;
import java.time.OffsetDateTime;

/**
 * Registro de un rol otorgado por una solicitud REQ-ACC-01 (lalucha.auditoria_accesos).
 * Solo insercion; la BD calcula el hash SHA-256 encadenado con el registro anterior,
 * de modo que borrar o alterar un registro rompe la cadena y se detecta.
 */
@Entity
@Immutable
@Table(name = "auditoria_accesos")
public class AuditoriaAcceso {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "solicitud_id", nullable = false)
    private Long solicitudId;

    @Column(name = "usuario_id", nullable = false)
    private Long usuarioId;

    @Column(name = "rol_anterior", nullable = false, length = 30)
    private String rolAnterior;

    @Column(name = "rol_nuevo", nullable = false, length = 30)
    private String rolNuevo;

    @Column(name = "aprobador_id", nullable = false)
    private Long aprobadorId;

    @Column(name = "ejecutor_id", nullable = false)
    private Long ejecutorId;

    @Column(name = "vigencia_hasta")
    private LocalDate vigenciaHasta;

    @Generated
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Generated
    @Column(name = "hash_anterior", length = 64, insertable = false, updatable = false)
    private String hashAnterior;

    @Generated
    @Column(length = 64, nullable = false, insertable = false, updatable = false)
    private String hash;

    protected AuditoriaAcceso() {
    }

    public AuditoriaAcceso(Long solicitudId, Long usuarioId, String rolAnterior, String rolNuevo,
                           Long aprobadorId, Long ejecutorId, LocalDate vigenciaHasta) {
        this.solicitudId = solicitudId;
        this.usuarioId = usuarioId;
        this.rolAnterior = rolAnterior;
        this.rolNuevo = rolNuevo;
        this.aprobadorId = aprobadorId;
        this.ejecutorId = ejecutorId;
        this.vigenciaHasta = vigenciaHasta;
    }

    public Long getId() { return id; }

    public Long getSolicitudId() { return solicitudId; }

    public Long getUsuarioId() { return usuarioId; }

    public String getRolAnterior() { return rolAnterior; }

    public String getRolNuevo() { return rolNuevo; }

    public Long getAprobadorId() { return aprobadorId; }

    public Long getEjecutorId() { return ejecutorId; }

    public LocalDate getVigenciaHasta() { return vigenciaHasta; }

    public OffsetDateTime getCreatedAt() { return createdAt; }

    public String getHashAnterior() { return hashAnterior; }

    public String getHash() { return hash; }
}
