package com.lalucha.backend.repository;

import com.lalucha.backend.model.Solicitud;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SolicitudRepository extends JpaRepository<Solicitud, Long> {

    List<Solicitud> findBySolicitanteEmailOrderByCreatedAtDesc(String email);

    /** Bandeja del ADMIN: todas las solicitudes. */
    List<Solicitud> findAllByOrderByCreatedAtDesc();

    /** Bandeja del STAFF: solo las de una categoria (INFORMACION). */
    List<Solicitud> findByTipoCategoriaOrderByCreatedAtDesc(String categoria);
}
