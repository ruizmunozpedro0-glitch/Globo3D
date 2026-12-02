/* ================================================================
   ACTIVIDAD 4 — Globo MapLibre + filtros interactivos
   Se reutilizan Natural Earth y los datasets LIMPIOS de la Actividad 1.
   ================================================================ */

// Módulo oficial MapLibre GL JS: esfera interactiva y capas GeoJSON.
import * as maplibregl from 'https://unpkg.com/maplibre-gl@6.15.0/dist/maplibre-gl.mjs';
import { cargarJSON, formato } from './datos.js';
import { mostrarPais, mostrarDivision } from './panel.js';
import { actualizarAnalisis, actualizarAnalisisEstado, ocultarAnalisis } from './graficas.js?v=mx3-v2-ejes';
import { VARIABLES, prepararControles, leerControles, valorIndicador, prepararTipos } from './filtros.js';
import { crearObservatorioMundial, crearObservatorioMexico, claveInegi } from './observatorio-datos.js';
import { Globo3DMexicoV3 } from './globo3d_mexico_v3.js?v=mx3-v1';
import { FUENTES_V3, tiposV3, valorV3, presentarAnalisisV3 } from './mexico-v3-vistas.js?v=mx3-v2-ejes';

const estado = document.getElementById('estado');
const rangoTexto = document.getElementById('periodo-activo');
const escala = document.getElementById('rangos-leyenda');
const avisoFiltros = document.getElementById('aviso-filtros');
const contenedorPrincipal = document.getElementById('distribucion-principal');
const panelLateral = document.getElementById('panel-lateral');

// Pestaña lateral: contrae o expande el panel sin tocar los valores ni
// los eventos de los filtros globales. La propia pestaña sigue accesible.
const botonFiltrosMovil = document.getElementById('alternar-filtros');
const panelFiltros = document.getElementById('leyenda');

function sincronizarPestanaFiltros(ocultos) {
    botonFiltrosMovil.setAttribute('aria-expanded', String(!ocultos));
    botonFiltrosMovil.setAttribute('aria-label', ocultos
        ? 'Mostrar filtros interactivos' : 'Ocultar filtros interactivos');
    botonFiltrosMovil.title = ocultos ? 'Mostrar filtros' : 'Ocultar filtros';
    botonFiltrosMovil.querySelector('.pestana-flecha').textContent = ocultos ? '❯' : '❮';
    // Evita que el teclado llegue a los controles ocultos, sin destruirlos.
    panelFiltros.inert = ocultos;
    panelFiltros.setAttribute('aria-hidden', String(ocultos));
}

botonFiltrosMovil.addEventListener('click', () => {
    const ocultos = document.body.classList.toggle('filtros-ocultos');
    document.body.classList.toggle('filtros-movil-abiertos', !ocultos);
    sincronizarPestanaFiltros(ocultos);
    // El mapa ya ocupa toda la superficie bajo la leyenda flotante.
    // Solo reajustamos su centrado visual una vez terminada la animación.
});

sincronizarPestanaFiltros(document.body.classList.contains('filtros-ocultos'));
panelFiltros.addEventListener('transitionend', (evento) => {
    if (evento.target === panelFiltros && (evento.propertyName === 'transform' || evento.propertyName === 'max-height')) {
        reajustarGlobo();
    }
});

// Al cambiar columnas, MapLibre debe recalcular el tamaño de su canvas.
// Dos fotogramas permiten terminar primero la distribución CSS.
function reajustarGlobo() {
    requestAnimationFrame(() => {
        map.resize();
        // El filtro ya no flota encima del globo: su espacio está fuera del mapa.
        // Eliminamos solamente el padding compensatorio de la interfaz anterior.
        // No cambiamos centro geográfico, zoom, polígonos ni capas.
        const espacioIzquierdo = 0;
        const actual = map.getPadding();
        if (Math.abs(actual.left - espacioIzquierdo) > 2 || actual.right !== 0) {
            map.setPadding({ left: espacioIzquierdo, right: 0, top: 0, bottom: 0 });
        }
        requestAnimationFrame(() => map.resize());
    });
}

// Transición fluida: panel visible solo si hay país seleccionado.
// Al cerrar esperamos la animación antes de aplicar hidden, para que
// el panel no desaparezca abruptamente al empezar a replegarse.
let temporizadorOcultarPanel = null;
function mostrarPanelContextual(mostrar) {
    panelLateral.setAttribute('aria-hidden', String(!mostrar));
    if (temporizadorOcultarPanel !== null) {
        clearTimeout(temporizadorOcultarPanel);
        temporizadorOcultarPanel = null;
    }
    const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mostrar) {
        if (panelLateral.hidden) {
            panelLateral.hidden = false;
            // Forzamos el estado cerrado como punto de partida de la animación.
            void contenedorPrincipal.offsetWidth;
        }
        contenedorPrincipal.classList.add('con-panel');
    } else {
        contenedorPrincipal.classList.remove('con-panel');
        if (reducirMovimiento) {
            panelLateral.hidden = true;
        } else {
            temporizadorOcultarPanel = setTimeout(() => {
                panelLateral.hidden = true;
                temporizadorOcultarPanel = null;
                reajustarGlobo();
            }, 490);
        }
    }
    reajustarGlobo();
}

// Gris = sin dato; amarillo suave = cero; amarillo → naranja → rojo = intensidad creciente.
const PALETA = ['#8290a6', '#fff7bc', '#ffff66', '#ffda49', '#ffad33', '#f36d21', '#c91b21'];

const colorExpresion = ['match', ['get', 'clase_tematica'],
    0, PALETA[0], 1, PALETA[1], 2, PALETA[2], 3, PALETA[3],
    4, PALETA[4], 5, PALETA[5], 6, PALETA[6], PALETA[0]];

// Los controles de años deben existir incluso mientras MapLibre descarga su estilo.
// Esto evita que el usuario vea selectores vacíos durante la carga.
prepararControles();

