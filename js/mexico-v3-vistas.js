/**
 * Visualización de datos estatales V3, sin modificar el visor mundial.
 * Un solo filtro de fuente evita mezclar unidades de análisis incompatibles.
 */
import { formato } from './datos.js';
import { graficaLinea, graficaBarras } from './graficas.js?v=mx3-v2-ejes';

export const FUENTES_V3 = {
    CENAPRED: {nombre:'CENAPRED · impactos documentados',unidad:'registros de impacto documentado',cobertura:'2000–2024'},
    SSN: {nombre:'SSN · sismos instrumentales',unidad:'sismos con epicentro estatal',cobertura:'1990–2025'},
    CONAGUA: {nombre:'CONAGUA · semáforo de sequía',unidad:'observaciones municipio-fecha',cobertura:'2003–2022'},
    CONAFOR: {nombre:'CONAFOR · incendios forestales',unidad:'incendios registrados',cobertura:'2012–2025'},
    DECLARATORIA_DESASTRE: {nombre:'Declaratorias de desastre',unidad:'declaratorias administrativas',cobertura:'según archivo entregado'},
    DECLARATORIA_EMERGENCIA: {nombre:'Declaratorias de emergencia',unidad:'declaratorias administrativas',cobertura:'según archivo entregado'}
};

