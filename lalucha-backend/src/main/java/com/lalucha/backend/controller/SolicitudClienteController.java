package com.lalucha.backend.controller;

import com.lalucha.backend.service.SolicitudService;
import com.lalucha.backend.service.SolicitudService.DatosSolicitud;
import com.lalucha.backend.service.SolicitudService.Encuesta;
import com.lalucha.backend.service.SolicitudService.SolicitudVista;
import com.lalucha.backend.service.SolicitudService.TipoVista;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

/**
 * Centro de ayuda del cliente: gestion de solicitudes de servicio (Semana 10 / mejora 3 del APF3).
 * - GET  /api/cliente/solicitudes/catalogo       tipos de solicitud con su SLA
 * - POST /api/cliente/solicitudes                registrar (queda VALIDADA si pasa la validacion automatica)
 * - GET  /api/cliente/solicitudes                mis solicitudes
 * - GET  /api/cliente/solicitudes/{id}           detalle con historial de estados
 * - POST /api/cliente/solicitudes/{id}/encuesta  calificar de 1 a 5 y cerrar
 * Acceso: cualquier usuario autenticado (CLIENTE, STAFF o ADMIN), ver SecurityConfig.
 */
@RestController
@RequestMapping("/api/cliente/solicitudes")
public class SolicitudClienteController {

    private final SolicitudService servicio;

    public SolicitudClienteController(SolicitudService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/catalogo")
    public List<TipoVista> catalogo(Authentication autenticacion) {
        return servicio.catalogo(autenticacion.getName());
    }

    @PostMapping
    public ResponseEntity<SolicitudVista> registrar(@Valid @RequestBody DatosSolicitud datos,
                                                    Authentication autenticacion) {
        return ResponseEntity.status(HttpStatus.CREATED).body(servicio.registrar(autenticacion.getName(), datos));
    }

    @GetMapping
    public List<SolicitudVista> misSolicitudes(Authentication autenticacion) {
        return servicio.misSolicitudes(autenticacion.getName());
    }

    @GetMapping("/{id}")
    public Map<String, Object> detalle(@PathVariable Long id, Authentication autenticacion) {
        return servicio.detalle(id, autenticacion.getName());
    }

    @PostMapping("/{id}/encuesta")
    public SolicitudVista encuesta(@PathVariable Long id, @Valid @RequestBody Encuesta encuesta,
                                   Authentication autenticacion) {
        return servicio.cerrarConEncuesta(id, autenticacion.getName(), encuesta);
    }
}
