package com.lalucha.backend.controller;

import com.lalucha.backend.service.PedidoService;
import com.lalucha.backend.service.PedidoService.CambioEstado;
import com.lalucha.backend.service.PedidoService.PedidoVista;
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

/**
 * Gestion de pedidos en tienda (personal STAFF o ADMIN).
 * - GET   /api/admin/pedidos?sede=LIM-SALAVERRY&estado=ACTIVOS   bandeja por sede y estado
 * - PATCH /api/admin/pedidos/{id}/estado                         avanzar o cancelar el pedido
 * Para marcar ENTREGADO se exige el codigo de recojo que el cliente recibio al pagar.
 */
@RestController
@RequestMapping("/api/admin/pedidos")
public class PedidoAdminController {

    private final PedidoService servicio;

    public PedidoAdminController(PedidoService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    public List<PedidoVista> bandeja(@RequestParam(required = false) String sede,
                                     @RequestParam(required = false) String estado) {
        return servicio.bandeja(sede, estado);
    }

    @PatchMapping("/{id}/estado")
    public PedidoVista cambiarEstado(@PathVariable Long id, @Valid @RequestBody CambioEstado cambio,
                                     Authentication autenticacion) {
        return servicio.cambiarEstado(id, autenticacion.getName(), cambio);
    }
}