const el = (tag, clase='', valor) => {const x=document.createElement(tag);if(clase)x.className=clase;if(valor!==undefined)x.textContent=valor;return x;};
const numero = v => typeof v==='number' && Number.isFinite(v);
const sumaConocida = (filas,campo) => {
    const valores=filas.map(r=>r[campo]).filter(numero);
    return valores.length ? valores.reduce((a,b)=>a+b,0) : null;
};
export function tiposV3(modelo,fuente) {
    return [...new Set(modelo.serie.filter(x=>x.fuente===fuente).map(x=>x.tipo_desastre))].sort((a,b)=>a.localeCompare(b,'es'));
}
export function valorV3(modelo,clave,filtros) {
    return modelo.consultarEstado(clave,filtros).filas.reduce((s,x)=>s+Number(x.conteo||0),0);
}
function tarjeta(contenedor,titulo,valor,unidad='') {
    const c=el('div','mx3-tarjeta');c.append(el('span','',titulo),el('strong','',valor==null?'Datos no disponibles':formato(valor)));
    if(unidad)c.append(el('span','',unidad));contenedor.append(c);
}
/** Reemplaza solo el CONTENIDO analítico del estado, no el panel territorial. */
export function presentarAnalisisV3(modelo,clave,filtros) {
    const destino=document.getElementById('analisis-pais');
    const resultado=modelo.consultarEstado(clave,filtros);
    const fuente=FUENTES_V3[filtros.fuente];
    destino.hidden=false;destino.replaceChildren();
    const encabezado=el('section','seccion-grafica');
    encabezado.append(el('h3','',`Análisis de ${resultado.estado} · ${fuente.nombre}`));
    encabezado.append(el('p','mx3-sub',`${filtros.anioInicio}–${filtros.anioFin} · ${filtros.tipo||'Todos los tipos'} · ${fuente.unidad} · cobertura de fuente: ${fuente.cobertura}`));
    destino.append(encabezado);
    const filas=resultado.filas;
    const total=filas.reduce((s,x)=>s+Number(x.conteo||0),0);
    const tarjetas=el('div','mx3-tarjetas');
    tarjeta(tarjetas,'Registros de la fuente seleccionada',total,fuente.unidad);
    if(filtros.fuente==='CENAPRED'){
        tarjeta(tarjetas,'Personas afectadas reportadas',sumaConocida(filas,'personas_afectadas_reportadas'),'personas · valores conocidos');
        tarjeta(tarjetas,'Fallecidos reportados',sumaConocida(filas,'personas_fallecidas_reportadas'),'personas · valores conocidos');
        tarjeta(tarjetas,'Daños económicos reportados',sumaConocida(filas,'danos_millones_mxn_nominales'),'millones MXN nominales');
    } else if(filtros.fuente==='CONAFOR') {
        tarjeta(tarjetas,'Superficie afectada reportada',sumaConocida(filas,'hectareas_reportadas'),'hectáreas · solo valores conocidos');
    }
    destino.append(tarjetas);
    const temporal=el('section','seccion-grafica');temporal.append(el('h3','','Evolución anual'));
    const serie=[];
    for(let anio=filtros.anioInicio;anio<=filtros.anioFin;anio++){
        const registros=filas.filter(x=>Number(x.anio)===anio);
        // Los años fuera de cobertura no se presentan como 0.
        const cobertura={CENAPRED:[2000,2024],SSN:[1990,2025],CONAGUA:[2003,2022],CONAFOR:[2012,2025]}[filtros.fuente];
        const cubierto=!cobertura||(anio>=cobertura[0]&&anio<=cobertura[1]);
        serie.push({anio,valor:cubierto?registros.reduce((s,x)=>s+Number(x.conteo||0),0):null});
    }
    graficaLinea(serie,temporal,'Serie anual',fuente.unidad);destino.append(temporal);

    // Recuperamos la segunda gráfica CONAFOR de la versión anterior:
    // superficie afectada POR AÑO (hectáreas), no el número de incendios.
    // Se emplean solo las filas ya filtradas por estado, año, fuente y tipo.
    if (filtros.fuente === 'CONAFOR') {
        const superficie = el('section','seccion-grafica');
        superficie.append(el('h3','','Superficie afectada por año'));
        const serieHectareas = [];
        for (let anio=filtros.anioInicio; anio<=filtros.anioFin; anio++) {
            const delAnio=filas.filter(x=>Number(x.anio)===anio);
            // Fuera de cobertura o sin valor publicado: no dibujar ceros ficticios.
            const valores=delAnio.map(x=>x.hectareas_reportadas).filter(numero);
            serieHectareas.push({anio, valor: (anio<2012 || anio>2025 || valores.length===0)
                ? null : valores.reduce((a,b)=>a+b,0)});
        }
        graficaLinea(serieHectareas,superficie,'Superficie afectada por año','hectáreas');
        destino.append(superficie);
    }
    const distribucion=el('section','seccion-grafica');distribucion.append(el('h3','','Distribución por tipo de fenómeno'));
    const mapa=new Map();for(const r of filas)mapa.set(r.tipo_desastre,(mapa.get(r.tipo_desastre)||0)+Number(r.conteo||0));
    graficaBarras([...mapa].map(([nombre,valor])=>({nombre,valor})).sort((a,b)=>b.valor-a.valor),distribucion,fuente.unidad);
    destino.append(distribucion);
    const notas={
      CENAPRED:'Los registros representan impactos documentados y no necesariamente eventos únicos. Daños en MXN nominales; ceros y faltantes conservan el significado de la fuente.',
      SSN:'Sismos instrumentales con epicentro verificado dentro del estado; no implican necesariamente daños. Los sismos mar adentro no se asignan automáticamente.',
      CONAGUA:'Observaciones municipio-fecha del semáforo original de sequía, no eventos individuales ni categorías D0–D4.',
      CONAFOR:'Incendios forestales y superficie reportada de CONAFOR, sin mezclarlos con otras fuentes.',
      DECLARATORIA_DESASTRE:'Declaratorias administrativas; no equivalen necesariamente a eventos físicos únicos.',
      DECLARATORIA_EMERGENCIA:'Declaratorias administrativas de emergencia; no equivalen necesariamente a eventos físicos únicos.'
    };
    destino.append(el('p','mx3-sub',notas[filtros.fuente]));
    // Archivos grandes solo se descargan cuando el usuario pide detalle.
    if(filtros.fuente==='SSN') {
        const cargar=el('button','btn-secundario','Consultar epicentros registrados del estado');
        const detalle=el('div','mx3-sub');
        cargar.addEventListener('click',async()=>{
            cargar.disabled=true;detalle.textContent='Cargando puntos del SSN…';
            try {
                const puntos=await modelo.cargarSismosEstado(clave);
                const dentro=puntos.filter(x=>Number(x.fecha.slice(0,4))>=filtros.anioInicio&&Number(x.fecha.slice(0,4))<=filtros.anioFin);
                detalle.textContent=`${formato(dentro.length)} puntos instrumentales dentro del estado en ${filtros.anioInicio}–${filtros.anioFin}. Sin asignar epicentros marítimos. `+
                  (dentro.length?`Ejemplo: ${dentro[0].fecha}, magnitud ${dentro[0].magnitud}.`:'Sin puntos en el periodo.');
            } catch(err) {detalle.textContent=`No se pudo cargar el detalle: ${err.message}`;}
            finally {cargar.disabled=false;}
        });
        destino.append(cargar,detalle);
    }
    if(filtros.fuente==='CONAGUA') {
        const cargar=el('button','btn-secundario','Consultar series municipales de sequía');
        const detalle=el('div','mx3-sub');
        cargar.addEventListener('click',async()=>{
            cargar.disabled=true;detalle.textContent='Cargando series municipales de CONAGUA…';
            try {
                const datos=await modelo.cargarSemaforoEstado(clave);
                detalle.replaceChildren();
                const sel=el('select');sel.setAttribute('aria-label','Municipio de CONAGUA');
                for(const mun of datos.municipios){const opt=new Option(mun.municipio,mun.cvegeo_municipio);sel.add(opt);}
                const descripcion=el('p','mx3-sub');
                const pintar=async()=>{
                    const d=await modelo.serieMunicipioSequia(clave,sel.value);
                    const corte=d.observaciones.filter(x=>Number(String(x.fecha).slice(0,4))>=filtros.anioInicio&&Number(String(x.fecha).slice(0,4))<=filtros.anioFin);
                    descripcion.textContent=`${d.municipio}: ${formato(corte.length)} observaciones municipio-fecha para el periodo. `+
                      'Categorías del semáforo original; no equivalen a D0–D4.';
                };
                sel.addEventListener('change',()=>pintar().catch(e=>{descripcion.textContent=e.message;}));
                detalle.append(sel,descripcion);await pintar();
            } catch(err) {detalle.textContent=`No se pudo cargar el detalle: ${err.message}`;}
            finally {cargar.disabled=false;}
        });
        destino.append(cargar,detalle);
    }
    return resultado;
}
