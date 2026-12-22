# Sistema Web de Gestión Inmobiliaria - Grupo 1

Proyecto semestral de Modelos de Procesos de Desarrollo de Software (Ingeniería en Software, cuarto nivel).

## Integrantes
- Julio Andrade
- Gerald Astudillo
- Francisco Laines
- Javier Olmos

## Estructura
- `/docs`: Acta de Inicio, SRS y cronograma
- `/evidencias`: entrevista, capturas y respaldos

## Estado
SRS v1.0, para revisión (Actividad N.º 1, noviembre 2026).

## Aplicación y cuentas de cliente
El código desplegable está en `Code`. Cada cuenta tiene un propietario principal y usuarios internos; las propiedades y los módulos financieros quedan aislados por cuenta. El administrador de plataforma tiene una cartera interna propia para gestionar propiedades y asistentes, además de administrar cuentas, usuarios, roles y catálogos. Esa cartera queda aislada de las cuentas de clientes: las operaciones del administrador solo consultan y modifican datos de su propia cuenta.

### Actualizar una base de datos existente
Antes de migrar, crear un respaldo y probar su restauración. Desde PowerShell, en `Code`, aplicar las migraciones en orden y solo después reconstruir los servicios:

```powershell
Get-Content -Raw .\db\migraciones\005_roles_personalizados.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Get-Content -Raw .\db\migraciones\006_cuentas_aisladas.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Get-Content -Raw .\db\migraciones\007_permisos_por_asistente.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Get-Content -Raw .\db\migraciones\008_permisos_fijos_asistente.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
Get-Content -Raw .\db\migraciones\009_cartera_administrador.sql | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose up -d --build --no-deps api web
```

Si la base ya está en la migración 008, aplica solo la 009; si está en la 007, aplica la 008 y luego la 009; si está en la 006, aplica la 007, 008 y 009. La migración 006 crea una cuenta por propietario existente y vincula usuarios internos solo cuando la asociación con una cuenta es inequívoca; si no puede hacerlo, aborta sin aplicar cambios. La 007 añade permisos operativos por asistente vinculados a su cuenta y habilita al propietario para administrar sus usuarios; no modifica los permisos globales de los roles. La 008 fija para cada usuario interno los permisos actuales de su rol y hace que los cambios futuros del rol no alteren sus permisos; el propietario puede modificarlos desde su cuenta. La 009 crea una cartera aislada por administrador existente y activa sus permisos operativos, sin asociarlo a ninguna cuenta de cliente. Las filas individuales existentes se conservan. Los catálogos compartidos siguen reservados a la plataforma. Las instalaciones nuevas ya incluyen el esquema actualizado en `Code/db/init`; al crear el administrador inicial, el script aprovisiona también su cartera, y no se deben ejecutar estas migraciones sobre una base recién inicializada.