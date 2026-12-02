from pathlib import Path
import csv, json, math, collections
BASE=Path(__file__).resolve().parents[1]; DATA=BASE/'data'
def numero(x):
    try:
        v=float(x)
        return v if math.isfinite(v) else None
    except (ValueError,TypeError): return None
def preparar():
    grupos=collections.defaultdict(list)
    with (DATA/'emdat_pais_anio_1990_2025.csv').open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            iso=r['ISO'].strip().upper()
            if iso: grupos[iso].append(r)
    salida={}
    for iso,filas in grupos.items():
        filas.sort(key=lambda r:int(r['Start Year']))
        def total(c):
            valores=[numero(r[c]) for r in filas]
            valores=[v for v in valores if v is not None]
            return sum(valores) if valores else None
        def ultimo(c):
            for r in reversed(filas):
                v=numero(r[c])
                if v is not None: return {'valor':v,'anio':int(r['Start Year'])}
            return {'valor':None,'anio':None}
        salida[iso]={
            'iso':iso,'pais':filas[-1]['Pais'],
            'periodo':[int(filas[0]['Start Year']),int(filas[-1]['Start Year'])],
            'desastres_registrados':int(total('Desastres_Registrados') or 0),
            'fallecidos_reportados':total('Fallecidos_Reportados'),
            'afectados_reportados':total('Afectados_Reportados'),
            'danios_reportados_miles_usd':total('Danios_Reportados_Miles_USD'),
            'registros_con_fallecidos':int(total('Registros_Con_Fallecidos') or 0),
            'registros_con_afectados':int(total('Registros_Con_Afectados') or 0),
            'registros_con_danios':int(total('Registros_Con_Danios') or 0),
            'poblacion':ultimo('Poblacion'),'pib':ultimo('PIB'),'superficie_km2':ultimo('Superficie_km2')}
    (DATA/'estadisticas_paises.json').write_text(json.dumps(salida,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
    print('Países/códigos con estadísticas:',len(salida))
if __name__=='__main__': preparar()
