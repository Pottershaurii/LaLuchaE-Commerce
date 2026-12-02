-- ============================================================================
-- Gestión de Solicitudes de Servicio (Semana 10 - diseño; Semana 17 - código)
-- PostgreSQL 16+  |  Mejora 3 del docente (APF3): /api/cliente/solicitudes
--
-- Catálogo REQ-INFO-01, REQ-ACC-01 y REQ-ACC-02 con su SLA en horas laborables,
-- historial de estados de solo inserción y auditoría de accesos encadenada con SHA-256.
--
-- Se puede ejecutar sobre una base que ya existe (Azure): no borra datos y
-- puede correrse dos veces sin error. Para deshacerlo: solicitudes-revertir.sql
-- Uso: psql -h <servidor> -U <usuario> -d <base> -v ON_ERROR_STOP=1 -f database/solicitudes.sql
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
