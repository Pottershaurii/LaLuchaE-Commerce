package com.lalucha.backend.controller;

import com.lalucha.backend.service.SolicitudService;
import com.lalucha.backend.service.SolicitudService.CambioEstado;
import com.lalucha.backend.service.SolicitudService.SolicitudVista;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Bandeja del personal para atender solicitudes de servicio.
 * - GET   /api/admin/solicitudes?estado=VALIDADA  bandeja (STAFF: solo consultas; ADMIN: todas)
 * - GET   /api/admin/solicitudes/{id}             detalle, historial y auditoria de accesos (ADMIN)
 * - PATCH /api/admin/solicitudes/{id}/estado      aprobar, rechazar o resolver
 * Acceso: STAFF o ADMIN (SecurityConfig). Las reglas finas (quien aprueba y quien ejecuta) estan en el servicio.
 */
@RestController
@RequestMapping("/api/admin/solicitudes")
public class SolicitudAdminController {

    private final SolicitudService servicio;

    public SolicitudAdminController(SolicitudService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public List<SolicitudVista> bandeja(@RequestParam(required = false) String estado,
                                        Authentication autenticacion) {
        return servicio.bandeja(autenticacion.getName(), estado);
    }

    @GetMapping("/{id}")
    public Map<String, Object> detalle(@PathVariable Long id, Authentication autenticacion) {
        return servicio.detalle(id, autenticacion.getName());
    }

    @PatchMapping("/{id}/estado")
    public SolicitudVista cambiarEstado(@PathVariable Long id, @Valid @RequestBody CambioEstado cambio,
                                        Authentication autenticacion) {
        return servicio.cambiarEstado(id, autenticacion.getName(), cambio);
    }
}