// Se usa un mapa vectorial (como en el ejemplo oficial de MapLibre).
const map = new maplibregl.Map({
    container: 'map',
    style: 'https://demotiles.maplibre.org/style.json',
    center: [0, 0],
    zoom: 1.55,
    minZoom: 0,
    pitch: 0,
    maxPitch: 0,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false
});

// Sin inclinación: evita que el globo se ladee al arrastrarlo.
// El arrastre normal y el zoom siguen habilitados.
map.on('style.load', () => {
    map.setProjection({ type: 'globe' });
});
map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');
window.addEventListener('resize', reajustarGlobo);
// Reajusta el centro visual cuando la animación de columnas ha terminado.
contenedorPrincipal.addEventListener('transitionend', (evento) => {
    if (evento.target === contenedorPrincipal && evento.propertyName === 'grid-template-columns') {
        reajustarGlobo();
    }
});
// Observa los cambios de tamaño del mapa durante la animación de columnas.
// MapLibre recalcula su canvas en cada fotograma sin modificar el zoom.
let reajustePendiente = false;
const observadorMapa = new ResizeObserver(() => {
    if (reajustePendiente) return;
    reajustePendiente = true;
    requestAnimationFrame(() => {
        reajustePendiente = false;
        map.resize();
    });
});
observadorMapa.observe(map.getContainer());


// Botón independiente para recuperar el centro y tamaño del globo.
document.getElementById('centrar-globo').addEventListener('click', () => {
    map.flyTo({ center: [0, 0], zoom: 1.55, bearing: 0, pitch: 0, duration: 900 });
});
document.getElementById('mexico').addEventListener('click', () => {
    map.flyTo({ center: [-102, 24], zoom: 2.1, pitch: 0, duration: 1400 });
});

// Los cuantiles se calculan únicamente con valores positivos de países
// visibles en Natural Earth, dentro del periodo seleccionado.
function cortesPara(paises, resumen, variable) {
    const valores = paises.features.map(f => valorIndicador(resumen[f.properties.iso], variable))
        .filter(n => typeof n === 'number' && Number.isFinite(n) && n > 0)
        .sort((a, b) => a - b);
    if (!valores.length) return [0, 0, 0, 0];
    return [0.2, 0.4, 0.6, 0.8]
        .map(q => valores[Math.floor(q * (valores.length - 1))]);
}

function clasePara(valor, cortes) {
    if (typeof valor !== 'number' || !Number.isFinite(valor)) return 0;
    if (valor === 0) return 1;
    return 2 + cortes.filter(c => valor > c).length;
}

function geoJSONConColores(geo, resumen, variable) {
    const cortes = cortesPara(geo, resumen, variable);
    const max = Math.max(1, ...geo.features.map(f => valorIndicador(resumen[f.properties.iso], variable))
        .filter(n => typeof n === 'number' && n > 0));
    const features = geo.features.map(f => {
        const valor = valorIndicador(resumen[f.properties.iso], variable);
        return {
            ...f,
            properties: {
                ...f.properties,
                clase_tematica: clasePara(valor, cortes),
                // Altura simbólica en unidades de la API: NO es una altitud real.
                altura_tematica: typeof valor === 'number' && valor > 0
                    ? 400000 * Math.log1p(valor) / Math.log1p(max) : 0
            }
        };
    });
    return { geojson: { ...geo, features }, cortes };
}

function dibujarLeyenda(cortes, variable, desde, hasta) {
    escala.replaceChildren();
    const f = n => formato(Math.round(n));
    const etiquetas = [
        'Sin dato disponible', 'Cero registrado',
        `Mayor que 0 hasta ${f(cortes[0])}`,
        `Más de ${f(cortes[0])} hasta ${f(cortes[1])}`,
        `Más de ${f(cortes[1])} hasta ${f(cortes[2])}`,
        `Más de ${f(cortes[2])} hasta ${f(cortes[3])}`,
        `Más de ${f(cortes[3])}`
    ];
    etiquetas.forEach((texto, i) => {
        const fila = document.createElement('div');
        fila.className = 'rango';
        const muestra = document.createElement('span');
        muestra.className = 'muestra';
        muestra.style.background = PALETA[i];
        const etiqueta = document.createElement('span');
        etiqueta.textContent = texto;
        fila.append(muestra, etiqueta);
        escala.append(fila);
    });
    document.getElementById('nombre-leyenda').textContent =
        `${VARIABLES[variable].titulo} (${VARIABLES[variable].unidad}) · ${desde}–${hasta}`;
}

