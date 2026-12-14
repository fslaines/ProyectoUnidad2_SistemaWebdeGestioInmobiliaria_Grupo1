#!/usr/bin/env python3
"""Genera MER-01 (modelo físico) a partir de una BD creada con Code/db/init (01_schema + 02_seed).

Produce MER-01_Modelo_Fisico.dot, .png (Graphviz) y .drawio (tablas editables, posiciones de Graphviz).
Uso:  PGURL=postgresql://usuario:clave@127.0.0.1:5432/bd  python3 generar_mer01.py [carpeta_salida] [commit]
"""
import json, os, subprocess, sys, html
from collections import OrderedDict

PGURL = os.environ['PGURL']
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
COMMIT = sys.argv[2] if len(sys.argv) > 2 else ''
BASE = os.path.join(SALIDA, 'MER-01_Modelo_Fisico')

AUDITORIA = {'subido_por', 'registrado_por', 'ejecutado_por', 'modificado_por'}  # FK a usuario.id, no se dibujan
EXTERNAS = {'inquilino', 'administrador_propiedad'}
SEGURIDAD = {'usuario', 'permisos_rol'}
COLORES = {'catalogo': '#1b8a3a', 'seguridad': '#7c3aed', 'externa': '#c47f00', 'negocio': '#1f5fae'}


def consulta(sql):
    r = subprocess.run(['psql', PGURL, '-At', '-F', '\x1f', '-c', sql], capture_output=True, text=True, check=True)
    return [linea.split('\x1f') for linea in r.stdout.splitlines() if linea]


columnas = consulta("""
SELECT c.relname, a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attgenerated, t.typtype
FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_type t ON t.oid = a.atttypid
WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY c.relname, a.attnum""")
pks = {(t, c) for t, c in consulta("""
SELECT tc.table_name, kcu.column_name FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
WHERE tc.table_schema = 'public' AND tc.constraint_type = 'PRIMARY KEY'""")}
fks = consulta("""
SELECT cl.relname, att.attname, clf.relname, attf.attname
FROM pg_constraint co JOIN pg_class cl ON cl.oid = co.conrelid JOIN pg_class clf ON clf.oid = co.confrelid
JOIN pg_namespace n ON n.oid = cl.relnamespace
JOIN LATERAL unnest(co.conkey) WITH ORDINALITY k(attnum, i) ON TRUE
JOIN LATERAL unnest(co.confkey) WITH ORDINALITY kf(attnum, i) ON kf.i = k.i
JOIN pg_attribute att ON att.attrelid = co.conrelid AND att.attnum = k.attnum
JOIN pg_attribute attf ON attf.attrelid = co.confrelid AND attf.attnum = kf.attnum
WHERE co.contype = 'f' AND n.nspname = 'public' ORDER BY 1, 2""")
fk_de = {(t, c): (tf, cf) for t, c, tf, cf in fks}


def tipo(formato, notnull, generada, typtype):
    f = formato
    reemplazos = [('character varying', 'VARCHAR'), ('timestamp with time zone', 'TIMESTAMPTZ'), ('numeric', 'NUMERIC'),
                  ('integer', 'INTEGER'), ('smallint', 'SMALLINT'), ('boolean', 'BOOLEAN'), ('text', 'TEXT'), ('date', 'DATE'),
                  ('jsonb', 'JSONB'), ('uuid', 'UUID'), ('bigint', 'BIGINT')]
    for a, b in reemplazos:
        if f.startswith(a):
            f = b + f[len(a):]
            break
    else:
        f = f.upper() + (' (ENUM)' if typtype == 'e' else '')
    if generada:
        f += ' · calc.'
    if notnull == 't' and not generada:
        f += ' ·NN'
    return f


tablas = OrderedDict()
for t, col, fmt, nn, gen, tt in columnas:
    tablas.setdefault(t, []).append({'nombre': col, 'tipo': tipo(fmt, nn, gen, tt), 'pk': (t, col) in pks, 'fk': (t, col) in fk_de})


def grupo(t):
    if t.startswith('catalogo_'): return 'catalogo'
    if t in SEGURIDAD: return 'seguridad'
    if t in EXTERNAS: return 'externa'
    return 'negocio'


