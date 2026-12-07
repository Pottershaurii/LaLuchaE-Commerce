package com.lalucha.backend.service;

/** La pasarela (simulada) no aprobo el cobro. Se responde 402 y no se registra el pedido. */
public class PagoRechazadoException extends RuntimeException {

    public PagoRechazadoException(String mensaje) {
        super(mensaje);
    }
}
