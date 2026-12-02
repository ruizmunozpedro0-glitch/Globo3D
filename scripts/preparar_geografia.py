"""Construye la capa mundial a partir de Natural Earth sin modificar EM-DAT."""
from pathlib import Path
import json
import geopandas as gpd

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / 'data'
archivo = DATA / 'ne_110m_admin_0_countries.zip'
if not archivo.exists():
    raise SystemExit('Coloca ne_110m_admin_0_countries.zip dentro de data/')

gdf = gpd.read_file('zip://' + str(archivo))
if gdf.crs is None:
    raise ValueError('Natural Earth no indica CRS: se requiere revisión manual')
print('CRS original:', gdf.crs, '| Polígonos:', len(gdf))
print('Identificadores disponibles:', [c for c in ['ADM0_A3','ISO_A3','ADM0_ISO','WB_A3','NAME'] if c in gdf.columns])
gdf = gdf.to_crs('EPSG:4326')
with (DATA/'estadisticas_paises.json').open(encoding='utf-8') as f:
    estadisticas = json.load(f)

# Preferir ISO_A3 solo cuando sea un ISO real y exista en nuestros datos.
# Como alternativa usar ADM0_A3 si coincide exactamente. Sin matching por nombres.
resoluciones = []
iso_elegidos = []
for _, fila in gdf.iterrows():
    iso_a3 = str(fila.get('ISO_A3', '')).strip().upper()
    adm = str(fila.get('ADM0_A3', '')).strip().upper()
    if len(iso_a3) == 3 and iso_a3.isalpha() and iso_a3 in estadisticas:
        elegido, origen = iso_a3, 'ISO_A3'
    elif len(adm) == 3 and adm.isalpha() and adm in estadisticas:
        elegido, origen = adm, 'ADM0_A3'
    else:
        # Conservamos un identificador cartográfico, sin fingir que tiene estadísticas.
        elegido, origen = adm, 'ADM0_A3_sin_coincidencia'
    iso_elegidos.append(elegido)
    if elegido != adm or elegido not in estadisticas:
        resoluciones.append({'territorio': str(fila['NAME']), 'ADM0_A3':adm,
                             'ISO_A3':iso_a3, 'codigo_usado':elegido,
                             'criterio':origen, 'con_estadisticas':elegido in estadisticas})
gdf['iso'] = iso_elegidos
gdf['nombre'] = gdf['NAME'].astype(str)
if gdf['iso'].duplicated().any():
    raise ValueError('Códigos duplicados en geometría: revisar antes de exportar')
geo = set(gdf['iso']); dat = set(estadisticas)
reporte = {
    'total_geometrias':len(gdf), 'total_codigos_emdat':len(dat),
    'coincidencias': sorted(geo & dat),
    'sin_estadisticas':sorted(geo - dat),
    'sin_poligono':sorted(dat - geo),
    'resoluciones_y_pendientes':resoluciones,
    'nota':'Natural Earth 1:110m no cubre todos los códigos de EM-DAT. No se infieren equivalencias por nombres.'
}
(DATA/'auditoria_iso.json').write_text(json.dumps(reporte, ensure_ascii=False, indent=2), encoding='utf-8')
gdf[['iso','nombre','geometry']].to_file(DATA/'paises.geojson', driver='GeoJSON')
print(f"Coincidencias: {len(geo & dat)}; sin estadísticas: {len(geo - dat)}; sin polígono: {len(dat - geo)}")
print('GeoJSON y auditoría guardados en data/')