n_tablas = len(tablas)
TITULO = (f'MER-01 · Modelo físico implementado (Code/db/init/01_schema.sql{", commit " + COMMIT if COMMIT else ""}) · PostgreSQL 17 · {n_tablas} tablas')
LEYENDA = ('PK clave primaria · FK clave foránea · ·NN no nulo · calc. columna generada · ID_CORTO = VARCHAR(12) con prefijo y correlativo (USU-0001, PRO-0001…)'
           '\\ncolumnas de auditoría (subido_por, registrado_por, ejecutado_por, modificado_por) → usuario.id, no dibujadas')

# ---------------------------------------------------------------- DOT
def nodo(t):
    color = COLORES[grupo(t)]
    filas = [f'<TR><TD COLSPAN="3" BGCOLOR="{color}" ALIGN="CENTER"><FONT COLOR="white" POINT-SIZE="15"><B>{t}</B></FONT></TD></TR>']
    for i, c in enumerate(tablas[t]):
        bg = ' BGCOLOR="#f7f9fc"' if i % 2 else ''
        marca = '<FONT COLOR="#b8860b"><B>PK</B></FONT>' if c['pk'] else ('<FONT COLOR="#c0392b"><B>FK</B></FONT>' if c['fk'] else '')
        nombre = f'<B><U>{c["nombre"]}</U></B>' if c['pk'] else (f'<I><FONT COLOR="#c0392b">{c["nombre"]}</FONT></I>' if c['fk'] else c['nombre'])
        filas.append(f'<TR><TD{bg} ALIGN="LEFT" WIDTH="26">{marca}</TD><TD{bg} ALIGN="LEFT" PORT="{c["nombre"]}">{nombre}</TD>'
                     f'<TD{bg} ALIGN="RIGHT"><FONT COLOR="#4a5a70" POINT-SIZE="10" FACE="DejaVu Sans Mono">{html.escape(c["tipo"])}</FONT></TD></TR>')
    return f'"{t}" [label=<<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="0" CELLPADDING="4" COLOR="{color}">{"".join(filas)}</TABLE>>];'


aristas = []
for (t, c), (tf, cf) in sorted(fk_de.items()):
    if c in AUDITORIA:
        continue
    aristas.append((t, c, tf, cf))

dot = ['digraph MER {',
       f'graph [rankdir=RL, fontname="DejaVu Sans", bgcolor="white", pad=0.4, nodesep=0.35, ranksep=1.1, splines=true,',
       f'       label="{TITULO}\\n{LEYENDA}", labelloc=t, fontsize=20];',
       'node [shape=plain, fontname="DejaVu Sans", fontsize=11];', 'edge [arrowsize=0.9];']
dot += [nodo(t) for t in tablas]
dot += [f'"{t}":"{c}":w -> "{tf}":"{cf}":e [dir=both, arrowtail=crow, arrowhead=teetee, color="#3d4357", penwidth=1.3];' for t, c, tf, cf in aristas]
if 'permisos_rol' in tablas:
    dot.append('"usuario":"rol":w -> "permisos_rol":"rol":e [dir=both, arrowtail=crow, arrowhead=teetee, style=dashed, color="#7c3aed", label=" por rol (ENUM) ", fontcolor="#7c3aed"];')
dot.append('}')
open(BASE + '.dot', 'w', encoding='utf-8').write('\n'.join(dot) + '\n')
subprocess.run(['dot', '-Tpng', '-Gdpi=110', BASE + '.dot', '-o', BASE + '.png'], check=True)
disposicion = json.loads(subprocess.run(['dot', '-Tjson', BASE + '.dot'], capture_output=True, text=True, check=True).stdout)

# ---------------------------------------------------------------- DRAWIO (posiciones tomadas de Graphviz)
alto_graf = float(disposicion['bb'].split(',')[3])
pos = {}
for o in disposicion['objects']:
    if 'pos' in o and o['name'] in tablas:
        x, y = map(float, o['pos'].split(','))
        pos[o['name']] = (x * 1.25, (alto_graf - y) * 1.25)

FILA, ANCHO = 26, 400
def esc(s):
    return html.escape(s, quote=True)

