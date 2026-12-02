"""Actividad 4. Exporta únicamente los datos país-año que ya limpió la Actividad 1.

No realiza imputaciones, no redistribuye desastres y conserva null para NaN.
Ejecutar desde la raíz de la aplicación: python scripts/generar_datos_anuales.py
"""
from pathlib import Path
import json
import math
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
ORIGEN = RAIZ / 'data' / 'emdat_pais_anio_1990_2025.csv'
DESTINO = RAIZ / 'data' / 'emdat_pais_anio_web.json'

CAMPOS = {
    'Desastres_Registrados': 'desastres_registrados',
    'Fallecidos_Reportados': 'fallecidos_reportados',
    'Registros_Con_Fallecidos': 'registros_con_fallecidos',
    'Afectados_Reportados': 'afectados_reportados',
    'Registros_Con_Afectados': 'registros_con_afectados',
    'Danios_Reportados_Miles_USD': 'danios_reportados_miles_usd',
    'Registros_Con_Danios': 'registros_con_danios',
    'Poblacion': 'poblacion',
    'PIB': 'pib',
    'Superficie_km2': 'superficie_km2',
}

def valor_json(v):
    if pd.isna(v):
        return None
    if isinstance(v, (int, float)) and math.isfinite(v):
        return int(v) if float(v).is_integer() else float(v)
    return None

def main():
    df = pd.read_csv(ORIGEN, dtype={'ISO': 'string'})
    requerido = {'ISO', 'Start Year', *CAMPOS}
    faltan = requerido - set(df.columns)
    if faltan:
        raise ValueError(f'Faltan columnas en archivo ya procesado: {sorted(faltan)}')
    if df.duplicated(['ISO', 'Start Year']).any():
        raise ValueError('Hay claves ISO/año duplicadas; revisar sin agregarlas automáticamente.')
    datos = {}
    for _, fila in df.iterrows():
        iso = fila['ISO']
        if pd.isna(iso):
            continue
        anio = int(fila['Start Year'])
        datos.setdefault(str(iso), {})[str(anio)] = {
            destino: valor_json(fila[origen]) for origen, destino in CAMPOS.items()
        }
    salida = {'fuente': ORIGEN.name, 'periodo': [1990, 2025],
              'nota': 'Filas país-año preprocesadas en Actividad 1; null significa dato faltante.',
              'paises': datos}
    DESTINO.write_text(json.dumps(salida, ensure_ascii=False, separators=(',', ':'), allow_nan=False), encoding='utf-8')
    print(f'Generado {DESTINO.name}: {len(df)} filas país-año, {len(datos)} códigos ISO')

if __name__ == '__main__':
    main()
