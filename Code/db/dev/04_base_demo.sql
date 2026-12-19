--
-- PostgreSQL database dump
--


-- Dumped from database version 17.12 (Debian 17.12-1.pgdg13+1)
-- Dumped by pg_dump version 17.12 (Debian 17.12-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.usuario DROP CONSTRAINT IF EXISTS usuario_rol_fkey;
ALTER TABLE IF EXISTS ONLY public.reserva_informe DROP CONSTRAINT IF EXISTS reserva_informe_informe_id_fkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_tipo_renta_fkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_propietario_id_fkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_estado_fkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_clasificacion_fkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_administrador_id_fkey;
ALTER TABLE IF EXISTS ONLY public.novedad_mensual DROP CONSTRAINT IF EXISTS novedad_mensual_tipo_fkey;
ALTER TABLE IF EXISTS ONLY public.novedad_mensual DROP CONSTRAINT IF EXISTS novedad_mensual_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.novedad_mensual DROP CONSTRAINT IF EXISTS novedad_mensual_bien_id_fkey;
ALTER TABLE IF EXISTS ONLY public.movimiento DROP CONSTRAINT IF EXISTS movimiento_registrado_por_fkey;
ALTER TABLE IF EXISTS ONLY public.movimiento DROP CONSTRAINT IF EXISTS movimiento_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.movimiento DROP CONSTRAINT IF EXISTS movimiento_contrato_id_fkey;
ALTER TABLE IF EXISTS ONLY public.movimiento DROP CONSTRAINT IF EXISTS movimiento_categoria_fkey;
ALTER TABLE IF EXISTS ONLY public.informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_subido_por_fkey;
ALTER TABLE IF EXISTS ONLY public.informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_contrato_id_fkey;
ALTER TABLE IF EXISTS ONLY public.historial_movimiento DROP CONSTRAINT IF EXISTS historial_movimiento_movimiento_id_fkey;
ALTER TABLE IF EXISTS ONLY public.historial_movimiento DROP CONSTRAINT IF EXISTS historial_movimiento_modificado_por_fkey;
ALTER TABLE IF EXISTS ONLY public.historial_modalidad DROP CONSTRAINT IF EXISTS historial_modalidad_tipo_renta_fkey;
ALTER TABLE IF EXISTS ONLY public.historial_modalidad DROP CONSTRAINT IF EXISTS historial_modalidad_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_tipo_fkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_subido_por_fkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_inquilino_id_fkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_administrador_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cierre_mes DROP CONSTRAINT IF EXISTS cierre_mes_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.cierre_mes DROP CONSTRAINT IF EXISTS cierre_mes_ejecutado_por_fkey;
ALTER TABLE IF EXISTS ONLY public.bien_inventario DROP CONSTRAINT IF EXISTS bien_inventario_propiedad_id_fkey;
ALTER TABLE IF EXISTS ONLY public.bien_inventario DROP CONSTRAINT IF EXISTS bien_inventario_estado_fkey;
ALTER TABLE IF EXISTS ONLY public.administrador_propiedad DROP CONSTRAINT IF EXISTS administrador_propiedad_usuario_id_fkey;
ALTER TABLE IF EXISTS ONLY public.administrador_propiedad DROP CONSTRAINT IF EXISTS administrador_propiedad_registrado_por_fkey;
ALTER TABLE IF EXISTS ONLY public.administrador_propiedad DROP CONSTRAINT IF EXISTS administrador_propiedad_propietario_id_fkey;
DROP TRIGGER IF EXISTS tr_novedad_mes_cerrado ON public.novedad_mensual;
DROP TRIGGER IF EXISTS tr_movimiento_mes_cerrado ON public.movimiento;
DROP TRIGGER IF EXISTS tr_informe_mes_cerrado ON public.informe_mensual;
DROP TRIGGER IF EXISTS tr_bien_codigo ON public.bien_inventario;
DROP INDEX IF EXISTS public.uq_propiedad_predio;
DROP INDEX IF EXISTS public.uq_propiedad_nombre;
DROP INDEX IF EXISTS public.uq_estado_propiedad_etiqueta;
DROP INDEX IF EXISTS public.uq_estado_bien_etiqueta;
DROP INDEX IF EXISTS public.uq_administrador_cedula;
DROP INDEX IF EXISTS public.ix_reserva_informe;
DROP INDEX IF EXISTS public.ix_propiedad_propietario;
DROP INDEX IF EXISTS public.ix_propiedad_administrador;
DROP INDEX IF EXISTS public.ix_novedad_propiedad_mes;
DROP INDEX IF EXISTS public.ix_movimiento_propiedad_fecha;
DROP INDEX IF EXISTS public.ix_movimiento_contrato_fecha;
DROP INDEX IF EXISTS public.ix_historial_propiedad;
DROP INDEX IF EXISTS public.ix_historial_movimiento_movimiento;
DROP INDEX IF EXISTS public.ix_contrato_vencimiento;
DROP INDEX IF EXISTS public.ix_contrato_propiedad;
DROP INDEX IF EXISTS public.ix_contrato_inquilino;
DROP INDEX IF EXISTS public.ix_contrato_administrador;
DROP INDEX IF EXISTS public.ix_bien_propiedad;
ALTER TABLE IF EXISTS ONLY public.usuario DROP CONSTRAINT IF EXISTS usuario_pkey;
ALTER TABLE IF EXISTS ONLY public.usuario DROP CONSTRAINT IF EXISTS usuario_email_key;
ALTER TABLE IF EXISTS ONLY public.bien_inventario DROP CONSTRAINT IF EXISTS uq_bien_codigo;
ALTER TABLE IF EXISTS ONLY public.administrador_propiedad DROP CONSTRAINT IF EXISTS uq_administrador_usuario;
ALTER TABLE IF EXISTS ONLY public.reserva_informe DROP CONSTRAINT IF EXISTS reserva_informe_pkey;
ALTER TABLE IF EXISTS ONLY public.propiedad DROP CONSTRAINT IF EXISTS propiedad_pkey;
ALTER TABLE IF EXISTS ONLY public.permisos_rol DROP CONSTRAINT IF EXISTS permisos_rol_pkey;
ALTER TABLE IF EXISTS ONLY public.novedad_mensual DROP CONSTRAINT IF EXISTS novedad_mensual_pkey;
ALTER TABLE IF EXISTS ONLY public.movimiento DROP CONSTRAINT IF EXISTS movimiento_pkey;
ALTER TABLE IF EXISTS ONLY public.inquilino DROP CONSTRAINT IF EXISTS inquilino_pkey;
ALTER TABLE IF EXISTS ONLY public.informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_propiedad_id_mes_key;
ALTER TABLE IF EXISTS ONLY public.informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_pkey;
ALTER TABLE IF EXISTS ONLY public.historial_movimiento DROP CONSTRAINT IF EXISTS historial_movimiento_pkey;
ALTER TABLE IF EXISTS ONLY public.historial_modalidad DROP CONSTRAINT IF EXISTS historial_modalidad_pkey;
ALTER TABLE IF EXISTS ONLY public.contrato DROP CONSTRAINT IF EXISTS contrato_pkey;
ALTER TABLE IF EXISTS ONLY public.cierre_mes DROP CONSTRAINT IF EXISTS cierre_mes_propiedad_id_mes_key;
ALTER TABLE IF EXISTS ONLY public.cierre_mes DROP CONSTRAINT IF EXISTS cierre_mes_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_tipo_renta DROP CONSTRAINT IF EXISTS catalogo_tipo_renta_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_tipo_novedad DROP CONSTRAINT IF EXISTS catalogo_tipo_novedad_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_tipo_contrato DROP CONSTRAINT IF EXISTS catalogo_tipo_contrato_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_estado_propiedad DROP CONSTRAINT IF EXISTS catalogo_estado_propiedad_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_estado_bien DROP CONSTRAINT IF EXISTS catalogo_estado_bien_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_clasificacion DROP CONSTRAINT IF EXISTS catalogo_clasificacion_pkey;
ALTER TABLE IF EXISTS ONLY public.catalogo_categoria_movimiento DROP CONSTRAINT IF EXISTS catalogo_categoria_movimiento_pkey;
ALTER TABLE IF EXISTS ONLY public.bien_inventario DROP CONSTRAINT IF EXISTS bien_inventario_pkey;
ALTER TABLE IF EXISTS ONLY public.administrador_propiedad DROP CONSTRAINT IF EXISTS administrador_propiedad_pkey;
DROP VIEW IF EXISTS public.vw_valor_inventario;
DROP VIEW IF EXISTS public.vw_resumen_mensual;
DROP VIEW IF EXISTS public.vw_liquidacion_administracion;
DROP TABLE IF EXISTS public.usuario;
DROP SEQUENCE IF EXISTS public.seq_usuario;
DROP TABLE IF EXISTS public.reserva_informe;
DROP SEQUENCE IF EXISTS public.seq_reserva_informe;
DROP TABLE IF EXISTS public.propiedad;
DROP SEQUENCE IF EXISTS public.seq_propiedad;
DROP TABLE IF EXISTS public.permisos_rol;
DROP TABLE IF EXISTS public.novedad_mensual;
DROP SEQUENCE IF EXISTS public.seq_novedad_mensual;
DROP TABLE IF EXISTS public.movimiento;
DROP SEQUENCE IF EXISTS public.seq_movimiento;
DROP TABLE IF EXISTS public.inquilino;
DROP SEQUENCE IF EXISTS public.seq_inquilino;
DROP TABLE IF EXISTS public.informe_mensual;
DROP SEQUENCE IF EXISTS public.seq_informe_mensual;
DROP TABLE IF EXISTS public.historial_movimiento;
DROP SEQUENCE IF EXISTS public.seq_historial_movimiento;
DROP TABLE IF EXISTS public.historial_modalidad;
DROP SEQUENCE IF EXISTS public.seq_historial_modalidad;
DROP TABLE IF EXISTS public.contrato;
DROP SEQUENCE IF EXISTS public.seq_contrato;
DROP TABLE IF EXISTS public.cierre_mes;
DROP SEQUENCE IF EXISTS public.seq_cierre_mes;
DROP TABLE IF EXISTS public.catalogo_tipo_renta;
DROP TABLE IF EXISTS public.catalogo_tipo_novedad;
DROP TABLE IF EXISTS public.catalogo_tipo_contrato;
DROP TABLE IF EXISTS public.catalogo_estado_propiedad;
DROP TABLE IF EXISTS public.catalogo_estado_bien;
DROP TABLE IF EXISTS public.catalogo_clasificacion;
DROP TABLE IF EXISTS public.catalogo_categoria_movimiento;
DROP TABLE IF EXISTS public.bien_inventario;
DROP SEQUENCE IF EXISTS public.seq_bien_inventario;
DROP TABLE IF EXISTS public.administrador_propiedad;
DROP SEQUENCE IF EXISTS public.seq_administrador_propiedad;
DROP FUNCTION IF EXISTS public.prefijo_bien(categoria text);
DROP FUNCTION IF EXISTS public.nuevo_id(prefijo text, n bigint);
DROP FUNCTION IF EXISTS public.fila_en_mes_cerrado(fila jsonb);
DROP FUNCTION IF EXISTS public.calcular_comision(base numeric, porcentaje numeric);
DROP FUNCTION IF EXISTS public.bloquear_mes_cerrado();
DROP FUNCTION IF EXISTS public.asignar_codigo_bien();
DROP TYPE IF EXISTS public.tipo_movimiento;
DROP TYPE IF EXISTS public.rol_usuario;
DROP DOMAIN IF EXISTS public.id_corto;
DROP TYPE IF EXISTS public.estado_contrato;
DROP TYPE IF EXISTS public.estado_cierre;
--
-- Name: estado_cierre; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_cierre AS ENUM (
    'abierto',
    'en_revision',
    'cerrado'
);


--
-- Name: estado_contrato; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_contrato AS ENUM (
    'vigente',
    'vencido',
    'terminado'
);


--
-- Name: id_corto; Type: DOMAIN; Schema: public; Owner: -
--

CREATE DOMAIN public.id_corto AS character varying(12);


--
-- Name: tipo_movimiento; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_movimiento AS ENUM (
    'ingreso',
    'egreso'
);


--
-- Name: asignar_codigo_bien(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.asignar_codigo_bien() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    prefijo TEXT := prefijo_bien(NEW.categoria);
    siguiente INTEGER;
BEGIN
    -- Un alta a la vez por propiedad, para que dos bienes no reciban el mismo número.
    PERFORM pg_advisory_xact_lock(hashtext(NEW.propiedad_id::text));
    SELECT COALESCE(MAX(SPLIT_PART(codigo, '-', 2)::int), 0) + 1 INTO siguiente
    FROM bien_inventario
    WHERE propiedad_id = NEW.propiedad_id AND SPLIT_PART(codigo, '-', 1) = prefijo;
    NEW.codigo := prefijo || '-' || LPAD(siguiente::text, GREATEST(3, LENGTH(siguiente::text)), '0');
    RETURN NEW;
END;
$$;


--
-- Name: bloquear_mes_cerrado(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bloquear_mes_cerrado() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') AND fila_en_mes_cerrado(to_jsonb(OLD)) THEN
        RAISE EXCEPTION 'El mes está cerrado: no se puede modificar % ', TG_TABLE_NAME;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND fila_en_mes_cerrado(to_jsonb(NEW)) THEN
        RAISE EXCEPTION 'El mes está cerrado: no se puede modificar % ', TG_TABLE_NAME;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: calcular_comision(numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calcular_comision(base numeric, porcentaje numeric) RETURNS numeric
    LANGUAGE sql IMMUTABLE
    AS $$ SELECT ROUND(base * porcentaje / 100, 2) $$;


--
-- Name: fila_en_mes_cerrado(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fila_en_mes_cerrado(fila jsonb) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM cierre_mes c
        WHERE c.estado = 'cerrado'
          AND c.propiedad_id = (fila->>'propiedad_id')
          AND c.mes = COALESCE(
                (fila->>'mes')::date,
                date_trunc('month', (fila->>'fecha')::date)::date)
    );
$$;


--
-- Name: nuevo_id(text, bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.nuevo_id(prefijo text, n bigint) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$ SELECT prefijo || '-' || LPAD(n::text, GREATEST(4, LENGTH(n::text)), '0') $$;


--
-- Name: prefijo_bien(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prefijo_bien(categoria text) RETURNS text
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT COALESCE(NULLIF(LEFT(REGEXP_REPLACE(
        UPPER(TRANSLATE(categoria, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z0-9]', '', 'g'), 3), ''), 'BIE')
$$;


--
-- Name: seq_administrador_propiedad; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_administrador_propiedad
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: administrador_propiedad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.administrador_propiedad (
    id public.id_corto DEFAULT public.nuevo_id('ADM'::text, nextval('public.seq_administrador_propiedad'::regclass)) NOT NULL,
    propietario_id public.id_corto NOT NULL,
    usuario_id public.id_corto,
    nombre character varying(120) NOT NULL,
    cedula character varying(20),
    telefono character varying(30),
    email character varying(160),
    registrado_por public.id_corto,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_administrador_usuario_es_propietario CHECK (((usuario_id IS NULL) OR ((usuario_id)::text = (propietario_id)::text)))
);


--
-- Name: seq_bien_inventario; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_bien_inventario
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: bien_inventario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bien_inventario (
    id public.id_corto DEFAULT public.nuevo_id('BIE'::text, nextval('public.seq_bien_inventario'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    codigo character varying(20) NOT NULL,
    descripcion character varying(255) NOT NULL,
    categoria character varying(80) NOT NULL,
    cantidad integer NOT NULL,
    precio_unitario numeric(12,2) NOT NULL,
    estado character varying(40) DEFAULT 'nuevo'::character varying NOT NULL,
    fecha date DEFAULT CURRENT_DATE NOT NULL,
    observaciones text,
    CONSTRAINT bien_inventario_cantidad_check CHECK ((cantidad > 0)),
    CONSTRAINT bien_inventario_precio_unitario_check CHECK ((precio_unitario >= (0)::numeric))
);


--
-- Name: catalogo_categoria_movimiento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_categoria_movimiento (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    tipo public.tipo_movimiento NOT NULL,
    es_alquiler boolean DEFAULT false NOT NULL,
    orden smallint DEFAULT 0 NOT NULL
);


--
-- Name: catalogo_clasificacion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_clasificacion (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL
);


--
-- Name: catalogo_estado_bien; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_estado_bien (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    sistema boolean DEFAULT false NOT NULL
);


--
-- Name: catalogo_estado_propiedad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_estado_propiedad (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    sistema boolean DEFAULT false NOT NULL
);


--
-- Name: catalogo_tipo_contrato; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_tipo_contrato (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL
);


--
-- Name: catalogo_tipo_novedad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_tipo_novedad (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL
);


--
-- Name: catalogo_tipo_renta; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_tipo_renta (
    codigo character varying(40) NOT NULL,
    etiqueta character varying(80) NOT NULL,
    orden smallint DEFAULT 0 NOT NULL
);


--
-- Name: seq_cierre_mes; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_cierre_mes
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cierre_mes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cierre_mes (
    id public.id_corto DEFAULT public.nuevo_id('CIE'::text, nextval('public.seq_cierre_mes'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    mes date NOT NULL,
    estado public.estado_cierre DEFAULT 'abierto'::public.estado_cierre NOT NULL,
    ejecutado_por public.id_corto,
    cerrado_en timestamp with time zone,
    resumen jsonb,
    CONSTRAINT cierre_mes_mes_check CHECK ((EXTRACT(day FROM mes) = (1)::numeric)),
    CONSTRAINT ck_cierre_completo CHECK (((estado <> 'cerrado'::public.estado_cierre) OR ((cerrado_en IS NOT NULL) AND (ejecutado_por IS NOT NULL))))
);


--
-- Name: seq_contrato; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_contrato
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: contrato; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.contrato (
    id public.id_corto DEFAULT public.nuevo_id('CON'::text, nextval('public.seq_contrato'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    inquilino_id public.id_corto,
    tipo character varying(40) NOT NULL,
    fecha_firma date NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_vencimiento date NOT NULL,
    garantia numeric(12,2) DEFAULT 0 NOT NULL,
    porcentaje_comision numeric(5,2),
    dias_aviso integer,
    estado public.estado_contrato DEFAULT 'vigente'::public.estado_contrato NOT NULL,
    ruta_pdf character varying(500) NOT NULL,
    subido_por public.id_corto,
    administrador_propiedad_id public.id_corto,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_fechas_contrato CHECK (((fecha_inicio >= fecha_firma) AND (fecha_vencimiento >= fecha_inicio))),
    CONSTRAINT ck_porcentaje_solo_administracion CHECK ((((tipo)::text = 'administracion'::text) = (porcentaje_comision IS NOT NULL))),
    CONSTRAINT ck_porcentaje_valido CHECK (((porcentaje_comision IS NULL) OR (porcentaje_comision = ANY (ARRAY[(0)::numeric, (20)::numeric, (25)::numeric, (30)::numeric])))),
    CONSTRAINT contrato_dias_aviso_check CHECK (((dias_aviso IS NULL) OR (dias_aviso >= 0))),
    CONSTRAINT contrato_garantia_check CHECK ((garantia >= (0)::numeric))
);


--
-- Name: seq_historial_modalidad; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_historial_modalidad
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: historial_modalidad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historial_modalidad (
    id public.id_corto DEFAULT public.nuevo_id('HMO'::text, nextval('public.seq_historial_modalidad'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    tipo_renta character varying(40) NOT NULL,
    desde date NOT NULL,
    hasta date,
    CONSTRAINT ck_rango_historial CHECK (((hasta IS NULL) OR (hasta >= desde)))
);


--
-- Name: seq_historial_movimiento; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_historial_movimiento
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: historial_movimiento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historial_movimiento (
    id public.id_corto DEFAULT public.nuevo_id('HMV'::text, nextval('public.seq_historial_movimiento'::regclass)) NOT NULL,
    movimiento_id public.id_corto NOT NULL,
    valor_anterior numeric(12,2) NOT NULL,
    valor_nuevo numeric(12,2) NOT NULL,
    modificado_por public.id_corto,
    modificado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: seq_informe_mensual; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_informe_mensual
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: informe_mensual; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.informe_mensual (
    id public.id_corto DEFAULT public.nuevo_id('INF'::text, nextval('public.seq_informe_mensual'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    mes date NOT NULL,
    ingreso_bruto numeric(12,2) NOT NULL,
    porcentaje_aplicado numeric(5,2) NOT NULL,
    comision numeric(12,2) GENERATED ALWAYS AS (public.calcular_comision(ingreso_bruto, porcentaje_aplicado)) STORED,
    origen character varying(10) DEFAULT 'pdf'::character varying NOT NULL,
    ruta_pdf character varying(500) NOT NULL,
    subido_por public.id_corto,
    contrato_id public.id_corto,
    dias_disponibles smallint,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_dias_disponibles CHECK (((dias_disponibles IS NULL) OR ((dias_disponibles >= 1) AND (dias_disponibles <= 31)))),
    CONSTRAINT ck_porcentaje_aplicado CHECK ((porcentaje_aplicado = ANY (ARRAY[(0)::numeric, (20)::numeric, (25)::numeric, (30)::numeric]))),
    CONSTRAINT informe_mensual_ingreso_bruto_check CHECK ((ingreso_bruto >= (0)::numeric)),
    CONSTRAINT informe_mensual_mes_check CHECK ((EXTRACT(day FROM mes) = (1)::numeric)),
    CONSTRAINT informe_mensual_origen_check CHECK (((origen)::text = ANY (ARRAY[('pdf'::character varying)::text, ('api'::character varying)::text])))
);


--
-- Name: seq_inquilino; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_inquilino
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inquilino; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inquilino (
    id public.id_corto DEFAULT public.nuevo_id('INQ'::text, nextval('public.seq_inquilino'::regclass)) NOT NULL,
    nombre character varying(120) NOT NULL,
    cedula character varying(20),
    telefono character varying(30),
    email character varying(160),
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: seq_movimiento; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_movimiento
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: movimiento; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.movimiento (
    id public.id_corto DEFAULT public.nuevo_id('MOV'::text, nextval('public.seq_movimiento'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    tipo public.tipo_movimiento NOT NULL,
    categoria character varying(40) NOT NULL,
    fecha date NOT NULL,
    valor numeric(12,2) NOT NULL,
    descripcion text,
    registrado_por public.id_corto,
    monto_recibido_administrador numeric(12,2) DEFAULT 0 NOT NULL,
    contrato_id public.id_corto,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_recibido_administrador CHECK (((monto_recibido_administrador >= (0)::numeric) AND (monto_recibido_administrador <= valor) AND ((monto_recibido_administrador = (0)::numeric) OR ((tipo = 'ingreso'::public.tipo_movimiento) AND (contrato_id IS NOT NULL))))),
    CONSTRAINT movimiento_valor_check CHECK ((valor > (0)::numeric))
);


--
-- Name: seq_novedad_mensual; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_novedad_mensual
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: novedad_mensual; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.novedad_mensual (
    id public.id_corto DEFAULT public.nuevo_id('NOV'::text, nextval('public.seq_novedad_mensual'::regclass)) NOT NULL,
    propiedad_id public.id_corto NOT NULL,
    bien_id public.id_corto,
    mes date NOT NULL,
    tipo character varying(40) NOT NULL,
    descripcion text NOT NULL,
    costo numeric(12,2) DEFAULT 0 NOT NULL,
    CONSTRAINT novedad_mensual_costo_check CHECK ((costo >= (0)::numeric)),
    CONSTRAINT novedad_mensual_mes_check CHECK ((EXTRACT(day FROM mes) = (1)::numeric))
);


--
-- Name: permisos_rol; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permisos_rol (
    rol character varying(40) NOT NULL,
    etiqueta character varying(40) NOT NULL,
    sistema boolean DEFAULT false NOT NULL,
    propiedades boolean DEFAULT false NOT NULL,
    contratos boolean DEFAULT false NOT NULL,
    inventario boolean DEFAULT false NOT NULL,
    movimientos boolean DEFAULT false NOT NULL,
    informes boolean DEFAULT false NOT NULL,
    reportes boolean DEFAULT false NOT NULL,
    cierre boolean DEFAULT false NOT NULL,
    usuarios boolean DEFAULT false NOT NULL,
    catalogos boolean DEFAULT false NOT NULL
);


--
-- Name: seq_propiedad; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_propiedad
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: propiedad; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.propiedad (
    id public.id_corto DEFAULT public.nuevo_id('PRO'::text, nextval('public.seq_propiedad'::regclass)) NOT NULL,
    propietario_id public.id_corto NOT NULL,
    administrador_id public.id_corto,
    predio character varying(30) NOT NULL,
    nombre character varying(120) NOT NULL,
    ubicacion character varying(255) NOT NULL,
    clasificacion character varying(40) NOT NULL,
    metros_cuadrados numeric(10,2) NOT NULL,
    infraestructura text,
    tipo_renta character varying(40),
    estado character varying(40) DEFAULT 'libre'::character varying NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ck_renta_si_rentada CHECK ((((estado)::text <> 'rentada'::text) OR (tipo_renta IS NOT NULL))),
    CONSTRAINT propiedad_metros_cuadrados_check CHECK ((metros_cuadrados > (0)::numeric)),
    CONSTRAINT propiedad_predio_check CHECK ((btrim((predio)::text) <> ''::text))
);


--
-- Name: seq_reserva_informe; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_reserva_informe
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: reserva_informe; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reserva_informe (
    id public.id_corto DEFAULT public.nuevo_id('RES'::text, nextval('public.seq_reserva_informe'::regclass)) NOT NULL,
    informe_id public.id_corto NOT NULL,
    codigo character varying(40) NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_fin date NOT NULL,
    noches smallint NOT NULL,
    ingreso_bruto numeric(12,2) NOT NULL,
    ajustes numeric(12,2) DEFAULT 0 NOT NULL,
    tarifa_servicio numeric(12,2) DEFAULT 0 NOT NULL,
    retencion_impuestos numeric(12,2) DEFAULT 0 NOT NULL,
    tarifa_limpieza numeric(12,2) DEFAULT 0 NOT NULL,
    cobro_recibido numeric(12,2) GENERATED ALWAYS AS ((((ingreso_bruto + ajustes) - tarifa_servicio) - retencion_impuestos)) STORED,
    reserva_neto numeric(12,2) GENERATED ALWAYS AS (((((ingreso_bruto + ajustes) - tarifa_servicio) - retencion_impuestos) - tarifa_limpieza)) STORED,
    CONSTRAINT ck_reserva_fechas CHECK ((fecha_fin >= fecha_inicio)),
    CONSTRAINT reserva_informe_ingreso_bruto_check CHECK ((ingreso_bruto >= (0)::numeric)),
    CONSTRAINT reserva_informe_noches_check CHECK ((noches >= 0)),
    CONSTRAINT reserva_informe_retencion_impuestos_check CHECK ((retencion_impuestos >= (0)::numeric)),
    CONSTRAINT reserva_informe_tarifa_limpieza_check CHECK ((tarifa_limpieza >= (0)::numeric)),
    CONSTRAINT reserva_informe_tarifa_servicio_check CHECK ((tarifa_servicio >= (0)::numeric))
);


--
-- Name: seq_usuario; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.seq_usuario
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario (
    id public.id_corto DEFAULT public.nuevo_id('USU'::text, nextval('public.seq_usuario'::regclass)) NOT NULL,
    nombre character varying(120) NOT NULL,
    email character varying(160) NOT NULL,
    password_hash character varying(255) NOT NULL,
    rol character varying(40) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: vw_liquidacion_administracion; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vw_liquidacion_administracion AS
 WITH cobros AS (
         SELECT m.propiedad_id,
            (date_trunc('month'::text, (m.fecha)::timestamp with time zone))::date AS mes,
            m.contrato_id,
            sum(m.valor) AS ingresos_alquiler,
            sum(m.monto_recibido_administrador) AS recibido_administrador,
            count(*) FILTER (WHERE (m.monto_recibido_administrador > (0)::numeric)) AS depositos
           FROM (public.movimiento m
             JOIN public.catalogo_categoria_movimiento cat ON ((((cat.codigo)::text = (m.categoria)::text) AND cat.es_alquiler)))
          WHERE ((m.tipo = 'ingreso'::public.tipo_movimiento) AND (m.contrato_id IS NOT NULL))
          GROUP BY m.propiedad_id, (date_trunc('month'::text, (m.fecha)::timestamp with time zone)), m.contrato_id
        ), informes AS (
         SELECT i.id,
            i.propiedad_id,
            i.mes,
            i.ingreso_bruto,
            i.porcentaje_aplicado,
            i.comision,
            i.origen,
            i.ruta_pdf,
            i.subido_por,
            i.contrato_id,
            i.dias_disponibles,
            i.creado_en,
            COALESCE(i.contrato_id, ( SELECT c.id
                   FROM public.contrato c
                  WHERE (((c.propiedad_id)::text = (i.propiedad_id)::text) AND ((c.tipo)::text = 'administracion'::text) AND (c.fecha_inicio < (i.mes + '1 mon'::interval)) AND (c.fecha_vencimiento >= i.mes))
                  ORDER BY c.fecha_inicio DESC
                 LIMIT 1)) AS contrato_resuelto
           FROM public.informe_mensual i
        ), claves AS (
         SELECT cobros.propiedad_id,
            cobros.mes,
            cobros.contrato_id
           FROM cobros
        UNION
         SELECT informes.propiedad_id,
            informes.mes,
            informes.contrato_resuelto
           FROM informes
        ), calculo AS (
         SELECT k.propiedad_id,
            k.mes,
            k.contrato_id,
            i.id AS informe_id,
                CASE
                    WHEN (i.id IS NOT NULL) THEN 'informe'::text
                    ELSE 'cobros'::text
                END AS origen_comision,
            COALESCE(i.porcentaje_aplicado, c.porcentaje_comision, (0)::numeric) AS porcentaje,
            COALESCE(i.ingreso_bruto, co.ingresos_alquiler, (0)::numeric) AS base_comision,
            COALESCE(i.comision, public.calcular_comision(COALESCE(co.ingresos_alquiler, (0)::numeric), COALESCE(c.porcentaje_comision, (0)::numeric))) AS comision,
            COALESCE(co.ingresos_alquiler, (0)::numeric) AS ingresos_alquiler,
            COALESCE(co.recibido_administrador, (0)::numeric) AS recibido_administrador,
            COALESCE(co.depositos, (0)::bigint) AS depositos
           FROM (((claves k
             LEFT JOIN public.contrato c ON (((c.id)::text = (k.contrato_id)::text)))
             LEFT JOIN informes i ON ((((i.propiedad_id)::text = (k.propiedad_id)::text) AND (i.mes = k.mes) AND (NOT ((i.contrato_resuelto)::text IS DISTINCT FROM (k.contrato_id)::text)))))
             LEFT JOIN cobros co ON ((((co.propiedad_id)::text = (k.propiedad_id)::text) AND (co.mes = k.mes) AND (NOT ((co.contrato_id)::text IS DISTINCT FROM (k.contrato_id)::text)))))
        )
 SELECT propiedad_id,
    mes,
    contrato_id,
    informe_id,
    origen_comision,
    porcentaje,
    base_comision,
    comision,
    ingresos_alquiler,
    recibido_administrador,
    depositos,
    (comision - recibido_administrador) AS saldo
   FROM calculo;


--
-- Name: vw_resumen_mensual; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vw_resumen_mensual AS
 WITH mov AS (
         SELECT movimiento.propiedad_id,
            (date_trunc('month'::text, (movimiento.fecha)::timestamp with time zone))::date AS mes,
            sum(movimiento.valor) FILTER (WHERE (movimiento.tipo = 'ingreso'::public.tipo_movimiento)) AS ingresos,
            sum(movimiento.valor) FILTER (WHERE (movimiento.tipo = 'egreso'::public.tipo_movimiento)) AS egresos
           FROM public.movimiento
          GROUP BY movimiento.propiedad_id, (date_trunc('month'::text, (movimiento.fecha)::timestamp with time zone))
        ), com AS (
         SELECT vw_liquidacion_administracion.propiedad_id,
            vw_liquidacion_administracion.mes,
            sum(vw_liquidacion_administracion.comision) AS comision
           FROM public.vw_liquidacion_administracion
          GROUP BY vw_liquidacion_administracion.propiedad_id, vw_liquidacion_administracion.mes
        )
 SELECT COALESCE(m.propiedad_id, c.propiedad_id) AS propiedad_id,
    COALESCE(m.mes, c.mes) AS mes,
    COALESCE(m.ingresos, (0)::numeric) AS ingresos,
    COALESCE(m.egresos, (0)::numeric) AS egresos,
    COALESCE(c.comision, (0)::numeric) AS comision,
    ((COALESCE(m.ingresos, (0)::numeric) - COALESCE(m.egresos, (0)::numeric)) - COALESCE(c.comision, (0)::numeric)) AS utilidad_neta
   FROM (mov m
     FULL JOIN com c ON ((((c.propiedad_id)::text = (m.propiedad_id)::text) AND (c.mes = m.mes))));


--
-- Name: vw_valor_inventario; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.vw_valor_inventario AS
 SELECT propiedad_id,
    sum(((cantidad)::numeric * precio_unitario)) AS valor_total
   FROM public.bien_inventario
  WHERE ((estado)::text <> 'dado_de_baja'::text)
  GROUP BY propiedad_id;


--
-- Data for Name: administrador_propiedad; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.administrador_propiedad (id, propietario_id, usuario_id, nombre, cedula, telefono, email, registrado_por, creado_en) FROM stdin;
ADM-0001	USU-0002	USU-0002	Eleana	\N	\N	eleana.demo@casacontrol.test	USU-0002	2026-12-10 13:52:35.682766+00
ADM-0004	USU-0002	\N	Administrador Demo	0102030405	0990000000	administrador.demo@casacontrol.test	USU-0002	2026-12-10 13:57:26.538875+00
\.


--
-- Data for Name: bien_inventario; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.bien_inventario (id, propiedad_id, codigo, descripcion, categoria, cantidad, precio_unitario, estado, fecha, observaciones) FROM stdin;
BIE-0001	PRO-0002	SAL-001	Telwvisor viejo	salchipapafrgr	1	585.00	regular	2026-12-15	Ambiente: Sala
BIE-0002	PRO-0002	IGU-001	IGUna	iguana	1	15.00	dado_de_baja	2026-12-15	qs
\.


--
-- Data for Name: catalogo_categoria_movimiento; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_categoria_movimiento (codigo, etiqueta, tipo, es_alquiler, orden) FROM stdin;
luz	Luz	egreso	f	3
agua	Agua	egreso	f	4
alicuota	Alícuota	egreso	f	5
internet	Internet	egreso	f	6
mantenimiento	Mantenimiento	egreso	f	7
reposicion	Reposición de bienes	egreso	f	8
reserva	Reserva (temporal)	ingreso	t	2
canon	Valor bruto de ganancias	ingreso	t	1
\.


--
-- Data for Name: catalogo_clasificacion; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_clasificacion (codigo, etiqueta, orden) FROM stdin;
departamento	Departamento	1
casa	Casa	2
local_comercial	Local comercial	3
\.


--
-- Data for Name: catalogo_estado_bien; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_estado_bien (codigo, etiqueta, orden, activo, sistema) FROM stdin;
nuevo	Nuevo	1	t	t
bueno	Bueno	2	t	f
regular	Regular	3	t	f
danado	Dañado	4	t	f
dado_de_baja	Dado de baja	5	t	t
\.


--
-- Data for Name: catalogo_estado_propiedad; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_estado_propiedad (codigo, etiqueta, orden, activo, sistema) FROM stdin;
libre	Libre	1	t	t
rentada	Rentada	2	t	t
mantenimiento	Mantenimiento	3	t	f
\.


--
-- Data for Name: catalogo_tipo_contrato; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_tipo_contrato (codigo, etiqueta, orden) FROM stdin;
arrendamiento	Arrendamiento	1
administracion	Administración	2
anticresis	Anticresis	3
\.


--
-- Data for Name: catalogo_tipo_novedad; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_tipo_novedad (codigo, etiqueta, orden) FROM stdin;
dano	Daño	1
reposicion	Reposición	2
\.


--
-- Data for Name: catalogo_tipo_renta; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.catalogo_tipo_renta (codigo, etiqueta, orden) FROM stdin;
tradicional	Tradicional	1
temporal	Temporal	2
anticresis	Anticresis	3
\.


--
-- Data for Name: cierre_mes; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.cierre_mes (id, propiedad_id, mes, estado, ejecutado_por, cerrado_en, resumen) FROM stdin;
CIE-0001	PRO-0001	2026-12-01	cerrado	USU-0002	2026-12-10 13:59:30.648263+00	{"egresos": 0, "comision": 0, "ingresos": 0, "utilidad_neta": 0, "saldo_liquidacion": "0", "recibido_administrador": "0"}
\.


--
-- Data for Name: contrato; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.contrato (id, propiedad_id, inquilino_id, tipo, fecha_firma, fecha_inicio, fecha_vencimiento, garantia, porcentaje_comision, dias_aviso, estado, ruta_pdf, subido_por, administrador_propiedad_id, creado_en) FROM stdin;
CON-0001	PRO-0001	\N	administracion	2025-01-01	2025-01-01	2025-12-31	0.00	25.00	15	vigente	contrato-demo.pdf	USU-0002	ADM-0004	2026-12-10 13:57:50.017949+00
CON-0002	PRO-0001	\N	administracion	2026-01-01	2026-01-01	2026-12-31	0.00	25.00	15	vigente	contrato-demo.pdf	USU-0002	ADM-0004	2026-12-10 13:59:14.39125+00
CON-0003	PRO-0001	\N	administracion	2026-01-02	2026-01-02	2026-12-31	0.00	25.00	15	vigente	contrato-demo.pdf	USU-0002	ADM-0004	2026-12-10 14:01:23.849638+00
\.


--
-- Data for Name: historial_modalidad; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.historial_modalidad (id, propiedad_id, tipo_renta, desde, hasta) FROM stdin;
HMO-0001	PRO-0001	temporal	2025-12-10	2026-12-09
HMO-0002	PRO-0001	temporal	2026-12-10	\N
HMO-0003	PRO-0002	temporal	2026-12-15	\N
\.


--
-- Data for Name: historial_movimiento; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.historial_movimiento (id, movimiento_id, valor_anterior, valor_nuevo, modificado_por, modificado_en) FROM stdin;
\.


--
-- Data for Name: informe_mensual; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.informe_mensual (id, propiedad_id, mes, ingreso_bruto, porcentaje_aplicado, origen, ruta_pdf, subido_por, contrato_id, dias_disponibles, creado_en) FROM stdin;
\.


--
-- Data for Name: inquilino; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.inquilino (id, nombre, cedula, telefono, email, creado_en) FROM stdin;
\.


--
-- Data for Name: movimiento; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.movimiento (id, propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por, monto_recibido_administrador, contrato_id, creado_en) FROM stdin;
MOV-0001	PRO-0002	egreso	luz	2026-12-15	20.00	energia electrica	USU-0002	0.00	\N	2026-12-15 12:49:43.727349+00
MOV-0002	PRO-0002	egreso	alicuota	2026-12-15	97.65		USU-0002	0.00	\N	2026-12-15 12:50:10.209727+00
MOV-0003	PRO-0002	egreso	internet	2026-12-15	40.00	40	USU-0002	0.00	\N	2026-12-15 12:50:35.878361+00
\.


--
-- Data for Name: novedad_mensual; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.novedad_mensual (id, propiedad_id, bien_id, mes, tipo, descripcion, costo) FROM stdin;
\.


--
-- Data for Name: permisos_rol; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.permisos_rol (rol, etiqueta, sistema, propiedades, contratos, inventario, movimientos, informes, reportes, cierre, usuarios, catalogos) FROM stdin;
administrador	Administrador	t	t	t	t	t	t	t	t	t	t
propietario	Propietario	t	t	t	t	t	t	t	t	f	f
asistente	Asistente	t	f	f	f	t	f	t	t	f	f
\.


--
-- Data for Name: propiedad; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.propiedad (id, propietario_id, administrador_id, predio, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura, tipo_renta, estado, activa, creado_en) FROM stdin;
PRO-0001	USU-0002	\N	3752411	Dep. 402	Telegrafo	departamento	30.00	amoblado	temporal	rentada	t	2026-12-10 13:47:04.198605+00
PRO-0002	USU-0002	\N	334576	De. 402	Guayas	departamento	70.00		temporal	rentada	t	2026-12-15 12:42:05.337567+00
\.


--
-- Data for Name: reserva_informe; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.reserva_informe (id, informe_id, codigo, fecha_inicio, fecha_fin, noches, ingreso_bruto, ajustes, tarifa_servicio, retencion_impuestos, tarifa_limpieza) FROM stdin;
\.


--
-- Data for Name: usuario; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.usuario (id, nombre, email, password_hash, rol, activo, creado_en) FROM stdin;
USU-0001	Administrador	admin@casacontrol.test	$2b$10$MzxLycjJ5wbeVPThZT0skuBSPSV.O4Icod2BxqarOZpX0m6yAV6Jy	administrador	t	2026-12-10 13:24:18.454251+00
USU-0002	Eleana	eleana.demo@casacontrol.test	$2b$10$U5xTN3k7CaBCq5hy05Uz7.dqW5lJjOQPgKXqBRMeWB.tkwTbFLC.e	propietario	t	2026-12-10 13:45:24.750327+00
\.


--
-- Name: seq_administrador_propiedad; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_administrador_propiedad', 6, true);


--
-- Name: seq_bien_inventario; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_bien_inventario', 34, true);


--
-- Name: seq_cierre_mes; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_cierre_mes', 1, true);


--
-- Name: seq_contrato; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_contrato', 3, true);


--
-- Name: seq_historial_modalidad; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_historial_modalidad', 3, true);


--
-- Name: seq_historial_movimiento; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_historial_movimiento', 1, false);


--
-- Name: seq_informe_mensual; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_informe_mensual', 1, false);


--
-- Name: seq_inquilino; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_inquilino', 1, false);


--
-- Name: seq_movimiento; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_movimiento', 3, true);


--
-- Name: seq_novedad_mensual; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_novedad_mensual', 1, false);


--
-- Name: seq_propiedad; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_propiedad', 2, true);


--
-- Name: seq_reserva_informe; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_reserva_informe', 1, false);


--
-- Name: seq_usuario; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.seq_usuario', 2, true);


--
-- Name: administrador_propiedad administrador_propiedad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador_propiedad
    ADD CONSTRAINT administrador_propiedad_pkey PRIMARY KEY (id);


--
-- Name: bien_inventario bien_inventario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bien_inventario
    ADD CONSTRAINT bien_inventario_pkey PRIMARY KEY (id);


--
-- Name: catalogo_categoria_movimiento catalogo_categoria_movimiento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_categoria_movimiento
    ADD CONSTRAINT catalogo_categoria_movimiento_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_clasificacion catalogo_clasificacion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_clasificacion
    ADD CONSTRAINT catalogo_clasificacion_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_estado_bien catalogo_estado_bien_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_estado_bien
    ADD CONSTRAINT catalogo_estado_bien_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_estado_propiedad catalogo_estado_propiedad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_estado_propiedad
    ADD CONSTRAINT catalogo_estado_propiedad_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_tipo_contrato catalogo_tipo_contrato_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_tipo_contrato
    ADD CONSTRAINT catalogo_tipo_contrato_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_tipo_novedad catalogo_tipo_novedad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_tipo_novedad
    ADD CONSTRAINT catalogo_tipo_novedad_pkey PRIMARY KEY (codigo);


--
-- Name: catalogo_tipo_renta catalogo_tipo_renta_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_tipo_renta
    ADD CONSTRAINT catalogo_tipo_renta_pkey PRIMARY KEY (codigo);


--
-- Name: cierre_mes cierre_mes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_mes
    ADD CONSTRAINT cierre_mes_pkey PRIMARY KEY (id);


--
-- Name: cierre_mes cierre_mes_propiedad_id_mes_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_mes
    ADD CONSTRAINT cierre_mes_propiedad_id_mes_key UNIQUE (propiedad_id, mes);


--
-- Name: contrato contrato_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_pkey PRIMARY KEY (id);


--
-- Name: historial_modalidad historial_modalidad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_modalidad
    ADD CONSTRAINT historial_modalidad_pkey PRIMARY KEY (id);


--
-- Name: historial_movimiento historial_movimiento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_movimiento
    ADD CONSTRAINT historial_movimiento_pkey PRIMARY KEY (id);


--
-- Name: informe_mensual informe_mensual_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.informe_mensual
    ADD CONSTRAINT informe_mensual_pkey PRIMARY KEY (id);


--
-- Name: informe_mensual informe_mensual_propiedad_id_mes_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.informe_mensual
    ADD CONSTRAINT informe_mensual_propiedad_id_mes_key UNIQUE (propiedad_id, mes);


--
-- Name: inquilino inquilino_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inquilino
    ADD CONSTRAINT inquilino_pkey PRIMARY KEY (id);


--
-- Name: movimiento movimiento_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimiento
    ADD CONSTRAINT movimiento_pkey PRIMARY KEY (id);


--
-- Name: novedad_mensual novedad_mensual_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.novedad_mensual
    ADD CONSTRAINT novedad_mensual_pkey PRIMARY KEY (id);


--
-- Name: permisos_rol permisos_rol_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permisos_rol
    ADD CONSTRAINT permisos_rol_pkey PRIMARY KEY (rol);


--
-- Name: propiedad propiedad_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_pkey PRIMARY KEY (id);


--
-- Name: reserva_informe reserva_informe_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reserva_informe
    ADD CONSTRAINT reserva_informe_pkey PRIMARY KEY (id);


--
-- Name: administrador_propiedad uq_administrador_usuario; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador_propiedad
    ADD CONSTRAINT uq_administrador_usuario UNIQUE (propietario_id, usuario_id);


--
-- Name: bien_inventario uq_bien_codigo; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bien_inventario
    ADD CONSTRAINT uq_bien_codigo UNIQUE (propiedad_id, codigo);


--
-- Name: usuario usuario_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_email_key UNIQUE (email);


--
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id);


--
-- Name: ix_bien_propiedad; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_bien_propiedad ON public.bien_inventario USING btree (propiedad_id);


--
-- Name: ix_contrato_administrador; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contrato_administrador ON public.contrato USING btree (administrador_propiedad_id);


--
-- Name: ix_contrato_inquilino; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contrato_inquilino ON public.contrato USING btree (inquilino_id);


--
-- Name: ix_contrato_propiedad; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contrato_propiedad ON public.contrato USING btree (propiedad_id);


--
-- Name: ix_contrato_vencimiento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_contrato_vencimiento ON public.contrato USING btree (fecha_vencimiento) WHERE (estado = 'vigente'::public.estado_contrato);


--
-- Name: ix_historial_movimiento_movimiento; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_historial_movimiento_movimiento ON public.historial_movimiento USING btree (movimiento_id);


--
-- Name: ix_historial_propiedad; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_historial_propiedad ON public.historial_modalidad USING btree (propiedad_id);


--
-- Name: ix_movimiento_contrato_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_movimiento_contrato_fecha ON public.movimiento USING btree (contrato_id, fecha);


--
-- Name: ix_movimiento_propiedad_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_movimiento_propiedad_fecha ON public.movimiento USING btree (propiedad_id, fecha);


--
-- Name: ix_novedad_propiedad_mes; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_novedad_propiedad_mes ON public.novedad_mensual USING btree (propiedad_id, mes);


--
-- Name: ix_propiedad_administrador; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_propiedad_administrador ON public.propiedad USING btree (administrador_id);


--
-- Name: ix_propiedad_propietario; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_propiedad_propietario ON public.propiedad USING btree (propietario_id);


--
-- Name: ix_reserva_informe; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_reserva_informe ON public.reserva_informe USING btree (informe_id);


--
-- Name: uq_administrador_cedula; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_administrador_cedula ON public.administrador_propiedad USING btree (propietario_id, cedula) WHERE (cedula IS NOT NULL);


--
-- Name: uq_rol_etiqueta; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_rol_etiqueta ON public.permisos_rol USING btree (lower(btrim((etiqueta)::text)));


--
-- Name: uq_estado_bien_etiqueta; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_estado_bien_etiqueta ON public.catalogo_estado_bien USING btree (lower(btrim((etiqueta)::text)));


--
-- Name: uq_estado_propiedad_etiqueta; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_estado_propiedad_etiqueta ON public.catalogo_estado_propiedad USING btree (lower(btrim((etiqueta)::text)));


--
-- Name: uq_propiedad_nombre; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_propiedad_nombre ON public.propiedad USING btree (lower(btrim((nombre)::text)));


--
-- Name: uq_propiedad_predio; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_propiedad_predio ON public.propiedad USING btree (upper(btrim((predio)::text)));


--
-- Name: bien_inventario tr_bien_codigo; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_bien_codigo BEFORE INSERT ON public.bien_inventario FOR EACH ROW EXECUTE FUNCTION public.asignar_codigo_bien();


--
-- Name: informe_mensual tr_informe_mes_cerrado; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_informe_mes_cerrado BEFORE INSERT OR DELETE OR UPDATE ON public.informe_mensual FOR EACH ROW EXECUTE FUNCTION public.bloquear_mes_cerrado();


--
-- Name: movimiento tr_movimiento_mes_cerrado; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_movimiento_mes_cerrado BEFORE INSERT OR DELETE OR UPDATE ON public.movimiento FOR EACH ROW EXECUTE FUNCTION public.bloquear_mes_cerrado();


--
-- Name: novedad_mensual tr_novedad_mes_cerrado; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER tr_novedad_mes_cerrado BEFORE INSERT OR DELETE OR UPDATE ON public.novedad_mensual FOR EACH ROW EXECUTE FUNCTION public.bloquear_mes_cerrado();


--
-- Name: administrador_propiedad administrador_propiedad_propietario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador_propiedad
    ADD CONSTRAINT administrador_propiedad_propietario_id_fkey FOREIGN KEY (propietario_id) REFERENCES public.usuario(id) ON DELETE RESTRICT;


--
-- Name: administrador_propiedad administrador_propiedad_registrado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador_propiedad
    ADD CONSTRAINT administrador_propiedad_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: administrador_propiedad administrador_propiedad_usuario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.administrador_propiedad
    ADD CONSTRAINT administrador_propiedad_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuario(id) ON DELETE RESTRICT;


--
-- Name: bien_inventario bien_inventario_estado_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bien_inventario
    ADD CONSTRAINT bien_inventario_estado_fkey FOREIGN KEY (estado) REFERENCES public.catalogo_estado_bien(codigo);


--
-- Name: bien_inventario bien_inventario_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bien_inventario
    ADD CONSTRAINT bien_inventario_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: cierre_mes cierre_mes_ejecutado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_mes
    ADD CONSTRAINT cierre_mes_ejecutado_por_fkey FOREIGN KEY (ejecutado_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: cierre_mes cierre_mes_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_mes
    ADD CONSTRAINT cierre_mes_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: contrato contrato_administrador_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_administrador_propiedad_id_fkey FOREIGN KEY (administrador_propiedad_id) REFERENCES public.administrador_propiedad(id) ON DELETE RESTRICT;


--
-- Name: contrato contrato_inquilino_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_inquilino_id_fkey FOREIGN KEY (inquilino_id) REFERENCES public.inquilino(id) ON DELETE RESTRICT;


--
-- Name: contrato contrato_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: contrato contrato_subido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: contrato contrato_tipo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.contrato
    ADD CONSTRAINT contrato_tipo_fkey FOREIGN KEY (tipo) REFERENCES public.catalogo_tipo_contrato(codigo);


--
-- Name: historial_modalidad historial_modalidad_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_modalidad
    ADD CONSTRAINT historial_modalidad_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: historial_modalidad historial_modalidad_tipo_renta_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_modalidad
    ADD CONSTRAINT historial_modalidad_tipo_renta_fkey FOREIGN KEY (tipo_renta) REFERENCES public.catalogo_tipo_renta(codigo);


--
-- Name: historial_movimiento historial_movimiento_modificado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_movimiento
    ADD CONSTRAINT historial_movimiento_modificado_por_fkey FOREIGN KEY (modificado_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: historial_movimiento historial_movimiento_movimiento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_movimiento
    ADD CONSTRAINT historial_movimiento_movimiento_id_fkey FOREIGN KEY (movimiento_id) REFERENCES public.movimiento(id) ON DELETE CASCADE;


--
-- Name: informe_mensual informe_mensual_contrato_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.informe_mensual
    ADD CONSTRAINT informe_mensual_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES public.contrato(id) ON DELETE RESTRICT;


--
-- Name: informe_mensual informe_mensual_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.informe_mensual
    ADD CONSTRAINT informe_mensual_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: informe_mensual informe_mensual_subido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.informe_mensual
    ADD CONSTRAINT informe_mensual_subido_por_fkey FOREIGN KEY (subido_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: movimiento movimiento_categoria_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimiento
    ADD CONSTRAINT movimiento_categoria_fkey FOREIGN KEY (categoria) REFERENCES public.catalogo_categoria_movimiento(codigo);


--
-- Name: movimiento movimiento_contrato_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimiento
    ADD CONSTRAINT movimiento_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES public.contrato(id) ON DELETE RESTRICT;


--
-- Name: movimiento movimiento_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimiento
    ADD CONSTRAINT movimiento_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: movimiento movimiento_registrado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.movimiento
    ADD CONSTRAINT movimiento_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuario(id) ON DELETE SET NULL;


--
-- Name: novedad_mensual novedad_mensual_bien_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.novedad_mensual
    ADD CONSTRAINT novedad_mensual_bien_id_fkey FOREIGN KEY (bien_id) REFERENCES public.bien_inventario(id) ON DELETE SET NULL;


--
-- Name: novedad_mensual novedad_mensual_propiedad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.novedad_mensual
    ADD CONSTRAINT novedad_mensual_propiedad_id_fkey FOREIGN KEY (propiedad_id) REFERENCES public.propiedad(id) ON DELETE RESTRICT;


--
-- Name: novedad_mensual novedad_mensual_tipo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.novedad_mensual
    ADD CONSTRAINT novedad_mensual_tipo_fkey FOREIGN KEY (tipo) REFERENCES public.catalogo_tipo_novedad(codigo);


--
-- Name: propiedad propiedad_administrador_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_administrador_id_fkey FOREIGN KEY (administrador_id) REFERENCES public.usuario(id) ON DELETE RESTRICT;


--
-- Name: propiedad propiedad_clasificacion_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_clasificacion_fkey FOREIGN KEY (clasificacion) REFERENCES public.catalogo_clasificacion(codigo);


--
-- Name: propiedad propiedad_estado_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_estado_fkey FOREIGN KEY (estado) REFERENCES public.catalogo_estado_propiedad(codigo);


--
-- Name: propiedad propiedad_propietario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_propietario_id_fkey FOREIGN KEY (propietario_id) REFERENCES public.usuario(id) ON DELETE RESTRICT;


--
-- Name: propiedad propiedad_tipo_renta_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.propiedad
    ADD CONSTRAINT propiedad_tipo_renta_fkey FOREIGN KEY (tipo_renta) REFERENCES public.catalogo_tipo_renta(codigo);


--
-- Name: reserva_informe reserva_informe_informe_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reserva_informe
    ADD CONSTRAINT reserva_informe_informe_id_fkey FOREIGN KEY (informe_id) REFERENCES public.informe_mensual(id) ON DELETE CASCADE;


--
-- Name: usuario usuario_rol_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_rol_fkey FOREIGN KEY (rol) REFERENCES public.permisos_rol(rol);


--
-- PostgreSQL database dump complete
--