celdas = ['<mxCell id="0"/>', '<mxCell id="1" parent="0"/>']
for t, cols in tablas.items():
    color = COLORES[grupo(t)]
    alto = 30 + FILA * len(cols)
    cx, cy = pos.get(t, (0, 0))
    celdas.append(f'<mxCell id="t_{t}" value="{t}" style="shape=table;startSize=30;container=1;collapsible=1;childLayout=tableLayout;fixedRows=1;rowLines=0;fontStyle=1;align=center;resizeLast=1;html=1;fillColor={color};fontColor=#FFFFFF;strokeColor={color};fontSize=14;swimlaneFillColor=#FFFFFF;" vertex="1" parent="1"><mxGeometry x="{cx - ANCHO / 2:.0f}" y="{cy - alto / 2:.0f}" width="{ANCHO}" height="{alto}" as="geometry"/></mxCell>')
    for i, c in enumerate(cols):
        rid = f't_{t}_r{i}'
        celdas.append(f'<mxCell id="{rid}" value="" style="shape=tableRow;horizontal=0;startSize=0;swimlaneHead=0;swimlaneBody=0;fillColor=none;collapsible=0;dropTarget=0;points=[[0,0.5],[1,0.5]];portConstraint=eastwest;top=0;left=0;right=0;bottom={1 if c["pk"] else 0};html=1;fontColor=#1D2133;" vertex="1" parent="t_{t}"><mxGeometry y="{30 + FILA * i}" width="{ANCHO}" height="{FILA}" as="geometry"/></mxCell>')
        marca, estilo_m = ('PK', 'fontStyle=1;fontColor=#B8860B;') if c['pk'] else (('FK', 'fontStyle=1;fontColor=#C0392B;') if c['fk'] else ('', ''))
        estilo_n = 'fontStyle=5;' if c['pk'] else ('fontStyle=2;fontColor=#C0392B;' if c['fk'] else '')
        base = 'shape=partialRectangle;connectable=0;fillColor=none;top=0;left=0;bottom=0;right=0;spacingLeft=6;spacingRight=6;overflow=hidden;html=1;whiteSpace=wrap;fontColor=#1D2133;'
        for k, (val, x, w, extra) in enumerate([(marca, 0, 40, 'align=center;' + estilo_m), (c['nombre'], 40, 190, 'align=left;' + estilo_n),
                                                 (c['tipo'], 230, 170, 'align=right;fontColor=#4A5A70;fontFamily=Courier New;fontSize=10;')]):
            celdas.append(f'<mxCell id="{rid}_c{k}" value="{esc(val)}" style="{base}{extra}" vertex="1" parent="{rid}"><mxGeometry x="{x}" width="{w}" height="{FILA}" as="geometry"><mxRectangle width="{w}" height="{FILA}" as="alternateBounds"/></mxGeometry></mxCell>')
fila_de = {(t, c['nombre']): f't_{t}_r{i}' for t, cols in tablas.items() for i, c in enumerate(cols)}
for n, (t, c, tf, cf) in enumerate(aristas, 1):
    celdas.append(f'<mxCell id="e{n}" value="" style="edgeStyle=entityRelationEdgeStyle;html=1;endArrow=ERmandOne;startArrow=ERmany;endFill=0;startFill=0;strokeColor=#3D4357;" edge="1" parent="1" source="{fila_de[(t, c)]}" target="{fila_de[(tf, cf)]}"><mxGeometry relative="1" as="geometry"/></mxCell>')
if 'permisos_rol' in tablas:
    celdas.append(f'<mxCell id="e_rol" value="por rol (ENUM)" style="edgeStyle=entityRelationEdgeStyle;html=1;endArrow=ERmandOne;startArrow=ERmany;endFill=0;startFill=0;dashed=1;strokeColor=#7C3AED;fontColor=#7C3AED;" edge="1" parent="1" source="{fila_de[("usuario", "rol")]}" target="{fila_de[("permisos_rol", "rol")]}"><mxGeometry relative="1" as="geometry"/></mxCell>')
celdas.append(f'<mxCell id="title" value="{esc(TITULO)}" style="text;html=1;fontSize=22;fontStyle=1;fontColor=#0B2F5E;align=left;" vertex="1" parent="1"><mxGeometry x="20" y="-90" width="1800" height="40" as="geometry"/></mxCell>')
celdas.append(f'<mxCell id="leyenda" value="{esc(LEYENDA.replace(chr(92) + "n", " · "))}" style="text;html=1;fontSize=13;fontColor=#4A5A70;align=left;" vertex="1" parent="1"><mxGeometry x="20" y="-50" width="1800" height="30" as="geometry"/></mxCell>')
drawio = ('<mxfile host="app.diagrams.net"><diagram id="mer01" name="MER-01 Modelo físico"><mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" math="0" shadow="0"><root>'
          + ''.join(celdas) + '</root></mxGraphModel></diagram></mxfile>')
open(BASE + '.drawio', 'w', encoding='utf-8').write(drawio)
print(f'{n_tablas} tablas, {len(aristas)} relaciones dibujadas → {BASE}.dot/.png/.drawio')
