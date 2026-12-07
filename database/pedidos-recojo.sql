-- ============================================================================
-- Pedidos con recojo en tienda y pasarela de pago simulada (HU-08)
-- PostgreSQL 16+  |  POST /api/checkout, GET /api/checkout/pedidos, /api/admin/pedidos
--
-- Agrega las sedes de recojo (Lima - Real Plaza Salaverry y Arequipa - Mercaderes),
-- la sede y el código de recojo en cada pedido, y el historial de estados del pedido.
--
-- Se puede ejecutar sobre una base que ya existe (Azure): no borra datos y
-- puede correrse dos veces sin error. Para deshacerlo: pedidos-recojo-revertir.sql
-- Uso: psql -h <servidor> -U <usuario> -d <base> -v ON_ERROR_STOP=1 -f database/pedidos-recojo.sql
-- ============================================================================

BEGIN;

SET search_path TO lalucha, public;

-- Sedes donde el cliente recoge su pedido
CREATE TABLE IF NOT EXISTS sedes (
    id                      BIGSERIAL    PRIMARY KEY,
    codigo                  VARCHAR(20)  NOT NULL UNIQUE,
    nombre                  VARCHAR(80)  NOT NULL,
    ciudad                  VARCHAR(40)  NOT NULL,
    direccion               VARCHAR(160) NOT NULL,
    referencia              VARCHAR(160),
    tiempo_preparacion_min  INTEGER      NOT NULL DEFAULT 20 CHECK (tiempo_preparacion_min > 0),
    activa                  BOOLEAN      NOT NULL DEFAULT TRUE
);

INSERT INTO sedes (codigo, nombre, ciudad, direccion, referencia, tiempo_preparacion_min) VALUES
    ('LIM-SALAVERRY', 'Lima - Real Plaza Salaverry', 'Lima',
     'Av. Gral. Felipe Salaverry 2370, Jesús María', 'Centro comercial Real Plaza Salaverry', 20),
    ('AQP-MERCADERES', 'Arequipa - Calle Mercaderes', 'Arequipa',
     'Calle Mercaderes 116-118, Cercado de Arequipa', 'Centro histórico de Arequipa', 20)
ON CONFLICT (codigo) DO NOTHING;

-- Datos del recojo en cada pedido
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS sede_id            BIGINT REFERENCES sedes (id);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS codigo_recojo      VARCHAR(6);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS listo_en           TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS entregado_en       TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS motivo_cancelacion VARCHAR(255);

CREATE INDEX IF NOT EXISTS ix_pedidos_sede_estado ON pedidos (sede_id, estado);

-- Código legible del pedido: LL-2026-00001 (un contador para todas las sedes)
CREATE SEQUENCE IF NOT EXISTS pedido_codigo_seq;

-- Historial de estados: solo inserción, para saber quién cambió qué y cuándo
CREATE TABLE IF NOT EXISTS pedido_historial (
    id               BIGSERIAL    PRIMARY KEY,
    pedido_id        BIGINT       NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
    estado_anterior  VARCHAR(20),
    estado_nuevo     VARCHAR(20)  NOT NULL,
    usuario_id       BIGINT       REFERENCES usuarios (id),
    comentario       VARCHAR(255),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_pedido_historial_pedido ON pedido_historial (pedido_id, created_at);

COMMIT;
