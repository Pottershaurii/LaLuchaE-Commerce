package com.lalucha.backend.repository;

import com.lalucha.backend.model.SolicitudHistorial;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SolicitudHistorialRepository extends JpaRepository<SolicitudHistorial, Long> {

    List<SolicitudHistorial> findBySolicitudIdOrderByIdAsc(Long solicitudId);
}
