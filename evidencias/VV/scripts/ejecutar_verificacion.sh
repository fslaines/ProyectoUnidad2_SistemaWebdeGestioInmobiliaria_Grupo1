#!/usr/bin/env bash
# Grupo 1 · CasaControl · Ejecución reproducible de las pruebas dinámicas del RV.
# Entorno LOCAL de pruebas: PostgreSQL local + API con tsx. No toca la VM ni producción.
# Requisitos: node 22, npm, psql, un PostgreSQL local con el rol "inmobiliaria".
# Uso: bash ejecutar_verificacion.sh <ruta a Code/> <carpeta de salida>
set -u
CODE=${1:?ruta a Code/}; OUT=${2:?carpeta de salida}
DIR=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
source "$DIR/env-pruebas.sh"
PGURL=$DATABASE_URL

echo "== 0. Identificación" | tee "$OUT/00_identificacion.log"
{ echo "fecha: $(date -Iseconds)"; echo "commit: $(git -C "$CODE" rev-parse HEAD)"; echo "rama: $(git -C "$CODE" rev-parse --abbrev-ref HEAD)"
  echo "node: $(node -v)"; echo "psql: $(psql --version)"; uname -a; } >> "$OUT/00_identificacion.log"

echo "== 1. BD limpia (01_schema + 02_seed + 03_datos_prueba)"
psql "${PGURL%/*}/postgres" -q -c "DROP DATABASE IF EXISTS inmobiliaria_db" -c "CREATE DATABASE inmobiliaria_db ENCODING 'UTF8'" 2>&1 | tee "$OUT/01_carga_bd.log"
for f in db/init/01_schema.sql db/init/02_seed_catalogos.sql db/dev/03_datos_prueba.sql; do
  echo "### $f" >> "$OUT/01_carga_bd.log"; psql "$PGURL" -q -v ON_ERROR_STOP=1 -f "$CODE/$f" >> "$OUT/01_carga_bd.log" 2>&1; echo "exit=$?" >> "$OUT/01_carga_bd.log"
done
psql "$PGURL" -At -c "SELECT 'tablas_base=' || count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'" >> "$OUT/01_carga_bd.log"
psql "$PGURL" -At -c "SELECT 'vistas=' || count(*) FROM information_schema.views WHERE table_schema='public'" >> "$OUT/01_carga_bd.log"
psql "$PGURL" -At -c "SELECT 'texto_utf8: ' || string_agg(nombre, ' | ') FROM propiedad WHERE nombre ~ '[áéíóúñ]'" >> "$OUT/01_carga_bd.log"

echo "== 2. Compilación"
(cd "$CODE/backend" && npx tsc --noEmit -p . > "$OUT/02_tsc_backend.log" 2>&1; echo "exit=$?" >> "$OUT/02_tsc_backend.log")
(cd "$CODE/frontend" && npm run build > "$OUT/03_build_frontend.log" 2>&1; echo "exit=$?" >> "$OUT/03_build_frontend.log")
(cd "$CODE/backend" && npx vitest run > "$OUT/04_vitest.log" 2>&1; echo "exit=$?" >> "$OUT/04_vitest.log")

echo "== 3. Arranque de la API (puerto $PORT) con stub de reCAPTCHA"
pkill -f "tsx.*src/index.ts" 2>/dev/null; sleep 1
rm -rf "$PDFS_DIR"
(cd "$CODE/backend" && npx tsx src/scripts/crear-admin.ts) > "$OUT/05_api_servidor.log" 2>&1
(cd "$CODE/backend" && nohup npx tsx --import "$DIR/stub-recaptcha.mjs" src/index.ts >> "$OUT/05_api_servidor.log" 2>&1 &)
for i in $(seq 1 30); do curl -sf "localhost:$PORT/api/salud" > /dev/null && break; sleep 1; done
curl -s "localhost:$PORT/api/salud" >> "$OUT/05_api_servidor.log"; echo >> "$OUT/05_api_servidor.log"

echo "== 4. Pruebas dinámicas"
API="http://localhost:$PORT" PGURL="$PGURL" node "$DIR/verificacion_api.mjs" "$OUT/06_resultados_api.json" > "$OUT/06_pruebas_api.log" 2>&1
tail -1 "$OUT/06_pruebas_api.log"

echo "== 5. Persistencia del PDF tras reiniciar el proceso de la API (RNF-06, parcial: sin Docker)"
CID=$(psql "$PGURL" -At -c "SELECT id FROM contrato WHERE ruta_pdf ~ '^[0-9a-f-]{36}\.pdf$' ORDER BY id DESC LIMIT 1")
pkill -f "tsx.*src/index.ts"; sleep 2
(cd "$CODE/backend" && nohup npx tsx --import "$DIR/stub-recaptcha.mjs" src/index.ts >> "$OUT/05_api_servidor.log" 2>&1 &)
for i in $(seq 1 30); do curl -sf "localhost:$PORT/api/salud" > /dev/null && break; sleep 1; done
TOK=$(curl -s -X POST "localhost:$PORT/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"propietario.demo@casacontrol.test","clave":"Propietario123!","captcha":"t"}' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).token))')
{ echo "contrato: $CID"; echo "archivos en PDFS_DIR: $(ls "$PDFS_DIR" | wc -l)"
  curl -s -o /tmp/rv_pdf_tras_reinicio.pdf -w "descarga tras reinicio: HTTP %{http_code}, %{content_type}, %{size_download} bytes\n" -H "Authorization: Bearer $TOK" "localhost:$PORT/api/contratos/$CID/pdf"
  echo "firma: $(head -c 4 /tmp/rv_pdf_tras_reinicio.pdf)"; } | tee "$OUT/07_persistencia_reinicio.log"
echo "== fin"
