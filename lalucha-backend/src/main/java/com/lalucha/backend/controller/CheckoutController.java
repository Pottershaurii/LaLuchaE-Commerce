package com.lalucha.backend.controller;

import com.lalucha.backend.service.PedidoService;
import com.lalucha.backend.service.PedidoService.DatosCheckout;
import com.lalucha.backend.service.PedidoService.PedidoVista;
import com.lalucha.backend.service.PedidoService.SedeVista;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Checkout con recojo en tienda y pasarela de pago simulada (HU-08).
 * - GET  /api/checkout/sedes     sedes de recojo
 * - POST /api/checkout           paga y registra el pedido (201, o 402 si el pago es rechazado)
 * - GET  /api/checkout/pedidos   mis pedidos con su estado e historial
 * Acceso: CLIENTE o ADMIN, ver SecurityConfig.
 */
@RestController
@RequestMapping("/api/checkout")
public class CheckoutController {

    private final PedidoService servicio;

    public CheckoutController(PedidoService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/sedes")
    public List<SedeVista> sedes() {
        return servicio.sedes();
    }

    @PostMapping
    public ResponseEntity<PedidoVista> pagar(@Valid @RequestBody DatosCheckout datos, Authentication autenticacion) {
        return ResponseEntity.status(HttpStatus.CREATED).body(servicio.crearPedido(autenticacion.getName(), datos));
    }

    @GetMapping("/pedidos")
    public List<PedidoVista> misPedidos(Authentication autenticacion) {
        return servicio.misPedidos(autenticacion.getName());
    }
}
