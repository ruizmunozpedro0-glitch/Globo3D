/** Comprueba integridad de la integración V3 sin navegador. */
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Globo3DMexicoV3 } from '../js/globo3d_mexico_v3.js';
globalThis.document = { getElementById(){ return {}; } };
const { tiposV3, valorV3 } = await import('../js/mexico-v3-vistas.js');
const base=new URL('../data/mexico_v3/',import.meta.url);
globalThis.fetch=async url=> {
  try {const raw=await readFile(new URL(url,base),'utf8');return {ok:true,json:async()=>JSON.parse(raw)};}
  catch(e){return {ok:false,status:404};}
};
const modelo=await new Globo3DMexicoV3('./').init();
assert.equal(modelo.estados.size,32);
for(const clave of ['27','20','07']) {
  const consulta=modelo.consultarEstado(clave,{anioInicio:2000,anioFin:2024,fuente:'CENAPRED'});
  assert.equal(consulta.cve_ent_2d,clave);
  assert.ok(consulta.filas.every(x=>x.fuente==='CENAPRED' && x.anio>=2000 && x.anio<=2024));
  const t=tiposV3(modelo,'CENAPRED')[0];
  const c=modelo.consultarEstado(clave,{anioInicio:2000,anioFin:2024,fuente:'CENAPRED',tipo:t});
  assert.ok(c.filas.every(x=>x.tipo_desastre===t));
  assert.ok(valorV3(modelo,clave,{anioInicio:2000,anioFin:2024,fuente:'CENAPRED'})>=0);
}
for(const fuente of ['SSN','CONAGUA','CONAFOR','DECLARATORIA_DESASTRE','DECLARATORIA_EMERGENCIA']) {
  const q=modelo.consultarEstado('27',{anioInicio:1990,anioFin:2025,fuente});
  assert.ok(q.filas.every(x=>x.fuente===fuente));
}
console.log('OK: 32 fichas, 3 estados, filtros por fuente/tipo/años, sin cruces de fuentes.');
