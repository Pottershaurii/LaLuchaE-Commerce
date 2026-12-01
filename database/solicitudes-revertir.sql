-- Reversión del módulo de solicitudes de servicio.
-- Borra las solicitudes, su historial y la auditoría de accesos: sacar antes un respaldo con
--   pg_dump -t lalucha.solicitudes -t lalucha.solicitud_historial -t lalucha.auditoria_accesos ... > solicitudes_respaldo.sql
-- Los roles ya otorgados por solicitudes REQ-ACC-01 se mantienen en lalucha.usuarios.
BEGIN;

SET search_path TO lalucha, public;

DROP TABLE IF EXISTS auditoria_accesos;
DROP TABLE IF EXISTS solicitud_historial;
DROP TABLE IF EXISTS solicitudes;
DROP TABLE IF EXISTS tipos_solicitud;
DROP SEQUENCE IF EXISTS solicitud_codigo_seq;
DROP FUNCTION IF EXISTS encadenar_auditoria_accesos();
DROP FUNCTION IF EXISTS bloquear_cambio_registro_inmutable();
DROP FUNCTION IF EXISTS asignar_codigo_solicitud();

COMMIT;