map.on('load', async () => {
    try {
        // Conservar Natural Earth y el globo anterior. Los datos enriquecidos
        // YA contienen originales e imputaciones RF combinadas por el productor.
        const [paises, fichas, anuales, porTipo] = await Promise.all([
            cargarJSON('data/paises.geojson'),
            cargarJSON('data/mundo/WEB_mundo_pais_enriquecido_CON_RF.json'),
            cargarJSON('data/mundo/WEB_mundo_pais_anio_enriquecido_CON_RF.json'),
            cargarJSON('data/mundo/WEB_mundo_pais_anio_tipo_enriquecido_CON_RF.json')
        ]);
        const mundo = crearObservatorioMundial(fichas, anuales, porTipo);
        prepararTipos(mundo.catalogoTipos.map(codigo => ({
            codigo, etiqueta:codigo,
            registros:porTipo.filter(r=>r.tipo_desastre===codigo).reduce((s,r)=>s+r.total_desastres,0)
        })));
        const selectorPais = document.getElementById('seleccionar-pais');
        for(const ficha of [...fichas].sort((a,b)=>a.pais.localeCompare(b.pais,'es'))) {
            const opcion=document.createElement('option');
            opcion.value=ficha.iso;opcion.textContent=`${ficha.pais} (${ficha.iso})`;
            selectorPais.append(opcion);
        }
        let seleccion = null;
        let resumen = {};
        let configuracion = { ...leerControles(), modo:'reportado' };

        function presentarPais() {
            if (!seleccion) return;
            mostrarPanelContextual(true);
            mostrarPais(seleccion.iso, seleccion.nombre, resumen[seleccion.iso], configuracion);
            actualizarAnalisis(seleccion.iso, seleccion.nombre, configuracion,
                resumen[seleccion.iso], mundo);
        }

        // México: capa estatal INEGI 32 entidades y productos CONAFOR/FONDEN.
        // Se cargan bajo demanda al entrar a la vista estatal; no al abrir la web.
        const controlNivel = document.getElementById('nivel-territorial');
        const seccionTerritorial = document.getElementById('navegacion-territorial');
        const controlDivision = document.getElementById('seleccionar-division');
        const etiquetaDivision = document.getElementById('etiqueta-division');
        const botonVolver = document.getElementById('volver-pais');
        const botonMundo = document.getElementById('volver-mundo');
        const avisoTerritorial = document.getElementById('aviso-territorial');
        const controlInundacion = document.getElementById('mostrar-inundacion');
        const escalaEstatal = document.getElementById('escala-estatal');
        const indicadorEstatal = document.getElementById('indicador-estatal');
        const rangosEstatales = document.getElementById('rangos-estatales');
        const periodoEstatal = document.getElementById('periodo-estatal');
        const fuenteV3 = document.getElementById('mx3-fuente');
        const tipoV3 = document.getElementById('mx3-tipo');
        const controlesV3 = document.getElementById('mx3-controles');
        const estadoV3 = document.getElementById('mx3-estado');
        let datosMexico = null;
        let cargaMexico = null;
        let cargaInundacion = null;
        let divisionesActuales = [];
        let divisionElegida = null;
        let revisionTerritorial = 0;
        const geoVacio = { type:'FeatureCollection', features:[] };
        // Las alturas representan intensidad simbólica del indicador seleccionado.
        // Solo se eleva el país activo o la entidad mexicana seleccionada.
        function sincronizarElevacion() {
            const estatal = seleccion?.iso === 'MEX' && controlNivel.value === 'estado';
            map.setFilter('elevacion-tematica', ['==', ['get', 'iso'],
                seleccion && !estatal ? seleccion.iso : '__NINGUNO__']);
            map.setLayoutProperty('elevacion-tematica', 'visibility', seleccion && !estatal ? 'visible' : 'none');
            map.setFilter('elevacion-estatal', ['==', ['get','division_id'],
                estatal && divisionElegida ? divisionElegida.id : '__NINGUNA__']);
            map.setLayoutProperty('elevacion-estatal', 'visibility',
                estatal && divisionElegida ? 'visible' : 'none');
        }
        const botonPais = document.getElementById('nivel-pais-boton');
        const botonEstados = document.getElementById('nivel-estado-boton');
        const fuentesEstatales = document.getElementById('fuentes-estatales');
        const fenomenoEstatal = document.getElementById('fenomeno-estatal');
        const etiquetaFenomenoEstatal = document.getElementById('etiqueta-fenomeno-estatal');
        function sincronizarBotonesNivel() {
            const estatal = controlNivel.value === 'estado';
            botonPais.classList.toggle('nivel-activo', !estatal);
            botonEstados.classList.toggle('nivel-activo', estatal);
            botonPais.setAttribute('aria-pressed', String(!estatal));
            botonEstados.setAttribute('aria-pressed', String(estatal));
        }
        function sincronizarFenomenos() {
            const aplica = ['declaratoriasDesastre','declaratoriasEmergencia'].includes(indicadorEstatal.value);
            fenomenoEstatal.hidden = !aplica;
            etiquetaFenomenoEstatal.hidden = !aplica;
        }


        // Escala INDEPENDIENTE para los 32 estados, con fuentes mexicanas.
        // No se utilizan datos EM-DAT nacionales para pintar entidades.
        function filtrosV3() {
            return { anioInicio:configuracion.desde, anioFin:configuracion.hasta,
                fuente:fuenteV3.value, tipo:tipoV3.value === 'todos' ? null : tipoV3.value };
        }
        function sincronizarTiposV3() {
            if(!datosMexico?.v3) return;
            const legado=fuenteV3.value==='LEGADO';
            tipoV3.hidden=legado;
            document.querySelector('label[for="mx3-tipo"]').hidden=legado;
            if(legado) return;
            const anterior=tipoV3.value;
            // Si la fuente solo registra un fenómeno (CONAFOR), no ofrecer
            // "Todos los tipos": se selecciona directamente su único tipo real.
            const tipos = tiposV3(datosMexico.v3, fuenteV3.value);
            tipoV3.replaceChildren();
            if (tipos.length !== 1) tipoV3.add(new Option('Todos los tipos disponibles','todos'));
            for (const t of tipos) tipoV3.add(new Option(t,t));
            const predeterminado = tipos.length === 1 ? tipos[0] : 'todos';
            tipoV3.value = tipos.length === 1 ? tipos[0]
                : ([...tipoV3.options].some(x=>x.value===anterior) ? anterior : predeterminado);
        }
        function actualizarColoresEstatales() {
            if(datosMexico?.v3 && controlesV3 && !controlesV3.hidden && fuenteV3.value!=='LEGADO'){
                if(seleccion?.iso!=='MEX'||controlNivel.value!=='estado') return;
                const filtros=filtrosV3(), valores=new Map(), positivos=[];
                for(const feature of datosMexico.estados){
                    const id=feature.properties.division_id;
                    const filas=datosMexico.v3.consultarEstado(id,filtros).filas;
                    const r=filas.reduce((s,x)=>s+Number(x.conteo||0),0);
                    // Si el archivo no cubre estos años, la categoría es no disponible.
                    const cov={CENAPRED:[2000,2024],SSN:[1990,2025],CONAGUA:[2003,2022],CONAFOR:[2012,2025]}[filtros.fuente];
                    const v=cov && (filtros.anioFin<cov[0]||filtros.anioInicio>cov[1]) ? null : r;
                    valores.set(id,v);if(v>0)positivos.push(v);
                }
                positivos.sort((a,b)=>a-b);
                const cortes=[0.2,0.4,0.6,0.8].map(q=>positivos.length?positivos[Math.floor(q*(positivos.length-1))]:0);
                const max=positivos.at(-1)||1;
                const features=datosMexico.estados.map(f=>{const val=valores.get(f.properties.division_id);return {...f,properties:{...f.properties,
                    clase_estatal:clasePara(val,cortes),valor_estatal:val,
                    altura_estatal: val>0?120000*Math.log1p(val)/Math.log1p(max):0}};});
                map.getSource('divisiones').setData({type:'FeatureCollection',features});
                rangosEstatales.replaceChildren();
                const textos=['Sin dato disponible','Cero registrado',...cortes.map((c,i)=>i?`Más de ${formato(cortes[i-1])} hasta ${formato(c)}`:`Mayor que 0 hasta ${formato(c)}`),`Más de ${formato(cortes[3])}`];
                textos.forEach((txt,i)=>{const fila=document.createElement('div');fila.className='rango';const muestra=document.createElement('span');muestra.className='muestra';muestra.style.background=PALETA[i];const label=document.createElement('span');label.textContent=txt;fila.append(muestra,label);rangosEstatales.append(fila);});
                periodoEstatal.textContent=`${FUENTES_V3[filtros.fuente].nombre} · ${filtros.anioInicio}–${filtros.anioFin}`;
                estadoV3.textContent='Cada color representa registros de la fuente elegida, no un índice de riesgo futuro.';
                sincronizarElevacion();
                return;
            }
            if (!datosMexico || seleccion?.iso !== 'MEX' || controlNivel.value !== 'estado') return;
            const clave = indicadorEstatal.value;
            const { desde, hasta } = configuracion;
            const disponibles = [];
            const valores = new Map();
            for (const feature of datosMexico.estados) {
                const id = feature.properties.division_id;
                const ficha = datosMexico.modelo.estado(id, desde, hasta);
                // Para incendios no hay cobertura fuera de 2012–2025.
                const hayCobertura = hasta >= 2012 && desde <= 2025;
                let valor = ficha?.[clave];
                if (['declaratoriasDesastre','declaratoriasEmergencia'].includes(clave) && fenomenoEstatal.value !== 'todos') {
                    const lista = clave === 'declaratoriasDesastre' ? ficha?.desastres : ficha?.emergencias;
                    valor = (lista || []).filter(r => r.tipo_fenomeno === fenomenoEstatal.value)
                        .reduce((acc,r) => acc + (Number(r.registros_declaratorias) || 0), 0);
                }
                if ((clave === 'incendios' || clave === 'hectareas') && !hayCobertura) valor = null;
                if (typeof valor !== 'number' || !Number.isFinite(valor)) valor = null;
                valores.set(id, valor);
                if (valor !== null && valor > 0) disponibles.push(valor);
            }
            disponibles.sort((a,b) => a-b);
            const cortes = [0.2, 0.4, 0.6, 0.8].map(q =>
                disponibles.length ? disponibles[Math.floor(q*(disponibles.length-1))] : 0);
            const max = disponibles.length ? disponibles[disponibles.length-1] : 1;
            const geometria = datosMexico.estados.map(f => {
                const valor = valores.get(f.properties.division_id);
                return {...f, properties: {...f.properties,
                    clase_estatal: clasePara(valor,cortes),
                    valor_estatal: valor,
                    altura_estatal: valor !== null && valor > 0
                        ? 120000 * Math.log1p(valor)/Math.log1p(max) : 0
                }};
            });
            map.getSource('divisiones').setData({type:'FeatureCollection',features:geometria});
            rangosEstatales.replaceChildren();
            const etiquetas = [
                'Sin dato disponible', 'Cero registrado',
                `Mayor que 0 hasta ${formato(cortes[0])}`,
                `Más de ${formato(cortes[0])} hasta ${formato(cortes[1])}`,
                `Más de ${formato(cortes[1])} hasta ${formato(cortes[2])}`,
                `Más de ${formato(cortes[2])} hasta ${formato(cortes[3])}`,
                `Más de ${formato(cortes[3])}`
            ];
            etiquetas.forEach((texto,i) => {
                const fila=document.createElement('div');fila.className='rango';
                const muestra=document.createElement('span');muestra.className='muestra';
                muestra.style.background=PALETA[i];
                const etiqueta=document.createElement('span');etiqueta.textContent=texto;
                fila.append(muestra,etiqueta);rangosEstatales.append(fila);
            });
            sincronizarFenomenos();
            sincronizarElevacion();
            const etiqueta = indicadorEstatal.selectedOptions[0].textContent + (fenomenoEstatal.value !== 'todos' && !fenomenoEstatal.hidden ? ' · ' + fenomenoEstatal.value : '');
            periodoEstatal.textContent = `${etiqueta} · ${desde}–${hasta}` +
                ((clave === 'incendios' || clave === 'hectareas') ? ' (fuente CONAFOR: 2012–2025)' : ' (declaratorias de fuente mexicana)');
        }
        function ponerMensajeTerritorial(mensaje) {
            avisoTerritorial.textContent = mensaje;
        }
        function actualizarDisponibilidadTerritorial() {
            const esMexico = seleccion?.iso === 'MEX';
            seccionTerritorial.hidden = !esMexico;
            escalaEstatal.hidden = !(esMexico && controlNivel.value === 'estado');
            controlNivel.disabled = !esMexico;
            fuentesEstatales.hidden = !(esMexico && controlNivel.value === 'estado');
            controlesV3.hidden = !(esMexico && controlNivel.value === 'estado' && datosMexico?.v3);
            sincronizarBotonesNivel();
            sincronizarElevacion();
            if(!esMexico) {
                controlNivel.value='pais';
                controlInundacion.checked=false;
                if(map.getLayer('riesgo-inundacion')) map.setLayoutProperty('riesgo-inundacion','visibility','none');
            }
        }
        async function obtenerMexico() {
            if(datosMexico)return datosMexico;
            if(!cargaMexico){
                cargaMexico = (async()=>{
                    const ruta='data/mexico/';
                    const archivos=[
                        'WEB_mexico_limites_32_estados_inegi_ligero.geojson',
                        'WEB_mexico_ficha_32_estados.json',
                        'WEB_mexico_serie_estado_anio.json',
                        'WEB_mexico_conafor_estado_anio.json',
                        'WEB_mexico_conafor_estado_anio_causa.json',
                        'WEB_mexico_declaratorias_desastre_estado_anio_tipo.json',
                        'WEB_mexico_declaratorias_emergencia_estado_anio_tipo.json'
                    ];
                    const [geo,fichas,serie,conafor,causas,desastres,emergencias]=
                        await Promise.all(archivos.map(f=>cargarJSON(ruta+f)));
                    if(geo.type!=='FeatureCollection'||geo.features?.length!==32)
                        throw Error('La capa estatal INEGI debe contener 32 polígonos.');
                    const modelo=crearObservatorioMexico(fichas,serie,conafor,causas,desastres,emergencias);
                    const estados=geo.features.map(feature=>{
                        const clave=claveInegi(feature.properties?.cve_ent_2d);
                        if(!clave||!modelo.estados.has(clave))throw Error('Clave INEGI sin ficha vinculada: '+clave);
                        return {...feature,properties:{...feature.properties,
                            division_id:clave,division_nombre:feature.properties.estado}};
                    }).sort((a,b)=>a.properties.division_nombre.localeCompare(b.properties.division_nombre,'es'));
                    if(new Set(estados.map(f=>f.properties.division_id)).size!==32)
                        throw Error('Claves estatales INEGI duplicadas.');
                    const nombres = [...new Set([...desastres,...emergencias].map(r => r.tipo_fenomeno).filter(Boolean))]
                        .sort((a,b)=>a.localeCompare(b,'es'));
                    fenomenoEstatal.replaceChildren(new Option('Todos los tipos disponibles','todos'));
                    for (const nombre of nombres) fenomenoEstatal.add(new Option(nombre,nombre));
                    // La integración V3 es adicional: conserva los archivos y el modelo antiguos.
                    // Se realiza bajo demanda al abrir las divisiones de México.
                    let v3=null;
                    try { v3=await new Globo3DMexicoV3('./data/mexico_v3/').init(); }
                    catch(error){ console.error('V3 no disponible; continúa vista clásica:',error); estadoV3.textContent=`V3: ${error.message}`; }
                    datosMexico={modelo,estados,v3};
                    controlesV3.hidden=!v3;
                    if(v3)sincronizarTiposV3();
                    return datosMexico;
                })().catch(error=>{cargaMexico=null;throw error;});
            }
            return cargaMexico;
        }
        function limpiarSeleccionDivision() {
            divisionElegida=null;controlDivision.value='';
            map.setFilter('division-seleccionada',['==',['get','division_id'],'__NINGUNA__']);
            map.setFilter('division-contorno',['==',['get','division_id'],'__NINGUNA__']);
        }
        function ocultarCapasEstatales() {
            for(const id of ['divisiones-relleno','divisiones-lineas','division-seleccionada','division-contorno','elevacion-estatal'])
                map.setLayoutProperty(id,'visibility','none');
        }
        function mostrarVistaNacional() {
            controlNivel.value='pais';
            controlDivision.hidden=true;etiquetaDivision.hidden=true;botonVolver.hidden=true;
            ocultarCapasEstatales();limpiarSeleccionDivision();
            escalaEstatal.hidden = true;
            fuentesEstatales.hidden = true;
            sincronizarBotonesNivel();
            sincronizarElevacion();
            if(seleccion){presentarPais();ponerMensajeTerritorial('Vista nacional: cifras EM-DAT.');}
        }
        function presentarEstado(feature) {
            if(seleccion?.iso!=='MEX'||controlNivel.value!=='estado'||!datosMexico)return;
            const p=feature.properties;
            const id=claveInegi(p.division_id);
            divisionElegida={id,nombre:p.division_nombre};
            controlDivision.value=id;
            const filtro=['==',['get','division_id'],id];
            map.setFilter('division-seleccionada',filtro);
            map.setFilter('division-contorno',filtro);
            const datos=datosMexico.modelo.estado(id,configuracion.desde,configuracion.hasta);
            mostrarDivision(seleccion,divisionElegida,configuracion,datos);
            if (datosMexico.v3 && !controlesV3.hidden && fuenteV3.value !== 'LEGADO') {
                // El análisis V3 sustituye los paneles heredados visibles.
                // El modelo y los datos anteriores permanecen intactos.
                const panel = document.getElementById('panel');
                panel.replaceChildren();
                const titulo = document.createElement('h2');
                titulo.textContent = divisionElegida.nombre;
                panel.append(titulo);
                try {
                    presentarAnalisisV3(datosMexico.v3, id, filtrosV3());
                } catch(error) {
                    console.error('Error en análisis México V3:', error);
                    estadoV3.textContent = `Error al filtrar V3: ${error.message}`;
                    // Respaldo heredado únicamente si falla la vista V3.
                    actualizarAnalisisEstado(datos, configuracion, datosMexico.modelo);
                }
            } else {
                // Modo heredado compatible (no aparece en las opciones de V3).
                actualizarAnalisisEstado(datos, configuracion, datosMexico.modelo);
            }
            botonVolver.hidden=false;
            sincronizarElevacion();
            const clave = indicadorEstatal.value;
            if (['declaratoriasDesastre','declaratoriasEmergencia'].includes(clave) && fenomenoEstatal.value !== 'todos') {
                const lista = clave === 'declaratoriasDesastre' ? datos.desastres : datos.emergencias;
                const valor = lista.filter(r => r.tipo_fenomeno === fenomenoEstatal.value)
                    .reduce((a,r)=>a+(Number(r.registros_declaratorias)||0),0);
                const fila=document.createElement('p');fila.className='subtitulo-panel';
                fila.textContent=`${fenomenoEstatal.value}: ${valor} declaratorias en el periodo (filtro estatal).`;
                document.getElementById('panel').append(fila);
            }
            ponerMensajeTerritorial('');
        }
        async function mostrarVistaEstados() {
            if(seleccion?.iso!=='MEX')return mostrarVistaNacional();
            controlNivel.value='estado';
            const revision=++revisionTerritorial;
            controlNivel.disabled=true;
            ponerMensajeTerritorial('Cargando capa INEGI y estadísticas estatales…');
            try {
                const mexico=await obtenerMexico();
                if(revision!==revisionTerritorial||seleccion?.iso!=='MEX'||controlNivel.value!=='estado')return;
                divisionesActuales=mexico.estados;
                actualizarColoresEstatales();
                limpiarSeleccionDivision();
                controlDivision.replaceChildren();
                const vacio=document.createElement('option');vacio.value='';vacio.textContent='Selecciona un estado';
                controlDivision.append(vacio);
                for(const f of divisionesActuales){
                    const op=document.createElement('option');op.value=f.properties.division_id;
                    op.textContent=f.properties.division_nombre;controlDivision.append(op);
                }
                controlDivision.hidden=false;etiquetaDivision.hidden=false;botonVolver.hidden=false;
                escalaEstatal.hidden = false;
                fuentesEstatales.hidden = false;
                controlesV3.hidden = !mexico.v3;
                sincronizarBotonesNivel();
                sincronizarElevacion();
                for(const id of ['divisiones-relleno','divisiones-lineas','division-seleccionada','division-contorno','elevacion-estatal'])
                    map.setLayoutProperty(id,'visibility','visible');
                sincronizarElevacion();
                // Encadre inicial de los 32 estados: evita que el globo quede recortado.
                map.flyTo({center:[-102,24],zoom:2.65,pitch:0,duration:900});
                ocultarAnalisis();
                const p=document.getElementById('panel');p.replaceChildren();
                const titulo=document.createElement('h2');titulo.textContent='32 estados de México';
                const info=document.createElement('p');info.textContent='Selecciona una entidad en el globo o en la lista para consultar incendios, hectáreas y declaratorias.';
                p.append(titulo,info);
                ponerMensajeTerritorial('32 entidades INEGI verificadas. Haz clic sobre un estado.');
            } catch(error) {
                if(revision!==revisionTerritorial)return;
                controlNivel.value='pais';mostrarVistaNacional();
                ponerMensajeTerritorial(`Error de datos estatales: ${error.message}`);
                console.error(error);
            } finally {
                if(revision===revisionTerritorial)actualizarDisponibilidadTerritorial();
            }
        }
        // El riesgo INEGI/Atlas es una geometría aparte (1,035 áreas municipales).
        // Su significado no se infiere a partir del nombre del campo.
        async function alternarInundacion() {
            if(!controlInundacion.checked){
                map.setLayoutProperty('riesgo-inundacion','visibility','none');return;
            }
            if(seleccion?.iso!=='MEX'){controlInundacion.checked=false;return;}
            ponerMensajeTerritorial('Cargando capa adicional de inundación…');
            try {
                if(!cargaInundacion)cargaInundacion=cargarJSON('data/mexico/WEB_mexico_riesgo_inundacion_ligero.geojson')
                    .catch(error=>{cargaInundacion=null;throw error;});
                const geo=await cargaInundacion;
                if(!controlInundacion.checked||seleccion?.iso!=='MEX')return;
                map.getSource('riesgo-inundacion').setData(geo);
                map.setLayoutProperty('riesgo-inundacion','visibility','visible');
                ponerMensajeTerritorial('Capa de inundación (atlas): geometrías municipales superpuestas, independientes de los estados. Los niveles del atlas no se interpretan como cifras de desastres.');
            } catch(error) {
                controlInundacion.checked=false;
                ponerMensajeTerritorial(`No se pudo cargar la capa de inundación: ${error.message}`);
            }
        }

        function actualizar() {
            try {
                avisoFiltros.textContent='';
                const controles=leerControles();
                const modo=document.getElementById('modo-datos').value;
                const {desde,hasta,variable}=controles;
                const esSocioeconomico=['poblacion','pib','superficie_km2'].includes(variable);
                const selectorTipo=document.getElementById('tipo-desastre');
                selectorTipo.disabled=esSocioeconomico;
                document.getElementById('bloque-tipo-desastre').classList.toggle('inactivo',esSocioeconomico);
                const tipo=esSocioeconomico?'todos':controles.tipo;
                configuracion={...controles,tipo,modo,nombreTipo:tipo==='todos'?'Todos los tipos':tipo};
                resumen=mundo.resumirTodos(desde,hasta,tipo,modo);
                const resultado=geoJSONConColores(paises,resumen,variable);
                map.getSource('paises').setData(resultado.geojson);
                dibujarLeyenda(resultado.cortes,variable,desde,hasta);
                sincronizarElevacion();
                if(tipo!=='todos')document.getElementById('nombre-leyenda').textContent+=` · ${tipo}`;
                if(modo==='rf')document.getElementById('nombre-leyenda').textContent+=' · RF experimental (afectados/fallecidos)';
                rangoTexto.textContent=`${desde}–${hasta}`;
                if(seleccion){
                    if(seleccion.iso==='MEX'&&controlNivel.value==='estado') {
                        actualizarColoresEstatales();
                        if(divisionElegida){
                            const f=divisionesActuales.find(f=>f.properties.division_id===divisionElegida.id);
                            if(f)presentarEstado(f);
                        }
                    } else presentarPais();
                }
                estado.textContent=`Filtros: ${desde}–${hasta} · ${VARIABLES[variable].titulo} · ${modo==='rf'?'RF experimental':'Reportado'} · ${paises.features.length} polígonos`;
            } catch(error) {avisoFiltros.textContent=error.message;console.error(error);}
        }

        // Inicializamos primero la fuente y las capas geográficas.
        const primera = geoJSONConColores(paises, mundo.resumirTodos(1990, 2025), 'desastres_registrados');
        map.addSource('paises', { type: 'geojson', data: primera.geojson, promoteId: 'iso' });
        map.addLayer({ id: 'territorios', type: 'fill', source: 'paises',
            paint: { 'fill-color': colorExpresion, 'fill-opacity': 0.77 } });
        map.addLayer({ id: 'elevacion-tematica', type: 'fill-extrusion', source: 'paises',
            layout: { visibility: 'none' }, filter: ['==',['get','iso'],'__NINGUNO__'],
            paint: { 'fill-extrusion-color': colorExpresion,
                'fill-extrusion-height': ['get', 'altura_tematica'],
                'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.75 } });
        map.addLayer({ id: 'fronteras', type: 'line', source: 'paises',
            paint: { 'line-color': '#8052d6', 'line-width': 1.2, 'line-opacity': 0.95 } });
        const sinSeleccion = ['==', ['get', 'iso'], '__SIN_SELECCION__'];
        // SIN relleno de selección: el país conserva su amarillo/naranja/rojo.
        // Solo se dibuja el contorno blanco de la selección.
        map.addLayer({ id: 'contorno-seleccion', type: 'line', source: 'paises', filter: sinSeleccion,
            paint: { 'line-color': '#ffffff', 'line-width': 2.7 } });

        // Capa municipal opcional, independiente de los límites de 32 estados.
        map.addSource('riesgo-inundacion', {type:'geojson',data:geoVacio});
        map.addLayer({id:'riesgo-inundacion',type:'fill',source:'riesgo-inundacion',
            layout:{visibility:'none'},
            paint:{'fill-color':'#26b9df','fill-opacity':0.25,'fill-outline-color':'#7ee4fa'}});
        // Capas de divisiones: INEGI; carga perezosa.
        map.addSource('divisiones', { type: 'geojson', data: geoVacio });
        map.addLayer({ id: 'divisiones-relleno', type: 'fill', source: 'divisiones',
            layout: { visibility: 'none' },
            paint: { 'fill-color': ['match', ['get', 'clase_estatal'],
                0, PALETA[0], 1, PALETA[1], 2, PALETA[2], 3, PALETA[3],
                4, PALETA[4], 5, PALETA[5], 6, PALETA[6], PALETA[0]],
                'fill-opacity': 0.85 } });
        map.addLayer({ id: 'divisiones-lineas', type: 'line', source: 'divisiones',
            layout: { visibility: 'none' },
            paint: { 'line-color': '#faf5ff', 'line-width': 1.5, 'line-opacity': 0.85 } });
        map.addLayer({ id: 'elevacion-estatal', type: 'fill-extrusion', source: 'divisiones',
            layout: { visibility: 'none' },
            filter: ['==', ['get','division_id'], '__NINGUNA__'],
            paint: { 'fill-extrusion-color': ['match', ['get','clase_estatal'],
                0,PALETA[0],1,PALETA[1],2,PALETA[2],3,PALETA[3],
                4,PALETA[4],5,PALETA[5],6,PALETA[6],PALETA[0]],
                'fill-extrusion-height': ['get','altura_estatal'],
                'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.78 } });
        map.addLayer({ id: 'division-seleccionada', type: 'fill', source: 'divisiones',
            layout: { visibility: 'none' },
            filter: ['==', ['get', 'division_id'], '__NINGUNA__'],
            paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.08 } });
        map.addLayer({ id: 'division-contorno', type: 'line', source: 'divisiones',
            layout: { visibility: 'none' },
            filter: ['==', ['get', 'division_id'], '__NINGUNA__'],
            paint: { 'line-color': '#ffffff', 'line-width': 3 } });

        map.on('click', 'divisiones-relleno', evento => {
            const feature = evento.features?.[0];
            if (seleccion?.iso === 'MEX' && controlNivel.value === 'estado' && feature) presentarEstado(feature);
        });
        map.on('mouseenter', 'divisiones-relleno', () => {
            if (seleccion?.iso === 'MEX' && controlNivel.value === 'estado') map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', 'divisiones-relleno', () => { map.getCanvas().style.cursor = ''; });

        // Restablece el globo al pulsar nuevamente el país ya seleccionado.
        // No cambia indicador, tipo de desastre, fechas ni elevación temática.
        function limpiarPaisSeleccionado() {
            ++revisionTerritorial; // Invalida cargas estatales pendientes.
            seleccion = null;
            selectorPais.value = '';
            estado.textContent = 'Vista mundial. Selecciona un país para consultar su análisis.';
            controlNivel.value = 'pais';
            controlNivel.disabled = true;
            controlDivision.hidden = true;
            etiquetaDivision.hidden = true;
            botonVolver.hidden = true;
            divisionesActuales = [];
            limpiarSeleccionDivision();
            for (const id of ['divisiones-relleno', 'divisiones-lineas',
                'division-seleccionada', 'division-contorno', 'elevacion-estatal']) {
                map.setLayoutProperty(id, 'visibility', 'none');
            }
            map.getSource('divisiones').setData(geoVacio);
            map.setFilter('contorno-seleccion', ['==', ['get', 'iso'], '__NINGUNO__']);
            sincronizarElevacion();
            actualizarDisponibilidadTerritorial();
            ocultarAnalisis();
            document.getElementById('panel').replaceChildren();
            mostrarPanelContextual(false);
            // Recupera una vista global cómoda con el mapa a todo lo ancho.
            map.flyTo({ center: [0, 0], zoom: 1.55, bearing: 0,
                pitch: 0, duration: 900 });
        }

        // La lista da acceso también a los registros de territorios sin
        // polígono en el GeoJSON de 177 unidades (224 fichas en el dataset).
        function seleccionarPaisPorCodigo(iso,nombre) {
            seleccion={iso,nombre};
            selectorPais.value=mundo.paises.has(iso)?iso:'';
            ++revisionTerritorial;
            mostrarVistaNacional();
            map.getSource('divisiones').setData(geoVacio);
            map.setFilter('contorno-seleccion',['==',['get','iso'],iso]);
            sincronizarElevacion();
            actualizarDisponibilidadTerritorial();
            presentarPais();
            if(!paises.features.some(f=>f.properties.iso===iso)) {
                estado.textContent=`${nombre} (${iso}): ficha disponible, pero sin polígono seleccionable en la cartografía base.`;
            }
        }
        selectorPais.addEventListener('change',()=>{
            const iso=selectorPais.value;
            if(!iso){limpiarPaisSeleccionado();return;}
            seleccionarPaisPorCodigo(iso,mundo.paises.get(iso)?.pais||iso);
            if(iso==='MEX')map.flyTo({center:[-102,24],zoom:2.3,duration:700});
        });

        map.on('click', 'territorios', evento => {
            // En modo estatal el clic pertenece a la capa INEGI. Para elegir
            // otro país primero se vuelve a la vista mundial.
            if (seleccion?.iso === 'MEX' && controlNivel.value === 'estado') return;
            const f = evento.features?.[0];
            if (!f || !f.properties.iso || f.properties.iso === '-99') return;
            // Segundo clic sobre el mismo país: borrar selección y ocultar análisis.
            if (seleccion?.iso === f.properties.iso) {
                limpiarPaisSeleccionado();
                return;
            }
            seleccionarPaisPorCodigo(f.properties.iso, f.properties.nombre || f.properties.iso);
        });
        map.on('mouseenter', 'territorios', () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'territorios', () => { map.getCanvas().style.cursor = ''; });

        botonPais.addEventListener('click', () => {
            if (seleccion?.iso !== 'MEX') return;
            controlNivel.value = 'pais';
            controlNivel.dispatchEvent(new Event('change'));
        });
        botonEstados.addEventListener('click', () => {
            if (seleccion?.iso !== 'MEX') return;
            controlNivel.value = 'estado';
            controlNivel.dispatchEvent(new Event('change'));
        });
        controlNivel.addEventListener('change', () => {
            if (seleccion?.iso === 'MEX' && controlNivel.value === 'estado') mostrarVistaEstados();
            else {
                ++revisionTerritorial;
                mostrarVistaNacional();
            }
        });
        controlDivision.addEventListener('change', () => {
            const encontrada = divisionesActuales.find(f => f.properties.division_id === controlDivision.value);
            if (encontrada) presentarEstado(encontrada);
            else {
                limpiarSeleccionDivision();
                if (seleccion?.iso === 'MEX' && controlNivel.value === 'estado') {
                    ocultarAnalisis();
                    document.getElementById('panel').replaceChildren();
                    ponerMensajeTerritorial('Selecciona un estado para consultar sus gráficas.');
                } else if (seleccion) presentarPais();
            }
        });
        botonVolver.addEventListener('click', () => {
            ++revisionTerritorial;
            mostrarVistaNacional();
        });
        botonMundo.addEventListener('click', limpiarPaisSeleccionado);
        controlInundacion.addEventListener('change', alternarInundacion);
        fuenteV3.addEventListener('change',()=>{
            sincronizarTiposV3();
            actualizarColoresEstatales();
            if(divisionElegida){const f=divisionesActuales.find(f=>f.properties.division_id===divisionElegida.id);if(f)presentarEstado(f);}
        });
        tipoV3.addEventListener('change',()=>{
            actualizarColoresEstatales();
            if(divisionElegida){const f=divisionesActuales.find(f=>f.properties.division_id===divisionElegida.id);if(f)presentarEstado(f);}
        });
        indicadorEstatal.addEventListener('change', () => {
            fenomenoEstatal.value = 'todos';
            sincronizarFenomenos();
            actualizarColoresEstatales();
            if(divisionElegida) {
                const f=divisionesActuales.find(f=>f.properties.division_id===divisionElegida.id);
                if(f)presentarEstado(f);
            }
        });
        fenomenoEstatal.addEventListener('change', () => {
            actualizarColoresEstatales();
            if(divisionElegida) {
                const f=divisionesActuales.find(f=>f.properties.division_id===divisionElegida.id);
                if(f)presentarEstado(f);
            }
        });

        // Sin país seleccionado, el control territorial permanece oculto.
        actualizarDisponibilidadTerritorial();

        // Cambiar indicador/años modifica mapa, leyenda y panel sin recargar.
        for (const id of ['variable-tematica', 'tipo-desastre', 'modo-datos']) {
            document.getElementById(id).addEventListener('change', actualizar);
        }
        // Campos de año editables: al escribir se espera una pausa antes de
        // actualizar, y solo se aplican rangos íntegros y válidos.
        let esperaAnio;
        for (const id of ['anio-inicial','anio-final']) {
            const campo = document.getElementById(id);
            campo.addEventListener('input', () => {
                clearTimeout(esperaAnio);
                esperaAnio = setTimeout(() => {
                    if (campo.value.trim() && Number.isInteger(Number(campo.value))) actualizar();
                }, 450);
            });
            campo.addEventListener('change', () => {
                clearTimeout(esperaAnio);
                actualizar();
            });
        }
        document.getElementById('restablecer-filtros').addEventListener('click', () => {
            document.getElementById('anio-inicial').value = '1990';
            document.getElementById('anio-final').value = '2025';
            document.getElementById('variable-tematica').value = 'desastres_registrados';
            document.getElementById('tipo-desastre').value = 'todos';
            document.getElementById('modo-datos').value = 'reportado';
            sincronizarElevacion();
            actualizar();
        });
        actualizar();
        // Ajustar desde el inicio el centro visual respecto a la leyenda.
        reajustarGlobo();
    } catch (error) {
        avisoFiltros.textContent = `No se pudieron inicializar los filtros: ${error.message}`;
        console.error('Error al cargar las capas de la Actividad 4:', error);
        estado.textContent = `Error al cargar archivos: ${error.message}`;
    }
});
map.on('error', evento => {
    console.error('Error de MapLibre:', evento.error);
    estado.textContent = 'Error de MapLibre: consulta la consola del navegador (F12).';
});
