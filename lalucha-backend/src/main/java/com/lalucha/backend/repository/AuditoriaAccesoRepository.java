package com.lalucha.backend.repository;

import com.lalucha.backend.model.AuditoriaAcceso;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditoriaAccesoRepository extends JpaRepository<AuditoriaAcceso, Long> {

    List<AuditoriaAcceso> findBySolicitudId(Long solicitudId);
}
