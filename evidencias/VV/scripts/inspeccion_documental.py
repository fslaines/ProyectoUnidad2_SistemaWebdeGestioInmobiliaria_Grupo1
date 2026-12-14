#!/usr/bin/env python3
"""Grupo 1 · CasaControl · Inspección documental asistida (casos CV-01 a CV-04 del RV).

Extrae el texto de SRS, DAS y DADS con pandoc y comprueba identificadores, trazabilidad,
líneas base, rutas de fuentes citadas y la coherencia del diseño con Code/.
Uso: python3 inspeccion_documental.py <raíz del repositorio>   (imprime el informe en stdout)
"""
import re, subprocess, sys, datetime
from pathlib import Path

RAIZ = Path(sys.argv[1]).resolve()
import os
DOCS = {'SRS': os.environ.get('DOC_SRS', 'docs/SRS_Inmobiliaria_Grupo1_v1.2.docx'),
        'DAS': os.environ.get('DOC_DAS', 'docs/Grupo1_DAS_v0.8.docx'),
        'DADS': os.environ.get('DOC_DADS', 'docs/Grupo1_DADS_v0.11.docx')}

def texto(ruta):
    return subprocess.run(['pandoc', str(RAIZ / ruta), '-t', 'plain', '--wrap=none'], capture_output=True, text=True, check=True).stdout

def expandir(s, pref='RF'):
    ids = set(re.findall(rf'{pref}-\d\d', s))
    for a, b in re.findall(rf'{pref}-(\d\d) a {pref}-(\d\d)', s):
        ids |= {f'{pref}-{k:02d}' for k in range(int(a), int(b) + 1)}
    return ids

def git(*args):
    return subprocess.run(['git', '-C', str(RAIZ), *args], capture_output=True, text=True).stdout.strip()

T = {k: texto(v) for k, v in DOCS.items()}
print(f'Inspección documental · {datetime.datetime.now().isoformat(timespec="seconds")} · commit {git("rev-parse", "--short", "HEAD")}')
for k, v in DOCS.items():
    print(f'  {k}: {v} · último commit {git("log", "-1", "--format=%h %ad", "--date=short", "--", v)}')

# ---------------------------------------------------------------- CV-01 SRS
srs = T['SRS']
i, j = srs.index('6. Asignación por incrementos'), srs.index('7. Verificación del SRS')
antes, matriz = srs[:i], srs[i:j]
rf = sorted(set(re.findall(r'RF-\d\d', antes))); rnf = sorted(set(re.findall(r'RNF-\d\d', antes))); hu = sorted(set(re.findall(r'HU-\d\d', antes)))
print('\n== CV-01 · SRS v1.2')
print(f'  RF definidos: {len(rf)} ({rf[0]}..{rf[-1]}); RNF: {len(rnf)}; HU: {len(hu)}')
for nombre, ids in (('RF', rf), ('RNF', rnf), ('HU', hu)):
    faltan = [x for x in ids if x not in matriz]
    print(f'  {nombre} ausentes de la matriz §6: {faltan or "ninguno"}')
print('  Texto pendiente en §2.3:', re.findall(r'Administrador General\s+Falta texto[^\n]*', srs) or 'no')
print('  URL del repositorio citada:', sorted(set(u.rstrip('.') for u in re.findall(r'https://github\.com/\S+', srs))))
print('  Remoto real (git remote):', git('remote', 'get-url', 'origin'))
p21 = re.search(r'P-21\s+\[17/11\][^\n]*', srs)
print('  Entrevista P-21:', re.sub(r'\s{2,}', ' | ', p21.group(0)) if p21 else 'no encontrada')
print('  RF-33:', re.sub(r'\s{2,}', ' ', re.search(r'RF-33\s+[^\n]*', antes).group(0)).strip())
print('  Aprobación:', re.findall(r'Constancia y fecha: [^.]*', srs)[:1])
print('  Pendientes abiertos:', sorted(set(re.findall(r'PD-\d\d', srs))))

