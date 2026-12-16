# Carga la base de demostracion (db/dev/04_base_demo.sql) en el Docker local.
# REEMPLAZA todos los datos de la base actual; antes guarda un respaldo .backup (ignorado por Git).
# NO usar en la VM de produccion: las claves de estos usuarios son publicas.
# Uso, desde la carpeta Code y con Docker corriendo:
#   powershell -ExecutionPolicy Bypass -File db/dev/cargar_base_demo.ps1
$raiz = Resolve-Path (Join-Path $PSScriptRoot '../..')
Push-Location $raiz
try {
    $r = Read-Host 'Se REEMPLAZARAN todos los datos de la base local. Escribe SI para continuar'
    if ($r -ne 'SI') { Write-Host 'Cancelado.'; return }

    function Assert-Paso($texto) { if ($LASTEXITCODE -ne 0) { throw "Fallo: $texto" } }

    $respaldo = "respaldo_$(Get-Date -Format 'yyyyMMdd_HHmmss').backup"
    docker compose exec -T db sh -c 'pg_dump -Fc -U $POSTGRES_USER -d $POSTGRES_DB -f /tmp/respaldo.backup'
    Assert-Paso 'respaldo'
    docker compose cp db:/tmp/respaldo.backup $respaldo
    Assert-Paso 'copiar respaldo'

    docker compose cp db/dev/04_base_demo.sql db:/tmp/base_demo.sql
    Assert-Paso 'copiar base'
    docker compose exec -T db sh -c 'psql -q -1 -v ON_ERROR_STOP=1 -U $POSTGRES_USER -d $POSTGRES_DB -f /tmp/base_demo.sql'
    Assert-Paso 'cargar base (no se cambio nada)'

    docker compose cp ../docs/Contrato_prueba_arrendamiento.pdf api:/app/data/pdfs/contrato-demo.pdf
    Assert-Paso 'copiar PDF de ejemplo'
    docker compose restart api
    Assert-Paso 'reiniciar API'

    Write-Host "Listo. Respaldo anterior: Code/$respaldo"
    Write-Host 'Administrador: admin@casacontrol.test / Admin123!'
    Write-Host 'Propietario:   eleana.demo@casacontrol.test / Propietario123!'
} finally { Pop-Location }
