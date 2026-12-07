-- ============================================================================
-- HU-10 | Plataforma E-commerce La Lucha
-- Motor: PostgreSQL 16+
-- ============================================================================
-- Convención:
--   * PK bigserial (Long en Java)
--   * timestamps created_at / updated_at
--   * soft-delete con activo BOOLEAN donde aplica
--   * dinero NUMERIC(10,2)
--   * enums como VARCHAR + CHECK
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS lalucha;
SET search_path TO lalucha, public;

-- ----------------------------------------------------------------------------
-- 1. SEGURIDAD Y PERSONAS  (HU-01, HU-02)
-- ----------------------------------------------------------------------------

CREATE TABLE roles (
    id              BIGSERIAL PRIMARY KEY,
    codigo          VARCHAR(30)  NOT NULL UNIQUE,  -- ADMIN, CLIENTE, STAFF
    nombre          VARCHAR(80)  NOT NULL,
    descripcion     VARCHAR(255),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE usuarios (
    id                  BIGSERIAL PRIMARY KEY,
    rol_id              BIGINT       NOT NULL REFERENCES roles(id),
    email               VARCHAR(180) NOT NULL,
    password_hash       VARCHAR(255) NOT NULL,          -- BCrypt (Spring Security)
    nombres             VARCHAR(120) NOT NULL,
    apellidos           VARCHAR(120) NOT NULL,
    telefono            VARCHAR(20),
    email_verificado    BOOLEAN      NOT NULL DEFAULT FALSE,
    token_verificacion  VARCHAR(120),
    token_expira_en     TIMESTAMPTZ,             -- Vencimiento del código
    activo              BOOLEAN      NOT NULL DEFAULT TRUE,
    ultimo_acceso       TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_usuarios_email UNIQUE (email)
);

CREATE INDEX ix_usuarios_rol    ON usuarios (rol_id);
CREATE INDEX ix_usuarios_activo ON usuarios (activo);

CREATE TABLE clientes (
    id                  BIGSERIAL PRIMARY KEY,
    usuario_id          BIGINT       NOT NULL UNIQUE REFERENCES usuarios(id),
    dni                 VARCHAR(15),
    fecha_nacimiento    DATE,
    direccion           VARCHAR(255),
    distrito            VARCHAR(80),
    referencia          VARCHAR(255),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_clientes_dni UNIQUE (dni)
);

-- ----------------------------------------------------------------------------
-- 2. CATÁLOGO  (HU-03)  — Sanguches, Combos, Bebidas, Extras, 
--    Postres + promociones
-- ----------------------------------------------------------------------------

CREATE TABLE categorias (
    id              BIGSERIAL PRIMARY KEY,
    codigo          VARCHAR(40)  NOT NULL UNIQUE,  -- SANGUCHES, COMBOS, BEBIDAS...
    nombre          VARCHAR(80)  NOT NULL,
    descripcion     VARCHAR(255),
    icono           VARCHAR(80),
    orden           INTEGER      NOT NULL DEFAULT 0,
    activo          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE productos (
    id                  BIGSERIAL PRIMARY KEY,
    categoria_id        BIGINT        NOT NULL REFERENCES categorias(id),
    sku                 VARCHAR(40)   NOT NULL UNIQUE,
    nombre              VARCHAR(120)  NOT NULL,
    slug                VARCHAR(140)  NOT NULL UNIQUE,
    descripcion         TEXT,
    precio              NUMERIC(10,2) NOT NULL CHECK (precio >= 0),
    precio_oferta       NUMERIC(10,2) CHECK (precio_oferta IS NULL OR precio_oferta >= 0),
    imagen_url          VARCHAR(500),
    es_combo            BOOLEAN       NOT NULL DEFAULT FALSE,
    es_personalizable   BOOLEAN       NOT NULL DEFAULT FALSE,  -- HU-04
    tiempo_prep_min     INTEGER,
    stock_minimo        INTEGER       NOT NULL DEFAULT 5,      -- alerta de stock crítico
    activo              BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX ix_productos_categoria ON productos (categoria_id);
CREATE INDEX ix_productos_activo    ON productos (activo);

-- Combos: que productos simples incluye un combo (Combo Butifarra = butifarra + papas + chicha)
CREATE TABLE combo_items (
    id                  BIGSERIAL PRIMARY KEY,
    combo_id            BIGINT  NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    producto_id         BIGINT  NOT NULL REFERENCES productos(id),
    cantidad            INTEGER NOT NULL DEFAULT 1 CHECK (cantidad > 0),
    CONSTRAINT uq_combo_item UNIQUE (combo_id, producto_id),
    CONSTRAINT ck_combo_no_self CHECK (combo_id <> producto_id)
);

-- ----------------------------------------------------------------------------
-- 3. PERSONALIZACIÓN DE PEDIDO  (HU-04): tipo de pan, salsas, adiciones
-- ----------------------------------------------------------------------------

CREATE TABLE grupos_opcion (
    id              BIGSERIAL PRIMARY KEY,
    codigo          VARCHAR(40)  NOT NULL UNIQUE,  -- PAN, SALSA, ADICION
    nombre          VARCHAR(80)  NOT NULL,
    obligatorio     BOOLEAN      NOT NULL DEFAULT FALSE,
    max_seleccion   INTEGER      NOT NULL DEFAULT 1 CHECK (max_seleccion > 0)
);

CREATE TABLE opciones (
    id                  BIGSERIAL PRIMARY KEY,
    grupo_id            BIGINT        NOT NULL REFERENCES grupos_opcion(id),
    nombre              VARCHAR(80)   NOT NULL,
    precio_extra        NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (precio_extra >= 0),
    activo              BOOLEAN       NOT NULL DEFAULT TRUE
);

CREATE TABLE producto_opcion (
    producto_id     BIGINT NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    opcion_id       BIGINT NOT NULL REFERENCES opciones(id)  ON DELETE CASCADE,
    PRIMARY KEY (producto_id, opcion_id)
);

-- ----------------------------------------------------------------------------
-- 4. INVENTARIO  (HU-10 núcleo + stock en tiempo real del README)
--    Se descuenta por RECETA al confirmar un pedido pagado.
-- ----------------------------------------------------------------------------

CREATE TABLE insumos (
    id                  BIGSERIAL PRIMARY KEY,
    codigo              VARCHAR(40)   NOT NULL UNIQUE,
    nombre              VARCHAR(120)  NOT NULL,
    unidad              VARCHAR(20)   NOT NULL,          -- UND, GR, ML
    stock_actual        NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo        NUMERIC(12,3) NOT NULL DEFAULT 0,
    costo_unitario      NUMERIC(10,2),
    activo              BOOLEAN       NOT NULL DEFAULT TRUE,
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Receta: cuánto insumo consume 1 unidad de producto
CREATE TABLE producto_insumo (
    producto_id     BIGINT        NOT NULL REFERENCES productos(id) ON DELETE CASCADE,
    insumo_id       BIGINT        NOT NULL REFERENCES insumos(id),
    cantidad        NUMERIC(12,3) NOT NULL CHECK (cantidad > 0),
    PRIMARY KEY (producto_id, insumo_id)
);

CREATE TABLE movimientos_inventario (
    id              BIGSERIAL PRIMARY KEY,
    insumo_id       BIGINT        NOT NULL REFERENCES insumos(id),
    tipo            VARCHAR(20)   NOT NULL,
    cantidad        NUMERIC(12,3) NOT NULL CHECK (cantidad > 0),
    stock_resultante NUMERIC(12,3) NOT NULL,
    pedido_id       BIGINT,                              -- FK se agrega luego (circular)
    motivo          VARCHAR(255),
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_mov_tipo CHECK (tipo IN ('ENTRADA', 'SALIDA', 'AJUSTE'))
);

CREATE INDEX ix_mov_insumo_fecha ON movimientos_inventario (insumo_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. PEDIDOS Y PAGOS  (HU-04, HU-05)
-- ----------------------------------------------------------------------------

CREATE TABLE pedidos (
    id                  BIGSERIAL PRIMARY KEY,
    codigo              VARCHAR(20)   NOT NULL UNIQUE,   -- LL-2026-0001
    cliente_id          BIGINT        NOT NULL REFERENCES clientes(id),
    estado              VARCHAR(20)   NOT NULL DEFAULT 'PENDIENTE',
    tipo_entrega        VARCHAR(20)   NOT NULL DEFAULT 'RECOJO',
    direccion_entrega   VARCHAR(255),
    subtotal            NUMERIC(10,2) NOT NULL DEFAULT 0,
    costo_envio         NUMERIC(10,2) NOT NULL DEFAULT 0,
    total               NUMERIC(10,2) NOT NULL DEFAULT 0,
    notas               VARCHAR(255),
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_pedido_estado CHECK (estado IN
        ('PENDIENTE', 'PAGADO', 'EN_PREPARACION', 'LISTO', 'ENVIADO', 'ENTREGADO', 'CANCELADO')),
    CONSTRAINT ck_pedido_entrega CHECK (tipo_entrega IN ('RECOJO', 'DELIVERY'))
);

CREATE INDEX ix_pedidos_cliente ON pedidos (cliente_id);
CREATE INDEX ix_pedidos_estado  ON pedidos (estado);

ALTER TABLE movimientos_inventario
    ADD CONSTRAINT fk_mov_pedido
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id);

CREATE TABLE pedido_detalle (
    id              BIGSERIAL PRIMARY KEY,
    pedido_id       BIGINT        NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
    producto_id     BIGINT        NOT NULL REFERENCES productos(id),
    cantidad        INTEGER       NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
    subtotal        NUMERIC(10,2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE pedido_detalle_opcion (
    detalle_id      BIGINT NOT NULL REFERENCES pedido_detalle(id) ON DELETE CASCADE,
    opcion_id       BIGINT NOT NULL REFERENCES opciones(id),
    precio_extra    NUMERIC(10,2) NOT NULL DEFAULT 0,
    PRIMARY KEY (detalle_id, opcion_id)
);

CREATE TABLE pagos (
    id                  BIGSERIAL PRIMARY KEY,
    pedido_id           BIGINT        NOT NULL REFERENCES pedidos(id),
    metodo              VARCHAR(30)   NOT NULL,          -- TARJETA, YAPE, PLIN, EFECTIVO
    estado              VARCHAR(20)   NOT NULL DEFAULT 'PENDIENTE',
    monto               NUMERIC(10,2) NOT NULL CHECK (monto >= 0),
    referencia_pasarela VARCHAR(120),
    pagado_en           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT ck_pago_metodo CHECK (metodo IN ('TARJETA', 'YAPE', 'PLIN', 'EFECTIVO')),
    CONSTRAINT ck_pago_estado CHECK (estado IN ('PENDIENTE', 'APROBADO', 'RECHAZADO', 'REEMBOLSADO'))
);

CREATE INDEX ix_pagos_pedido ON pagos (pedido_id);

-- ----------------------------------------------------------------------------
-- 6. TRIGGER updated_at 
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_usuarios_updated
    BEFORE UPDATE ON usuarios FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
CREATE TRIGGER trg_clientes_updated
    BEFORE UPDATE ON clientes FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
CREATE TRIGGER trg_productos_updated
    BEFORE UPDATE ON productos FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
CREATE TRIGGER trg_pedidos_updated
    BEFORE UPDATE ON pedidos FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. GESTIÓN DE INCIDENTES  (Semana 14 - Sesión 28)
--    Ticket + Estado + Prioridad (impacto x urgencia) + Asignado (nivel de soporte).
--    El mismo bloque está en database/incidentes.sql para bases ya instaladas.
-- ----------------------------------------------------------------------------

-- Ciclo de vida del ticket. "activo" = se muestra en el panel de seguimiento.
CREATE TABLE IF NOT EXISTS estados_ticket (
    id      SMALLINT    PRIMARY KEY,
    nombre  VARCHAR(40) NOT NULL UNIQUE,
    activo  BOOLEAN     NOT NULL
);

-- Prioridad según la matriz impacto x urgencia, con su tiempo objetivo de resolución (SLA).
CREATE TABLE IF NOT EXISTS prioridades (
    id              SMALLINT    PRIMARY KEY,
    codigo          VARCHAR(2)  NOT NULL UNIQUE,
    nombre          VARCHAR(40) NOT NULL,
    impacto         VARCHAR(10) NOT NULL CHECK (impacto IN ('ALTO', 'MEDIO', 'BAJO')),
    urgencia        VARCHAR(10) NOT NULL CHECK (urgencia IN ('ALTA', 'MEDIA', 'BAJA')),
    horas_objetivo  INTEGER     NOT NULL CHECK (horas_objetivo > 0)
);

-- Grupos de soporte que pueden tener asignado un ticket (niveles 1, 2 y 3).
CREATE TABLE IF NOT EXISTS asignados (
    id          SMALLINT     PRIMARY KEY,
    nombre      VARCHAR(80)  NOT NULL UNIQUE,
    nivel       SMALLINT     NOT NULL CHECK (nivel BETWEEN 1 AND 3),
    descripcion VARCHAR(255)
);

-- Código legible del ticket: INC-001, INC-002 ... (crece a 4 dígitos sin repetirse)
CREATE SEQUENCE IF NOT EXISTS ticket_codigo_seq;

CREATE OR REPLACE FUNCTION siguiente_codigo_ticket()
RETURNS VARCHAR AS $$
    SELECT 'INC-' || LPAD(n::TEXT, GREATEST(3, LENGTH(n::TEXT)), '0')
    FROM (SELECT nextval('lalucha.ticket_codigo_seq') AS n) AS s;
$$ LANGUAGE sql;

CREATE TABLE IF NOT EXISTS tickets (
    id                  BIGSERIAL    PRIMARY KEY,
    codigo              VARCHAR(20)  NOT NULL UNIQUE DEFAULT siguiente_codigo_ticket(),
    titulo              VARCHAR(150) NOT NULL,
    modulo              VARCHAR(60)  NOT NULL,
    descripcion         TEXT         NOT NULL,
    estado_id           SMALLINT     NOT NULL DEFAULT 1 REFERENCES estados_ticket (id),
    prioridad_id        SMALLINT     NOT NULL REFERENCES prioridades (id),
    usuario_reporta_id  BIGINT       NOT NULL REFERENCES usuarios (id),
    asignado_id         SMALLINT     REFERENCES asignados (id),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_tickets_estado    ON tickets (estado_id);
CREATE INDEX IF NOT EXISTS ix_tickets_prioridad ON tickets (prioridad_id);
CREATE INDEX IF NOT EXISTS ix_tickets_reporta   ON tickets (usuario_reporta_id);

DROP TRIGGER IF EXISTS trg_tickets_updated ON tickets;
CREATE TRIGGER trg_tickets_updated
    BEFORE UPDATE ON tickets FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

-- Datos de referencia
INSERT INTO estados_ticket (id, nombre, activo) VALUES
    (1, 'Abierto',        TRUE),
    (2, 'En diagnóstico', TRUE),
    (3, 'Resuelto',       TRUE),
    (4, 'Cerrado',        FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO prioridades (id, codigo, nombre, impacto, urgencia, horas_objetivo) VALUES
    (1, 'P1', 'Crítico', 'ALTO',  'ALTA',   4),
    (2, 'P2', 'Alto',    'ALTO',  'MEDIA',  8),
    (3, 'P3', 'Normal',  'MEDIO', 'MEDIA', 24),
    (4, 'P4', 'Bajo',    'BAJO',  'BAJA',  72)
ON CONFLICT (id) DO NOTHING;

INSERT INTO asignados (id, nombre, nivel, descripcion) VALUES
    (1, 'Help Desk',                     1, 'Recibe y clasifica todos los tickets; resuelve los casos conocidos'),
    (2, 'Especialista de base de datos', 2, 'Errores de datos, consultas lentas y conexiones a PostgreSQL'),
    (3, 'Equipo de desarrollo',          3, 'Errores de código, integraciones y despliegues')
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- ============================================================================
-- Gestión de Solicitudes de Servicio (copia de database/solicitudes.sql)
-- ============================================================================
BEGIN;

SET search_path TO lalucha, public;

-- Catálogo de servicios (Semana 10, Paso 1 y Paso 3)
CREATE TABLE IF NOT EXISTS tipos_solicitud (
    codigo               VARCHAR(20)  PRIMARY KEY,
    nombre               VARCHAR(120) NOT NULL,
    categoria            VARCHAR(20)  NOT NULL CHECK (categoria IN ('INFORMACION', 'ACCESO', 'PROVISION')),
    requiere_aprobacion  BOOLEAN      NOT NULL,
    prioridad            VARCHAR(10)  NOT NULL CHECK (prioridad IN ('ALTA', 'MEDIA', 'BAJA')),
    horas_respuesta      INTEGER      NOT NULL CHECK (horas_respuesta > 0),
    horas_sla            INTEGER      NOT NULL CHECK (horas_sla > 0)
);

-- Código legible: REQ-INFO-01-0001, REQ-ACC-01-0002 ... (un solo contador para todo el catálogo)
CREATE SEQUENCE IF NOT EXISTS solicitud_codigo_seq;

CREATE TABLE IF NOT EXISTS solicitudes (
    id                    BIGSERIAL    PRIMARY KEY,
    codigo                VARCHAR(30)  NOT NULL UNIQUE,
    tipo_codigo           VARCHAR(20)  NOT NULL REFERENCES tipos_solicitud (codigo),
    solicitante_id        BIGINT       NOT NULL REFERENCES usuarios (id),
    asunto                VARCHAR(100) NOT NULL,
    detalle               VARCHAR(500) NOT NULL,
    categoria_consulta    VARCHAR(40),
    numero_pedido         VARCHAR(30),
    rol_solicitado        VARCHAR(30),
    area                  VARCHAR(40),
    supervisor            VARCHAR(120),
    vigencia_desde        DATE,
    vigencia_hasta        DATE,
    estado                VARCHAR(15)  NOT NULL DEFAULT 'REGISTRADA'
                          CHECK (estado IN ('REGISTRADA', 'VALIDADA', 'APROBADA', 'RECHAZADA', 'RESUELTA', 'CERRADA')),
    respuesta             VARCHAR(1000),
    aprobador_id          BIGINT       REFERENCES usuarios (id),
    ejecutor_id           BIGINT       REFERENCES usuarios (id),
    calificacion          SMALLINT     CHECK (calificacion BETWEEN 1 AND 5),
    comentario_encuesta   VARCHAR(300),
    primera_respuesta_at  TIMESTAMPTZ,
    resuelta_at           TIMESTAMPTZ,
    cerrada_at            TIMESTAMPTZ,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- Segregación de funciones (SoD): nadie aprueba lo que pidió ni ejecuta lo que aprobó
    CONSTRAINT ck_solicitud_sod_aprobador CHECK (aprobador_id IS NULL OR aprobador_id <> solicitante_id),
    CONSTRAINT ck_solicitud_sod_ejecutor  CHECK (ejecutor_id IS NULL OR aprobador_id IS NULL OR ejecutor_id <> aprobador_id),
    CONSTRAINT ck_solicitud_vigencia      CHECK (vigencia_desde IS NULL OR vigencia_hasta IS NULL OR vigencia_hasta >= vigencia_desde)
);

CREATE INDEX IF NOT EXISTS ix_solicitudes_estado      ON solicitudes (estado);
CREATE INDEX IF NOT EXISTS ix_solicitudes_solicitante ON solicitudes (solicitante_id);
CREATE INDEX IF NOT EXISTS ix_solicitudes_tipo        ON solicitudes (tipo_codigo);

CREATE OR REPLACE FUNCTION asignar_codigo_solicitud()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.codigo IS NULL THEN
        NEW.codigo := NEW.tipo_codigo || '-' || LPAD(nextval('lalucha.solicitud_codigo_seq')::TEXT, 4, '0');
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_solicitudes_codigo ON solicitudes;
CREATE TRIGGER trg_solicitudes_codigo
    BEFORE INSERT ON solicitudes FOR EACH ROW EXECUTE PROCEDURE asignar_codigo_solicitud();

DROP TRIGGER IF EXISTS trg_solicitudes_updated ON solicitudes;
CREATE TRIGGER trg_solicitudes_updated
    BEFORE UPDATE ON solicitudes FOR EACH ROW EXECUTE PROCEDURE set_updated_at();

-- Historial de estados: solo inserción (Semana 10, Paso 2)
CREATE TABLE IF NOT EXISTS solicitud_historial (
    id               BIGSERIAL     PRIMARY KEY,
    solicitud_id     BIGINT        NOT NULL REFERENCES solicitudes (id),
    estado_anterior  VARCHAR(15),
    estado_nuevo     VARCHAR(15)   NOT NULL,
    usuario_id       BIGINT        NOT NULL REFERENCES usuarios (id),
    comentario       VARCHAR(1000),
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_solicitud_historial_solicitud ON solicitud_historial (solicitud_id);

CREATE OR REPLACE FUNCTION bloquear_cambio_registro_inmutable()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'La tabla % es de solo insercion: no se permite % (registro inmutable)', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_solicitud_historial_inmutable ON solicitud_historial;
CREATE TRIGGER trg_solicitud_historial_inmutable
    BEFORE UPDATE OR DELETE ON solicitud_historial
    FOR EACH ROW EXECUTE PROCEDURE bloquear_cambio_registro_inmutable();

-- Auditoría de accesos otorgados (REQ-ACC-01): solo inserción y encadenada con SHA-256
CREATE TABLE IF NOT EXISTS auditoria_accesos (
    id              BIGSERIAL    PRIMARY KEY,
    solicitud_id    BIGINT       NOT NULL REFERENCES solicitudes (id),
    usuario_id      BIGINT       NOT NULL REFERENCES usuarios (id),
    rol_anterior    VARCHAR(30)  NOT NULL,
    rol_nuevo       VARCHAR(30)  NOT NULL,
    aprobador_id    BIGINT       NOT NULL REFERENCES usuarios (id),
    ejecutor_id     BIGINT       NOT NULL REFERENCES usuarios (id),
    vigencia_hasta  DATE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    hash_anterior   CHAR(64),
    hash            CHAR(64)     NOT NULL
);

CREATE OR REPLACE FUNCTION encadenar_auditoria_accesos()
RETURNS TRIGGER AS $$
BEGIN
    -- Un registro a la vez, para que la cadena no se bifurque
    PERFORM pg_advisory_xact_lock(hashtext('lalucha.auditoria_accesos'));
    SELECT hash INTO NEW.hash_anterior FROM lalucha.auditoria_accesos ORDER BY id DESC LIMIT 1;
    NEW.created_at := COALESCE(NEW.created_at, NOW());
    NEW.hash := encode(sha256(convert_to(concat_ws('|',
                    COALESCE(NEW.hash_anterior, 'GENESIS'), NEW.solicitud_id, NEW.usuario_id,
                    NEW.rol_anterior, NEW.rol_nuevo, NEW.aprobador_id, NEW.ejecutor_id,
                    NEW.vigencia_hasta, NEW.created_at), 'UTF8')), 'hex');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_auditoria_accesos_hash ON auditoria_accesos;
CREATE TRIGGER trg_auditoria_accesos_hash
    BEFORE INSERT ON auditoria_accesos FOR EACH ROW EXECUTE PROCEDURE encadenar_auditoria_accesos();

DROP TRIGGER IF EXISTS trg_auditoria_accesos_inmutable ON auditoria_accesos;
CREATE TRIGGER trg_auditoria_accesos_inmutable
    BEFORE UPDATE OR DELETE ON auditoria_accesos
    FOR EACH ROW EXECUTE PROCEDURE bloquear_cambio_registro_inmutable();

-- Datos de referencia: catálogo y SLA de la Semana 10 (horas laborables, lunes a sábado 9:00-18:00)
INSERT INTO tipos_solicitud (codigo, nombre, categoria, requiere_aprobacion, prioridad, horas_respuesta, horas_sla) VALUES
    ('REQ-INFO-01', 'Consulta sobre pedidos, productos y atención',   'INFORMACION', FALSE, 'BAJA',  4, 16),
    ('REQ-ACC-01',  'Asignación de rol de personal (STAFF o ADMIN)',   'ACCESO',      TRUE,  'MEDIA', 2,  8),
    ('REQ-ACC-02',  'Alta de un nuevo producto o combo en el catálogo', 'PROVISION',   TRUE,  'ALTA',  1,  4)
ON CONFLICT (codigo) DO NOTHING;

COMMIT;

-- ----------------------------------------------------------------------------
-- 10. PEDIDOS CON RECOJO EN TIENDA Y PAGO SIMULADO (HU-08)
--     Copia de database/pedidos-recojo.sql
-- ----------------------------------------------------------------------------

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
