-- ============================================================================
-- Reversión de carta-ampliada.sql
-- Quita los productos agregados (si ningún pedido los usa, se eliminan; si ya
-- se vendieron, solo se desactivan) y retira las fotos asignadas.
-- Uso: psql -h <servidor> -U <usuario> -d <base> -v ON_ERROR_STOP=1 -f database/carta-ampliada-revertir.sql
-- ============================================================================

SET search_path TO lalucha;

BEGIN;

CREATE TEMP TABLE carta_ampliada_skus (sku VARCHAR(40)) ON COMMIT DROP;
INSERT INTO carta_ampliada_skus VALUES
    ('SG-PAV-01'), ('SG-ASA-01'),
    ('CB-LEC-01'), ('CB-PAV-01'), ('CB-DUO-01'), ('CB-FAM-01'),
    ('BB-LIM-01'), ('BB-MAR-01'), ('BB-GAS-01'), ('BB-AGU-01'), ('BB-CAF-01'),
    ('EX-CAM-01'), ('EX-SAR-01'), ('EX-SAL-01'), ('EX-YUC-01'),
    ('PS-PIC-01'), ('PS-ARR-01'), ('PS-MAZ-01'), ('PS-ALF-01');

UPDATE productos SET activo = FALSE
WHERE sku IN (SELECT sku FROM carta_ampliada_skus)
  AND id IN (SELECT producto_id FROM pedido_detalle);

DELETE FROM productos
WHERE sku IN (SELECT sku FROM carta_ampliada_skus)
  AND id NOT IN (SELECT producto_id FROM pedido_detalle);

UPDATE productos SET imagen_url = NULL
WHERE sku IN ('SG-CHI-01', 'CB-CHI-01', 'SA-SAN-08')
  AND imagen_url LIKE '/img/%';

COMMIT;
