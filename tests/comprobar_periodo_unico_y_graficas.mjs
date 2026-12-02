import assert from 'node:assert/strict';
import fs from 'node:fs';
import {crearObservatorioMexico} from '../js/observatorio-datos.js';
const leer = ruta => JSON.parse(fs.readFileSync(new URL('../data/mexico/'+ruta,import.meta.url),'utf8'));
const m=crearObservatorioMexico(
    leer('WEB_mexico_ficha_32_estados.json'),
    leer('WEB_mexico_serie_estado_anio.json'),
    leer('WEB_mexico_conafor_estado_anio.json'),
    leer('WEB_mexico_conafor_estado_anio_causa.json'),
    leer('WEB_mexico_declaratorias_desastre_estado_anio_tipo.json'),
    leer('WEB_mexico_declaratorias_emergencia_estado_anio_tipo.json')
);
const iso='30'; // Veracruz; clave de INEGI que ya existe en el proyecto.
for (const [desde,hasta] of [[2012,2025],[2015,2020],[2000,2010]]) {
  const dato=m.estado(iso,desde,hasta);
  for (const clave of ['incendios','hectareas','declaratoriasDesastre','declaratoriasEmergencia']) {
    const serie=m.serieFiltrada(dato,desde,hasta,clave,'todos');
    assert.equal(serie.length,hasta-desde+1);
    const valor=m.valorFiltrado(dato,clave,'todos',desde,hasta);
    if (valor!==null) assert.ok(Number.isFinite(valor));
  }
}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const mapa=fs.readFileSync(new URL('../js/mapa.js',import.meta.url),'utf8');
const graficas=fs.readFileSync(new URL('../js/graficas.js',import.meta.url),'utf8');
assert.ok(!html.includes('id="detalle-desde"') && !html.includes('id="detalle-hasta"'));
assert.ok(mapa.includes('const {desde,hasta} = configuracion;'));
assert.ok(mapa.includes('actualizarColoresEstatales();'));
assert.ok(graficas.includes('Evolución anual ·'));
assert.ok(graficas.includes('Comparación entre estados de México'));
assert.ok(graficas.includes('Causas de incendios forestales (CONAFOR)'));
assert.ok(graficas.includes('Distribución por tipo ·'));
console.log('OK: un solo periodo, controles estatales separados y visualizaciones estatales presentes.');
