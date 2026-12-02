/** Panel original reutilizado para mostrar datos mundiales y estatales. */
import { formato } from './datos.js';
const panel = document.getElementById('panel');
function agregar(etiqueta, valor) {
    const fila = document.createElement('div'); fila.className = 'dato';
    const titulo = document.createElement('b');titulo.textContent=etiqueta;
    const cifra = document.createElement('span');cifra.textContent=valor;
    fila.append(titulo,cifra);panel.append(fila);
}
function parrafo(texto,clase='nota-panel') {
    const p=document.createElement('p');p.className=clase;p.textContent=texto;panel.append(p);
}
function titulo(texto){
    const h=document.createElement('h2');h.textContent=texto;panel.append(h);
}
export function mostrarPais(iso,nombre,datos,filtros={desde:1990,hasta:2025}) {
    panel.replaceChildren();
    titulo(`${datos?.pais || nombre} (${iso})`);
    parrafo(`Periodo: ${filtros.desde}–${filtros.hasta} · ${filtros.modo === 'rf' ? 'Reportado + RF experimental' : 'Solo datos reportados'}`,'subtitulo-panel');
    if (filtros.tipo && filtros.tipo!=='todos') parrafo(`Tipo: ${filtros.nombreTipo}`,'subtitulo-panel');
    if (!datos) {
        parrafo('Sin registros EM-DAT asociados a este código ISO alfa-3. No significa que jamás ocurrieron desastres.');
        return;
    }
    agregar('Registros de desastres (EM-DAT)',formato(datos.desastres_registrados));
    for (const [etiqueta,clave] of [['Población','poblacion'],['PIB (USD corrientes)','pib'],['Superficie (km²)','superficie_km2']]) {
        const d=datos[clave];
        agregar(etiqueta,`${formato(d?.valor)}${d?.anio ? ` · ${d.anio}` : ''}`);
    }
    if(datos.desastres_registrados===0) parrafo('No hay registros en EM-DAT para este país, tipo e intervalo.');
}
export function mostrarDivision(pais,division,filtros,datos) {
    panel.replaceChildren();
    titulo(datos?.nombre || division.nombre);
    parrafo(`México · INEGI ${division.id} · ${filtros.desde}–${filtros.hasta}`,'subtitulo-panel');
    if(!datos){parrafo('No existe una ficha estatal vinculada a esta clave INEGI.');return;}
    agregar('Población (Censo INEGI 2020)',formato(datos.poblacion_inegi_2020));
    agregar('Incendios forestales CONAFOR',formato(datos.incendios));
    agregar('Superficie afectada (hectáreas)',formato(datos.hectareas));
    agregar('Registros de incendio con superficie',formato(datos.superficieRegistros));
    agregar('Declaratorias de desastre (en fuentes)',formato(datos.declaratoriasDesastre));
    agregar('Declaratorias de emergencia (en fuentes)',formato(datos.declaratoriasEmergencia));
    parrafo('CONAFOR: serie disponible 2012–2025. Población fija del Censo 2020. Las declaratorias son registros administrativos y no se suman como eventos EM-DAT.');
    if (datos.incendios===null) parrafo('Sin observaciones estatales CONAFOR para el intervalo seleccionado (no se interpreta como cero incendios).');
}
