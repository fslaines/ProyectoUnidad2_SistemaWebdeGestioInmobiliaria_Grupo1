# Evidencias de Verificación y Validación (RV / RVAL) · Grupo 1 · CasaControl

Evidencias del Registro Integrado de Verificación (`docs/Grupo1_RV.pdf`) y del Registro Integrado de Validación (`docs/Grupo1_RVAL.pdf`), v1.0, 13/12/2026.
Código verificado: `main` · `cb369c1`.

## Contenido

| Carpeta / archivo | Qué es | Casos |
|---|---|---|
| `logs/00_identificacion.log` | Fecha, commit, versiones de Node y PostgreSQL | todos |
| `logs/01_carga_bd.log` | Carga limpia de `01_schema`, `02_seed_catalogos` y `03_datos_prueba` (exit=0), tablas, vistas y textos UTF-8 | CV-03 |
| `logs/02_tsc_backend.log`, `03_build_frontend.log`, `04_vitest.log` | Compilación y pruebas automatizadas existentes | CV-05 |
| `logs/05_api_servidor.log` | Log de la API durante la prueba (incluye la traza del HTTP 500 de INC-07) | CV-07 |
| `logs/06_pruebas_api.log` / `06_resultados_api.json` | 59 pasos dinámicos con esperado, obtenido y hora | CV-06 a CV-11 |
| `logs/06_resultados_api_acta.pdf`, `_reporte.pdf`, `_reporte.csv` | Archivos generados por el sistema durante la prueba | CV-09, CV-11 |
| `logs/07_persistencia_reinicio.log` | Descarga del PDF después de reiniciar la API | CV-08 |
| `logs/08_inspeccion_documental.txt` | Salida de la inspección asistida de SRS, DAS, DADS, esquema y Compose | CV-01 a CV-04 |
| `capturas/UI-01…UI-12.png` | Capturas del frontend compilado (propietario y asistente) | RV y RVAL |
| `scripts/` | Scripts para repetir todo | — |
| `RVAL/` | Aquí van las hojas de la sesión de validación (Anexo A del RVAL) cuando se realice | EV-02 a EV-05 |

## Ambiente de la ronda del 13/12/2026

Entorno local aislado (Linux), Node 22.23.5 y PostgreSQL 16.15, sin Docker. reCAPTCHA se reemplazó por un doble de prueba
(`scripts/stub-recaptcha.mjs`) porque el entorno no tenía salida a google.com. No se tocó la VM ni el servidor de producción.
Las limitaciones están en la sección 2 del RV.

## Cómo repetir la verificación

**A. En local, sin Docker** (PostgreSQL local con el rol `inmobiliaria` y permiso CREATEDB):

```bash
bash evidencias/VV/scripts/ejecutar_verificacion.sh Code/ /tmp/vv_resultados
python3 evidencias/VV/scripts/inspeccion_documental.py .   > /tmp/vv_resultados/08_inspeccion_documental.txt
```

**B. Con Docker Compose (ronda formal en el equipo de Julio).** Primero levanta el sistema y carga los datos de prueba según la Guía de instalación. Luego:

```bash
cd Code && docker compose up -d --build
docker compose exec -T db psql -U inmobiliaria -d inmobiliaria_db < db/dev/03_datos_prueba.sql
cd ..
API=http://localhost:8090 \
PSQL_CMD="docker exec -i inmobiliaria_db psql -U inmobiliaria -d inmobiliaria_db" \
ADMIN_EMAIL=admin@casacontrol.test ADMIN_PASSWORD='<clave del .env>' \
node evidencias/VV/scripts/verificacion_api.mjs evidencias/VV/logs/06_resultados_api_docker.json | tee evidencias/VV/logs/06_pruebas_api_docker.log
docker stats --no-stream | tee evidencias/VV/logs/09_docker_stats.log
```

Con Docker no hace falta el stub: la clave de prueba de Google aprueba cualquier token. Usa una base recién creada (`docker compose down -v`), porque el script
cierra octubre de 2026 en la propiedad que crea.
