-- CasaControl · Migración 004: la categoría de ingreso «Canon de arriendo» pasa a llamarse «Valor bruto de ganancias»
--
-- Solo cambia el nombre visible. El código interno sigue siendo 'canon': los movimientos ya registrados,
-- la comisión y la liquidación con el administrador no se alteran. Se puede ejecutar más de una vez.
--
--   docker compose exec -T db psql -v ON_ERROR_STOP=1 -U <usuario> -d <bd> < db/migraciones/004_valor_bruto_ganancias.sql

UPDATE catalogo_categoria_movimiento SET etiqueta = 'Valor bruto de ganancias' WHERE codigo = 'canon';
