package com.lalucha.backend.controller;

import com.lalucha.backend.service.AccionNoPermitidaException;
import com.lalucha.backend.service.TransicionNoValidaException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.NoSuchElementException;

/**
 * Respuestas de error del modulo de solicitudes, con el mismo formato que el resto del API
 * ({"success": false, "message": ...}). Los errores de Bean Validation (400 con "errores")
 * siguen en GlobalExceptionHandler.
 */
@Order(Ordered.HIGHEST_PRECEDENCE)
@RestControllerAdvice(assignableTypes = {SolicitudClienteController.class, SolicitudAdminController.class})
public class SolicitudErrores {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> datoNoValido(IllegalArgumentException ex) {
        return error(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<Map<String, Object>> noEncontrado(NoSuchElementException ex) {
        return error(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(AccionNoPermitidaException.class)
    public ResponseEntity<Map<String, Object>> prohibido(AccionNoPermitidaException ex) {
        return error(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    @ExceptionHandler(TransicionNoValidaException.class)
    public ResponseEntity<Map<String, Object>> conflicto(TransicionNoValidaException ex) {
        return error(HttpStatus.CONFLICT, ex.getMessage());
    }

    /** Ultima barrera: la BD tambien impide aprobar lo propio o ejecutar lo aprobado por uno mismo. */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> integridad(DataIntegrityViolationException ex) {
        return error(HttpStatus.CONFLICT, "La operacion no cumple las reglas de integridad de la solicitud.");
    }

    private static ResponseEntity<Map<String, Object>> error(HttpStatus status, String mensaje) {
        Map<String, Object> cuerpo = new LinkedHashMap<>();
        cuerpo.put("success", false);
        cuerpo.put("message", mensaje);
        return ResponseEntity.status(status).body(cuerpo);
    }
}