# ---------------------------------------------------------------- CV-02 DAS/DADS
dads, das = T['DADS'], T['DAS']
print(f'\n== CV-02 · {DOCS["DAS"]} / {DOCS["DADS"]}')
comp = ''.join(l for l in dads.splitlines(True) if re.match(r'\s*COMP-\d\d ', l))
pant = ''.join(l for l in dads.splitlines(True) if re.match(r'\s*PANT-\d\d ', l))
todos = {f'RF-{k:02d}' for k in range(1, 34)}
print(f'  Filas COMP: {len(comp.splitlines())}; RF sin componente: {sorted(todos - expandir(comp)) or "ninguno"}')
print(f'  Filas PANT: {len(pant.splitlines())}; RF sin pantalla: {sorted(todos - expandir(pant)) or "ninguno"}')
print(f'  RNF no citados en el DADS: {sorted(set(rnf) - set(re.findall(r"RNF-\d\d", dads))) or "ninguno"}')
sec0 = dads[:dads.index('1. Introducción')] if '1. Introducción' in dads else dads[:15000]
print('  Versiones de entrada citadas en el §0 del DADS:', sorted(set(re.findall(r'\b(SRS v1\.\d|DAS v0\.\d+)', sec0))))
bloques = re.split(r'\n(?=\s{2}CR-\d\d\s)', dads)
pend = sorted({re.match(r'\s*(CR-\d\d)', b).group(1) for b in bloques if re.match(r'\s*CR-\d\d\s', b) and 'pendiente aprobación docente' in b[:1500]})
print('  CR del DADS implementados y pendientes de aprobación docente:', pend)
print('  Campos [SHA] sin completar: DAS', das.count('[SHA'), '· DADS', dads.count('[SHA'))
rutas = sorted(set(r.rstrip(').') for r in re.findall(r'((?:docs|modelos)/[\w./-]+\.(?:svg|dot|drawio|png|docx))', dads)))
for r in rutas:
    print(f'  Fuente citada {r}: {"existe" if (RAIZ / r).exists() else "NO EXISTE en el repositorio"}')
print('  Nota del DADS sobre DCOMP-01:', re.findall(r'COMP-10 Catálogos y COMP-11[^.]*\.', dads)[:1])

# ---------------------------------------------------------------- CV-03 MER-01 vs esquema
print('\n== CV-03 · MER-01 vs Code/db/init/01_schema.sql')
esquema = (RAIZ / 'Code/db/init/01_schema.sql').read_text(encoding='utf-8')
tablas = re.findall(r'CREATE TABLE (\w+)', esquema)
print('  Cabecera del esquema:', esquema.splitlines()[0])
print(f'  CREATE TABLE en 01_schema.sql: {len(tablas)}')
print('  Tablas declaradas en el DADS:', sorted(set(re.findall(r'\b(\d+) tablas', dads))))
mer = dads[dads.index('Tabla / entidad (MER-01)'):][:12000]
faltantes = [t for t in tablas if t not in mer]
print('  Tablas del esquema ausentes de la tabla MER-01 del DADS:', faltantes or 'ninguna')
print('  MER-01 dice id de usuario UUID:', 'id PK (UUID)' in mer, '· esquema usa dominio id_corto:', 'CREATE DOMAIN id_corto' in esquema)
print('  Último cambio del esquema:', git('log', '-1', '--format=%h %ad %s', '--date=short', '--', 'Code/db/init/01_schema.sql'))

# ---------------------------------------------------------------- CV-04 DD-01 vs docker-compose
print('\n== CV-04 · DD-01 / RNF-04 / RNF-05 vs Code/docker-compose.yml')
compose = (RAIZ / 'Code/docker-compose.yml').read_text(encoding='utf-8')
servicios = re.findall(r'^  (\w+):\n', compose.split('\nvolumes:')[0], re.M)
memorias = re.findall(r'mem_limit: (\d+)m', compose)
print('  Servicios:', servicios, '· imagen BD:', re.findall(r'image: (\S+)', compose))
print('  mem_limit (MB):', memorias, '· suma:', sum(map(int, memorias)))
print('  Puertos publicados:', re.findall(r'- "([\d.]+:\d+:\d+)"', compose))
print('  Puerto citado en DADS:', sorted(set(re.findall(r'127\.0\.0\.1:(\d{4})', dads))), '· en DAS:', sorted(set(re.findall(r'\b(80[89]0)\b', das))))
print('  Cambio de puerto:', git('log', '-1', '--format=%h %ad %s', '--date=short', '-S8090', '--', 'Code/docker-compose.yml'))
guia = RAIZ / 'docs/Grupo1_Guia_Instalacion_CasaControl.pdf'
if guia.exists():
    g = subprocess.run(['pdftotext', str(guia), '-'], capture_output=True, text=True).stdout
    print('  Guía de instalación: menciones de 8080 =', g.count('8080'), '· de 8090 =', g.count('8090'), '· ProxyPass:', re.findall(r'ProxyPass / \S+', g))
