/**
 * Se conserva el sistema SVG de la Actividad 5 y las barras CSS.
 * Alimentado exclusivamente por los productos web ya procesados.
 */
import { formato } from './datos.js';
const METRICAS = {
    desastres_registrados: ['Registros de desastres','registros'],
    fallecidos_reportados: ['Personas fallecidas','personas'],
    afectados_reportados: ['Personas afectadas','personas'],
    danios_reportados_miles_usd: ['Daños económicos reportados','miles USD']
};
const vista=document.getElementById('analisis-pais');
let metrica='desastres_registrados';
function elemento(tag,clase='',texto) {
    const e=document.createElement(tag);
    if(clase)e.className=clase;
    if(texto!==undefined)e.textContent=texto;
    return e;
}
export function graficaLinea(puntos,destino,titulo,unidad) {
    const validos=puntos.filter(p=>typeof p.valor==='number' && Number.isFinite(p.valor));
    if(!validos.length){destino.append(elemento('p','sin-grafica','Sin datos disponibles para este indicador y periodo.'));return;}
    const NS='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(NS,'svg');
    const W=720,H=305,izq=68,der=23,arriba=26,abajo=42;
    svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label',`${titulo} por año`);
    svg.classList.add('grafica-svg');
    const info=elemento('div','info-punto','Pasa el cursor o selecciona un punto para consultar su cobertura.');
    info.setAttribute('aria-live','polite');
    // Escala vertical con incrementos legibles y SIN etiquetas repetidas.
    // Para conteos enteros pequeños (ej. máximo 1), solo se trazan 0 y 1.
    // Para métricas decimales se conservan los decimales necesarios.
    const maxDato=Math.max(0,...validos.map(p=>p.valor));
    const todosEnteros=validos.every(p=>Number.isInteger(p.valor));
    const pasoAgradable=(objetivo)=>{
        const magnitud=10**Math.floor(Math.log10(objetivo));
        const fraccion=objetivo/magnitud;
        return (fraccion<=1?1:fraccion<=2?2:fraccion<=5?5:10)*magnitud;
    };
    const paso=todosEnteros
        ? Math.max(1,pasoAgradable(Math.max(1,maxDato)/4))
        : pasoAgradable(Math.max(maxDato,0.0001)/4);
    const max=Math.max(paso,Math.ceil(maxDato/paso)*paso);
    const minYear=puntos[0].anio,maxYear=puntos.at(-1).anio;
    const x=a=>izq+(a-minYear)*(W-izq-der)/Math.max(1,maxYear-minYear);
    const y=v=>H-abajo-(v/max)*(H-arriba-abajo);
    const add=(tag,attrs={})=>{
        const n=document.createElementNS(NS,tag);
        for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
        svg.append(n);return n;
    };
    const decimales=paso>=1?0:Math.min(6,Math.ceil(-Math.log10(paso))+1);
    const formatearEje=v=>new Intl.NumberFormat('es-MX',{
        maximumFractionDigits:decimales
    }).format(v);
    for(let i=0;i<=Math.round(max/paso);i++){
        const v=i*paso,yy=y(v);
        add('line',{x1:izq,x2:W-der,y1:yy,y2:yy,class:'eje-guia'});
        add('text',{x:izq-9,y:yy+4,'text-anchor':'end',class:'etiqueta-eje'}).textContent=formatearEje(v);
    }
    for (const a of [...new Set([minYear,Math.round((minYear+maxYear)/2),maxYear])])
        add('text',{x:x(a),y:H-9,'text-anchor':'middle',class:'etiqueta-eje'}).textContent=a;
    // Los huecos de cobertura rompen la línea (no se interpola un valor faltante).
    let segmento=[];
    const pintar=()=>{
        if(!segmento.length)return;
        add('path',{d:segmento.map((p,i)=>`${i?'L':'M'}${x(p.anio)},${y(p.valor)}`).join(' '),class:'linea-tendencia'});
        segmento=[];
    };
    for(const p of puntos){if(p.valor===null)pintar();else segmento.push(p);}
    pintar();
    const guia=add('line',{class:'guia-cursor',y1:arriba,y2:H-abajo,visibility:'hidden'});
    const punto=add('circle',{class:'punto-activo',r:6,visibility:'hidden'});
    function mostrar(p){
        guia.setAttribute('x1',x(p.anio));guia.setAttribute('x2',x(p.anio));guia.setAttribute('visibility','visible');
        punto.setAttribute('cx',x(p.anio));punto.setAttribute('cy',y(p.valor));punto.setAttribute('visibility','visible');
        const cobertura=p.cobertura===null||p.cobertura===undefined?'':` · ${p.cobertura}/${p.total ?? '?'} con dato`;
        const rf=p.estimado?` · RF experimental: ${p.estimaciones} registro(s) estimado(s)`:'';
        info.textContent=`${p.anio}: ${formato(p.valor)} ${unidad}${cobertura}${rf}`;
    }
    for(const p of validos){
        const c=add('circle',{cx:x(p.anio),cy:y(p.valor),r:7,
            class:p.estimado?'punto-interactivo punto-experimental':'punto-interactivo',
            tabindex:0,role:'button','aria-label':`${p.anio}: ${formato(p.valor)} ${unidad}`});
        c.addEventListener('pointerenter',()=>mostrar(p));
        c.addEventListener('focus',()=>mostrar(p));
        c.addEventListener('click',()=>mostrar(p));
    }
    svg.addEventListener('pointermove',ev=>{
        const rect=svg.getBoundingClientRect();
        const cx=(ev.clientX-rect.left)*W/rect.width;
        mostrar(validos.reduce((a,b)=>Math.abs(x(b.anio)-cx)<Math.abs(x(a.anio)-cx)?b:a));
    });
    svg.addEventListener('pointerleave',()=>{
        guia.setAttribute('visibility','hidden');punto.setAttribute('visibility','hidden');
        info.textContent='Pasa el cursor o selecciona un punto para consultar su cobertura.';
    });
    destino.append(svg,info);
}
export function graficaBarras(datos,destino,unidad='registros') {
    if(!datos.length){destino.append(elemento('p','sin-grafica','Sin registros disponibles para esta distribución y periodo.'));return;}
    const max=Math.max(1,...datos.map(x=>x.valor));
    for(const item of datos){
        const fila=elemento('div','barra-tipo');
        const cab=elemento('div','barra-cabecera');
        cab.append(elemento('span','',item.nombre),elemento('strong','',formato(item.valor)));
        const pista=elemento('div','barra-pista');const barra=elemento('div','barra-relleno');
        barra.style.width=`${100*item.valor/max}%`;
        pista.append(barra);fila.append(cab,pista);
        fila.title=`${item.nombre}: ${formato(item.valor)} ${unidad}`;
        destino.append(fila);
    }
}
function impactoTarjeta(parent,etiqueta,dato) {
    const tarjeta=elemento('div','impacto-tarjeta');
    tarjeta.append(elemento('span','impacto-etiqueta',etiqueta),elemento('strong','impacto-numero',formato(dato?.valor)));
    if(dato){
        tarjeta.append(elemento('small','impacto-cobertura',`${formato(dato.disponibles)}/${formato(dato.total)} registros con dato (${dato.total?Math.round(100*dato.disponibles/dato.total):0}%)`));
        if(dato.experimental) tarjeta.append(elemento('small','marca-experimental',`RF experimental: ${formato(dato.estimados)} estimaciones; ${formato(dato.reportados)} reportados`));
        if(!dato.admiteRf) tarjeta.append(elemento('small','impacto-cobertura','Sin imputación RF para este indicador'));
    }
    parent.append(tarjeta);
}
export function actualizarAnalisis(iso,nombre,config,resumen,modelo) {
    vista.hidden=false;vista.replaceChildren();
    const impactos=elemento('section','impactos-seccion');
    impactos.append(elemento('h3','',config.modo==='rf'?'Indicadores reportados y RF experimental':'Indicadores de impacto reportado'));
    const tarjetas=elemento('div','impactos-grid');
    for(const [clave,etiqueta] of [['fallecidos_reportados','Fallecidos'],['afectados_reportados','Personas afectadas'],['danios_reportados_miles_usd','Daños (miles USD)']])
        impactoTarjeta(tarjetas,etiqueta,resumen?.impactos?.[clave]);
    impactos.append(tarjetas);
    vista.append(impactos);
    if(!resumen)return;
    const temporal=elemento('section','seccion-grafica');
    temporal.append(elemento('h3','','Evolución anual de desastres e impactos'));
    const l=elemento('label','etiqueta-grafica','Indicador de la gráfica');
    const selector=elemento('select','selector-grafica');
    for(const [clave,[etiqueta]] of Object.entries(METRICAS)){
        const op=elemento('option','',etiqueta);op.value=clave;selector.append(op);
    }
    selector.value=metrica;l.append(selector);temporal.append(l);
    const grafica=elemento('div','contenedor-grafica');temporal.append(grafica);
    const pintar=()=>{
        metrica=selector.value;grafica.replaceChildren();
        const [tit,uni]=METRICAS[metrica];
        graficaLinea(modelo.serieTemporal(iso,config.desde,config.hasta,config.tipo,config.modo,metrica),grafica,tit,uni);
        if(config.modo==='rf'&&['afectados_reportados','fallecidos_reportados'].includes(metrica))
            grafica.append(elemento('p','nota-panel','Puntos con borde morado: contienen estimaciones RF experimentales.'));
    };
    selector.addEventListener('change',pintar);pintar();vista.append(temporal);
    const t=elemento('section','seccion-grafica');t.append(elemento('h3','','Distribución por tipo de desastre (EM-DAT)'));
    graficaBarras(modelo.distribucionTipos(iso,config.desde,config.hasta,config.tipo),t);
    vista.append(t);
}
export function actualizarAnalisisEstado(datos,config,modelo) {
    vista.hidden=false;vista.replaceChildren();
    if(!datos){vista.append(elemento('p','sin-grafica','Sin observaciones estatales vinculadas a la clave INEGI.'));return;}
    const serie=datos.serie;
    const indices=Array.from({length:config.hasta-config.desde+1},(_,i)=>config.desde+i);
    const porAnio=new Map(serie.map(f=>[f.anio,f]));
    const datosGraficos=(clave)=>indices.map(anio=>{
        const r=porAnio.get(anio);
        return {anio,valor:r?.[clave] ?? null,cobertura:null};
    });
    for(const [clave,tit,unidad] of [
        ['registros_incendios','Incendios forestales por año','incendios'],
        ['hectareas_reportadas','Superficie afectada por año','hectáreas']]) {
        const s=elemento('section','seccion-grafica');s.append(elemento('h3','',tit));
        const graf=elemento('div','contenedor-grafica');
        graficaLinea(datosGraficos(clave),graf,tit,unidad);s.append(graf);vista.append(s);
    }
    const causas=elemento('section','seccion-grafica');causas.append(elemento('h3','','Causas de incendios (CONAFOR)'));
    graficaBarras(modelo.causasPorEstado(datos.clave,config.desde,config.hasta),causas,'incendios');
    vista.append(causas);
    for(const [filas,tit] of [[datos.desastres,'Declaratorias de desastre por fenómeno'],[datos.emergencias,'Declaratorias de emergencia por fenómeno']]) {
        const sec=elemento('section','seccion-grafica');sec.append(elemento('h3','',tit));
        graficaBarras(modelo.declaratoriasPorTipo(filas),sec,'declaratorias');vista.append(sec);
    }
    vista.append(elemento('p','nota-panel','Las fuentes estatales CONAFOR y declaratorias no son el desglose de EM-DAT. El modo RF mundial no se aplica a los estados.'));
}
export function ocultarAnalisis(){vista.hidden=true;vista.replaceChildren();}
