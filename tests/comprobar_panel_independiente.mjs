import fs from 'node:fs';
import assert from 'node:assert/strict';
import {crearObservatorioMundial, crearObservatorioMexico, claveInegi} from '../js/observatorio-datos.js';
const raiz = new URL('../data/',import.meta.url);
const leer = ruta => JSON.parse(fs.readFileSync(new URL(ruta,raiz),'utf8'));
const paises = leer('mundo/WEB_mundo_pais_enriquecido_CON_RF.json');
const anuales = leer('mundo/WEB_mundo_pais_anio_enriquecido_CON_RF.json');
const tipos = leer('mundo/WEB_mundo_pais_anio_tipo_enriquecido_CON_RF.json');
const mundo = crearObservatorioMundial(paises,anuales,tipos);
assert.equal(mundo.paises.size,224);
const globalAntes = mundo.resumirPais('MEX',1990,2025,'todos','reportado').desastres_registrados;
const nacionalDetalle = mundo.resumirPais('MEX',2000,2010,'Inundación','reportado').desastres_registrados;
assert.equal(globalAntes,235);
assert.equal(nacionalDetalle,25);
assert.equal(mundo.resumirPais('MEX',1990,2025,'todos','reportado').desastres_registrados,globalAntes);
for(const iso of ['USA','BRA','JPN']) {
  assert.ok(mundo.paises.has(iso));
  assert.equal(mundo.serieTemporal(iso,2001,2005,'todos','reportado','desastres_registrados').length,5);
  assert.ok(Array.isArray(mundo.distribucionTipos(iso,2000,2010)));
}
const f = leer('mexico/WEB_mexico_ficha_32_estados.json');
const serie = leer('mexico/WEB_mexico_serie_estado_anio.json');
const incendios=leer('mexico/WEB_mexico_conafor_estado_anio.json');
const causas=leer('mexico/WEB_mexico_conafor_estado_anio_causa.json');
const desastres=leer('mexico/WEB_mexico_declaratorias_desastre_estado_anio_tipo.json');
const emergencias=leer('mexico/WEB_mexico_declaratorias_emergencia_estado_anio_tipo.json');
const mx=crearObservatorioMexico(f,serie,incendios,causas,desastres,emergencias);
assert.equal(mx.estados.size,32);
let disponibles=0;
for(const [id] of mx.estados){
  const ficha=mx.estado(id,2015,2020);
  assert.ok(ficha?.nombre);
  if(typeof mx.valorFiltrado(ficha,'incendios','todos',2015,2020)==='number') disponibles++;
}
assert.equal(disponibles,32);
assert.equal(claveInegi(16),'16');
console.log(`VALIDACIÓN OK: ${mundo.paises.size} fichas nacionales, ${mx.estados.size} estados; filtros detallados independientes por cálculo.`);
