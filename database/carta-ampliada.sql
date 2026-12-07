-- ============================================================================
-- Carta ampliada de la tienda (Semana 18)
-- PostgreSQL 16+  |  Catálogo: categorias y productos
--
-- Completa la carta con más combos, bebidas, extras y postres, agrega dos
-- sánguches de la casa y asigna fotos a los productos que tienen imagen en la
-- tienda (frontend-react/public/img). Los precios son referenciales: el
-- administrador puede ajustarlos desde el panel.
--
-- Se puede ejecutar sobre una base que ya existe (Azure): no borra datos y
-- puede correrse dos veces sin error. Para deshacerlo: carta-ampliada-revertir.sql
-- Uso: psql -h <servidor> -U <usuario> -d <base> -v ON_ERROR_STOP=1 -f database/carta-ampliada.sql
-- ============================================================================

SET search_path TO lalucha;

BEGIN;

INSERT INTO productos
    (categoria_id, sku, nombre, slug, descripcion, precio, precio_oferta, imagen_url, es_combo, es_personalizable, stock_minimo)
VALUES
    -- Sánguches
    ((SELECT id FROM categorias WHERE codigo = 'SANGUCHES'),
     'SG-PAV-01', 'Sánguche de Pavo', 'sanguche-pavo',
     'Pavo horneado en casa, lechuga, tomate y sarza criolla.', 16.90, NULL, '/img/pavo.webp', FALSE, TRUE, 8),
    ((SELECT id FROM categorias WHERE codigo = 'SANGUCHES'),
     'SG-ASA-01', 'Sánguche de Asado', 'sanguche-asado',
     'Asado de res en su jugo, cebolla caramelizada y crema de rocoto.', 18.90, NULL, '/img/asado.webp', FALSE, TRUE, 8),

    -- Combos (se muestran también en Promociones)
    ((SELECT id FROM categorias WHERE codigo = 'COMBOS'),
     'CB-LEC-01', 'Combo Lechón', 'combo-lechon',
     'Sánguche de lechón, papas huayro crocantes y chicha helada.', 26.90, 24.90, '/img/lechon.webp', TRUE, FALSE, 5),
    ((SELECT id FROM categorias WHERE codigo = 'COMBOS'),
     'CB-PAV-01', 'Combo Pavo', 'combo-pavo',
     'Sánguche de pavo, camote frito y limonada.', 24.90, NULL, '/img/pavo.webp', TRUE, FALSE, 5),
    ((SELECT id FROM categorias WHERE codigo = 'COMBOS'),
     'CB-DUO-01', 'Combo Dúo Criollo', 'combo-duo-criollo',
     'Dos sánguches a elección entre chicharrón y lechón, dos papas huayro y dos chichas.', 46.90, 42.90, '/img/chicharron.webp', TRUE, FALSE, 5),
    ((SELECT id FROM categorias WHERE codigo = 'COMBOS'),
     'CB-FAM-01', 'Combo Familiar', 'combo-familiar',
     'Cuatro sánguches clásicos, dos porciones de papas huayro y una jarra de chicha de 1 litro.', 79.90, 72.90, '/img/asado.webp', TRUE, FALSE, 3),

    -- Bebidas
    ((SELECT id FROM categorias WHERE codigo = 'BEBIDAS'),
     'BB-LIM-01', 'Limonada', 'limonada',
     'Limonada fresca preparada al momento.', 6.90, NULL, NULL, FALSE, FALSE, 10),
    ((SELECT id FROM categorias WHERE codigo = 'BEBIDAS'),
     'BB-MAR-01', 'Maracuyá helado', 'maracuya-helado',
     'Refresco de maracuyá natural.', 6.90, NULL, NULL, FALSE, FALSE, 10),
    ((SELECT id FROM categorias WHERE codigo = 'BEBIDAS'),
     'BB-GAS-01', 'Gaseosa personal', 'gaseosa-personal',
     'Gaseosa de 500 ml, sabor a elección.', 4.50, NULL, NULL, FALSE, FALSE, 12),
    ((SELECT id FROM categorias WHERE codigo = 'BEBIDAS'),
     'BB-AGU-01', 'Agua mineral', 'agua-mineral',
     'Agua mineral de 625 ml, con o sin gas.', 3.50, NULL, NULL, FALSE, FALSE, 12),
    ((SELECT id FROM categorias WHERE codigo = 'BEBIDAS'),
     'BB-CAF-01', 'Café pasado', 'cafe-pasado',
     'Café peruano pasado al momento.', 5.00, NULL, NULL, FALSE, FALSE, 10),

    -- Extras
    ((SELECT id FROM categorias WHERE codigo = 'EXTRAS'),
     'EX-CAM-01', 'Camote frito', 'camote-frito',
     'Porción de camote frito crocante.', 6.50, NULL, NULL, FALSE, FALSE, 8),
    ((SELECT id FROM categorias WHERE codigo = 'EXTRAS'),
     'EX-SAR-01', 'Porción de sarza criolla', 'porcion-sarza-criolla',
     'Cebolla, ají limo y limón, como la de nuestros sánguches.', 2.50, NULL, NULL, FALSE, FALSE, 10),
    ((SELECT id FROM categorias WHERE codigo = 'EXTRAS'),
     'EX-SAL-01', 'Salsas de la casa', 'salsas-de-la-casa',
     'Ají, rocoto y huacatay para acompañar tu pedido.', 2.00, NULL, NULL, FALSE, FALSE, 10),
    ((SELECT id FROM categorias WHERE codigo = 'EXTRAS'),
     'EX-YUC-01', 'Yucas fritas', 'yucas-fritas',
     'Yucas doradas con salsa huancaína.', 7.50, NULL, NULL, FALSE, FALSE, 8),

    -- Postres
    ((SELECT id FROM categorias WHERE codigo = 'POSTRES'),
     'PS-PIC-01', 'Picarones', 'picarones',
     'Picarones de zapallo y camote con miel de chancaca.', 9.90, NULL, NULL, FALSE, FALSE, 6),
    ((SELECT id FROM categorias WHERE codigo = 'POSTRES'),
     'PS-ARR-01', 'Arroz con leche', 'arroz-con-leche',
     'Arroz con leche cremoso con canela.', 6.90, NULL, NULL, FALSE, FALSE, 6),
    ((SELECT id FROM categorias WHERE codigo = 'POSTRES'),
     'PS-MAZ-01', 'Mazamorra morada', 'mazamorra-morada',
     'Mazamorra de maíz morado con frutas.', 6.90, NULL, NULL, FALSE, FALSE, 6),
    ((SELECT id FROM categorias WHERE codigo = 'POSTRES'),
     'PS-ALF-01', 'Alfajores de maicena', 'alfajores-maicena',
     'Dos alfajores rellenos de manjar blanco.', 5.50, NULL, NULL, FALSE, FALSE, 6)
ON CONFLICT (sku) DO NOTHING;

-- Fotos para los productos que ya estaban en la carta
UPDATE productos SET imagen_url = '/img/chicharron.webp' WHERE sku IN ('SG-CHI-01', 'CB-CHI-01') AND imagen_url IS NULL;
UPDATE productos SET imagen_url = '/img/lechon.webp'     WHERE sku = 'SA-SAN-08' AND imagen_url IS NULL;

COMMIT;

-- Comprobación
SELECT c.nombre AS categoria, COUNT(*) AS productos
FROM productos p JOIN categorias c ON c.id = p.categoria_id
WHERE p.activo
GROUP BY c.nombre, c.orden
ORDER BY c.orden;
