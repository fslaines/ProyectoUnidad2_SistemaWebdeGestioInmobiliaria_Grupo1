# Variables del entorno local de pruebas (no son las de producción)
export PORT=3100
export DATABASE_URL=postgresql://inmobiliaria:clave_pruebas_local@127.0.0.1:5432/inmobiliaria_db
export JWT_SECRET=secreto_solo_para_pruebas_locales_rv_2026
export JWT_EXPIRA_EN=8h
export ADMIN_EMAIL=admin@casacontrol.test
export ADMIN_PASSWORD=AdminPruebas2026!
export PDFS_DIR=/tmp/vv_pdfs
