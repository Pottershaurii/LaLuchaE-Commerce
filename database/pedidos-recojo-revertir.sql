-- ============================================================================
-- Revierte database/pedidos-recojo.sql
-- Quita el historial, las columnas de recojo y las sedes. Los pedidos y pagos se conservan
-- (son ventas registradas); solo pierden la sede y el código de recojo.
-- Uso: psql -h <servidor> -U <usuario> -d <base> -v ON_ERROR_STOP=1 -f database/pedidos-recojo-revertir.sql
-- ============================================================================

BEGIN;

SET search_path TO lalucha, public;

DROP TABLE IF EXISTS pedido_historial;
DROP INDEX IF EXISTS ix_pedidos_sede_estado;

ALTER TABLE pedidos DROP COLUMN IF EXISTS motivo_cancelacion;
ALTER TABLE pedidos DROP COLUMN IF EXISTS entregado_en;
ALTER TABLE pedidos DROP COLUMN IF EXISTS listo_en;
ALTER TABLE pedidos DROP COLUMN IF EXISTS codigo_recojo;
ALTER TABLE pedidos DROP COLUMN IF EXISTS sede_id;

DROP SEQUENCE IF EXISTS pedido_codigo_seq;
DROP TABLE IF EXISTS sedes;

COMMIT;
