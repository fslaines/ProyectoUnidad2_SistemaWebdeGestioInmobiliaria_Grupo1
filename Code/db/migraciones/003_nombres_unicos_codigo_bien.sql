-- CasaControl · Migración 003: nombre de propiedad único por propietario y código legible de inventario
--
-- Requiere la 001 y la 002. Se aplica una sola vez a una BD que ya existe:
--
--   docker compose exec -T db psql -v ON_ERROR_STOP=1 -U <usuario> -d <bd> < db/migraciones/003_nombres_unicos_codigo_bien.sql
--
-- Si ya hay nombres repetidos, la migración se detiene sin cambiar nada: renómbralos y vuelve a ejecutarla.
-- Para encontrarlos:
--   SELECT propietario_id, LOWER(BTRIM(nombre)), COUNT(*) FROM propiedad GROUP BY 1, 2 HAVING COUNT(*) > 1;

BEGIN;

-- Un propietario no puede tener dos propiedades con el mismo nombre (sin distinguir mayúsculas ni espacios).
CREATE UNIQUE INDEX uq_propiedad_nombre ON propiedad (propietario_id, LOWER(BTRIM(nombre)));

ALTER TABLE bien_inventario ADD COLUMN codigo VARCHAR(20);

-- Código legible de cada bien, generado a partir de sus datos: 3 letras de la categoría + correlativo
-- dentro de la propiedad (p. ej. ELE-001, MUE-002). La clave primaria sigue siendo el UUID.
CREATE FUNCTION prefijo_bien(categoria TEXT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(NULLIF(LEFT(REGEXP_REPLACE(
        UPPER(TRANSLATE(categoria, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z0-9]', '', 'g'), 3), ''), 'BIE')
$$;

CREATE FUNCTION asignar_codigo_bien() RETURNS trigger AS $$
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
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_bien_codigo
    BEFORE INSERT ON bien_inventario
    FOR EACH ROW EXECUTE FUNCTION asignar_codigo_bien();

-- Numera los bienes que ya existían, del más antiguo al más nuevo.
WITH numerados AS (
    SELECT id, prefijo_bien(categoria) AS prefijo,
           ROW_NUMBER() OVER (PARTITION BY propiedad_id, prefijo_bien(categoria) ORDER BY fecha, id) AS n
    FROM bien_inventario
)
UPDATE bien_inventario b
SET codigo = numerados.prefijo || '-' || LPAD(numerados.n::text, GREATEST(3, LENGTH(numerados.n::text)), '0')
FROM numerados
WHERE numerados.id = b.id;

ALTER TABLE bien_inventario ALTER COLUMN codigo SET NOT NULL;
ALTER TABLE bien_inventario ADD CONSTRAINT uq_bien_codigo UNIQUE (propiedad_id, codigo);

COMMIT;
