package com.lalucha.backend.service;

/** El usuario no puede hacer esta accion (rol insuficiente o segregacion de funciones). Se responde 403. */
public class AccionNoPermitidaException extends RuntimeException {

    public AccionNoPermitidaException(String mensaje) {
        super(mensaje);
    }
}
