/** Verificación reproducible de 3 países y 3 estados + integridad de datos. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { crearObservatorioMundial, crearObservatorioMexico, claveInegi } from '../js/observatorio-datos.js';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const leer=f=>JSON.parse(readFileSync(path.join(base,'data',f),'utf8'));
const fichas=leer('mundo/WEB_mundo_pais_enriquecido_CON_RF.json');
const anuales=leer('mundo/WEB_mundo_pais_anio_enriquecido_CON_RF.json');
const tipos=leer('mundo/WEB_mundo_pais_anio_tipo_enriquecido_CON_RF.json');
const mundo=crearObservatorioMundial(fichas,anuales,tipos);
const mapa=leer('paises.geojson');
const geoMexico=leer('mexico/WEB_mexico_limites_32_estados_inegi_ligero.geojson');
const mex=crearObservatorioMexico(
    leer('mexico/WEB_mexico_ficha_32_estados.json'),
    leer('mexico/WEB_mexico_serie_estado_anio.json'),
    leer('mexico/WEB_mexico_conafor_estado_anio.json'),
    leer('mexico/WEB_mexico_conafor_estado_anio_causa.json'),
    leer('mexico/WEB_mexico_declaratorias_desastre_estado_anio_tipo.json'),
    leer('mexico/WEB_mexico_declaratorias_emergencia_estado_anio_tipo.json')
);
assert.equal(fichas.length,224);assert.equal(anuales.length,4313);assert.equal(tipos.length,7919);
assert.equal(fichas.reduce((s,r)=>s+r.total_desastres,0),13739);
assert.equal(anuales.reduce((s,r)=>s+r.total_desastres,0),13739);
assert.equal(tipos.reduce((s,r)=>s+r.total_desastres,0),13739);
assert.equal(geoMexico.features.length,32);
assert.equal(new Set(geoMexico.features.map(f=>f.properties.cve_ent_2d)).size,32);
for(const f of geoMexico.features)assert(mex.estados.has(claveInegi(f.properties.cve_ent_2d)));
for(const iso of ['MEX','USA','JPN']){
    const original=fichas.find(x=>x.iso===iso);
    assert(mapa.features.some(f=>f.properties.iso===iso));
    const reportado=mundo.resumirPais(iso,1990,2025,'todos','reportado');
    const conRf=mundo.resumirPais(iso,1990,2025,'todos','rf');
    assert.equal(reportado.desastres_registrados,original.total_desastres);
    assert.equal(conRf.desastres_registrados,original.total_desastres);
    assert.equal(reportado.afectados_reportados,original.personas_afectadas_reportadas);
    assert.equal(conRf.afectados_reportados,original.afectados_con_rf_experimental);
    assert.equal(conRf.fallecidos_reportados,original.fallecidos_con_rf_experimental);
    assert.equal(conRf.danios_reportados_miles_usd,reportado.danios_reportados_miles_usd);
    assert(conRf.impactos.afectados_reportados.disponibles>=reportado.impactos.afectados_reportados.disponibles);
    assert.equal(mundo.distribucionTipos(iso,1990,2025).reduce((s,r)=>s+r.valor,0),reportado.desastres_registrados);
    const solo2019=mundo.resumirPais(iso,2019,2019,'todos','reportado');
    assert.equal(solo2019.desastres_registrados,anuales.filter(x=>x.iso===iso&&x.anio_inicio===2019).reduce((s,r)=>s+r.total_desastres,0));
    const tipo=mundo.distribucionTipos(iso,1990,2025)[0]?.nombre;
    const filtrado=mundo.resumirPais(iso,2000,2020,tipo,'rf');
    assert.equal(filtrado.desastres_registrados,tipos.filter(x=>x.iso===iso&&x.tipo_desastre===tipo&&x.anio_inicio>=2000&&x.anio_inicio<=2020).reduce((s,r)=>s+r.total_desastres,0));
    const serie=mundo.serieTemporal(iso,2000,2020,tipo,'rf','afectados_reportados');
    assert.equal(serie.length,21);
    console.log(`PAÍS ${iso}: ${reportado.desastres_registrados} desastres; afectados reportados ${reportado.afectados_reportados}; RF combinado ${conRf.afectados_reportados}. OK`);
}
for(const clave of ['01','09','15']){
    const f=mex.estados.get(clave);
    const datos=mex.estado(clave,2012,2025);
    const delEstado=leer('mexico/WEB_mexico_conafor_estado_anio.json').filter(x=>claveInegi(x.cve_ent)===clave);
    assert.equal(datos.nombre,f.estado);
    assert.equal(datos.poblacion_inegi_2020,f.poblacion_inegi_2020);
    assert.equal(datos.incendios,delEstado.reduce((s,r)=>s+r.registros_incendios,0));
    assert(Math.abs(datos.hectareas-delEstado.reduce((s,r)=>s+r.hectareas_reportadas,0))<0.01);
    assert.equal(datos.declaratoriasDesastre,f.declaratorias_desastre_en_fuente);
    assert.equal(datos.declaratoriasEmergencia,f.declaratorias_emergencia_en_fuente);
    assert.equal(mex.estado(clave,1990,2000).incendios,null);
    const par=mex.estado(clave,2020,2021);
    assert.equal(par.incendios,delEstado.filter(r=>r.anio>=2020&&r.anio<=2021).reduce((s,r)=>s+r.registros_incendios,0));
    console.log(`ESTADO ${clave} ${datos.nombre}: ${datos.incendios} incendios; ${datos.hectareas} ha; declaratorias desastre ${datos.declaratoriasDesastre}, emergencia ${datos.declaratoriasEmergencia}. OK`);
}
assert.equal(mundo.resumirPais('SAH',1990,2025),null);
assert.equal(mex.estado('00',1990,2025),null);
console.log('VALIDACIÓN FINAL: integridad y consultas de 3 países + 3 estados correctas.');
