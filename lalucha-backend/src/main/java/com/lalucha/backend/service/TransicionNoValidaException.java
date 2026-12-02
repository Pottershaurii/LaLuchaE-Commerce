package com.lalucha.backend.service;

/** La solicitud no esta en el estado que la accion necesita. Se responde 409. */
public class TransicionNoValidaException extends RuntimeException {

    public TransicionNoValidaException(String mensaje) {
        super(mensaje);
    }
}
