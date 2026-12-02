/** Comprueba que el filtro estatal no mezcla fuentes, periodos ni subtipos. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {crearObservatorioMexico} from '../js/observatorio-datos.js';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../data/mexico');
const leer=n=>JSON.parse(readFileSync(path.join(base,n),'utf8'));
const modelo=crearObservatorioMexico(
    leer('WEB_mexico_ficha_32_estados.json'),
    leer('WEB_mexico_serie_estado_anio.json'),
    leer('WEB_mexico_conafor_estado_anio.json'),
    leer('WEB_mexico_conafor_estado_anio_causa.json'),
    leer('WEB_mexico_declaratorias_desastre_estado_anio_tipo.json'),
    leer('WEB_mexico_declaratorias_emergencia_estado_anio_tipo.json'));
assert.equal(modelo.estados.size,32);
const tipos=['Geológico','Hidrometeorológico','Incendio Forestal'];
let casos=0;
for(const cve of modelo.estados.keys()){
    const ficha=modelo.estado(cve,2019,2023);
    for(const tipo of tipos){
        for(const indicador of ['declaratoriasDesastre','declaratoriasEmergencia']){
            const filas=indicador==='declaratoriasDesastre'?ficha.desastres:ficha.emergencias;
            const previsto=filas.filter(r=>r.tipo_fenomeno===tipo).reduce((a,r)=>a+r.registros_declaratorias,0);
            const calculado=modelo.valorFiltrado(ficha,indicador,tipo,2019,2023);
            assert.equal(calculado,previsto,`${cve} ${indicador} ${tipo}`);
            const serie=modelo.serieFiltrada(ficha,2019,2023,indicador,tipo);
            assert.equal(serie.length,5);
            assert.equal(serie.reduce((a,p)=>a+(p.valor??0),0),previsto);
            casos++;
        }
    }
    assert.equal(modelo.valorFiltrado(ficha,'incendios','todos',2019,2023),ficha.incendios);
    assert.equal(modelo.valorFiltrado(ficha,'hectareas','todos',2019,2023),ficha.hectareas);
}
assert.equal(modelo.valorFiltrado(modelo.estado('30',1990,2000),'incendios','todos',1990,2000),null);
assert.equal(modelo.valorFiltrado(modelo.estado('30',1990,2000),'declaratoriasDesastre','todos',1990,2000),null);
console.log(`Filtros estatales: ${casos} combinaciones por estado, indicador y fenómeno correctas.`);
