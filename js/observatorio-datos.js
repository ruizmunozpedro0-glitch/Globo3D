/**
 * Contrato de datos VERIFICADO en la entrega RF/INEGI de noviembre de 2026.
 * No se hacen predicciones en el navegador; los campos *_con_rf_experimental
 * YA SON totales combinados (reportados + estimaciones elegibles).
 * Nunca se suman al dato reportado. No se mezclan EM-DAT y CONAFOR.
 * Módulo independiente del DOM para poder probarlo con Node.
 */
export const CAMPOS = {
    fallecidos_reportados: {
        oficial: 'personas_fallecidas_reportadas', combinado: 'fallecidos_con_rf_experimental',
        cobertura: 'registros_con_fallecidos', estimados: 'registros_fallecidos_estimados_rf',
        disponibles: 'registros_fallecidos_disponibles_rf'
    },
    afectados_reportados: {
        oficial: 'personas_afectadas_reportadas', combinado: 'afectados_con_rf_experimental',
        cobertura: 'registros_con_afectados', estimados: 'registros_afectados_estimados_rf',
        disponibles: 'registros_afectados_disponibles_rf'
    },
    danios_reportados_miles_usd: {
        oficial: 'danios_miles_usd_reportados', cobertura: 'registros_con_danios'
    }
};
const numero = v => typeof v === 'number' && Number.isFinite(v);
const suma = (registros, campo) => registros.reduce((s, r) => s + (numero(r[campo]) ? r[campo] : 0), 0);
const indexar = (filas, clave) => {
    const mapa = new Map();
    for (const fila of filas) {
        const id = String(fila[clave]);
        if (!mapa.has(id)) mapa.set(id, []);
        mapa.get(id).push(fila);
    }
    return mapa;
};
const dentro = (fila, desde, hasta, tipo) => fila.anio_inicio >= desde && fila.anio_inicio <= hasta &&
    (!tipo || tipo === 'todos' || fila.tipo_desastre === tipo);

export function crearObservatorioMundial(fichas, anuales, porTipo) {
    const paises = new Map(fichas.map(f => [f.iso, f]));
    const anios = indexar(anuales, 'iso');
    const tipos = indexar(porTipo, 'iso');
    const catalogoTipos = [...new Set(porTipo.map(r => r.tipo_desastre))].sort((a,b) => a.localeCompare(b,'es'));

    function filasPais(iso, desde, hasta, tipo = 'todos') {
        return ((tipo === 'todos') ? anios : tipos).get(iso)?.filter(r => dentro(r, desde, hasta, tipo)) || [];
    }

    // Datos generales no dependen del filtro EM-DAT por tipo.
    function ultimoIndicador(iso, desde, hasta, campo) {
        const filas = filasPais(iso, desde, hasta).filter(r => numero(r[campo]))
            .sort((a,b) => b.anio_inicio - a.anio_inicio);
        return filas.length ? {valor: filas[0][campo], anio: filas[0].anio_inicio} : {valor: null, anio:null};
    }

    function impacto(filas, clave, rf) {
        const c = CAMPOS[clave];
        const campo = rf && c.combinado ? c.combinado : c.oficial;
        const relevantes = filas.filter(r => numero(r[campo]) &&
            (rf && c.disponibles ? r[c.disponibles] > 0 : r[c.cobertura] > 0));
        const reportados = suma(filas, c.cobertura);
        const estimados = rf && c.estimados ? suma(filas, c.estimados) : 0;
        const disponibles = rf && c.disponibles ? suma(filas, c.disponibles) : reportados;
        return {
            valor: relevantes.length ? suma(relevantes, campo) : null,
            reportados, estimados, disponibles,
            total: suma(filas, 'total_desastres'),
            experimental: estimados > 0,
            // Daños nunca se estiman con RF en este paquete.
            admiteRf: Boolean(c.combinado)
        };
    }

    function resumirPais(iso, desde, hasta, tipo='todos', modo='reportado') {
        if (!paises.has(iso)) return null;
        const rf = modo === 'rf';
        const filas = filasPais(iso, desde, hasta, tipo);
        const res = {
            iso, pais: paises.get(iso).pais, desastres_registrados: suma(filas, 'total_desastres'),
            poblacion: ultimoIndicador(iso,desde,hasta,'poblacion'),
            pib: ultimoIndicador(iso,desde,hasta,'pib_usd_corrientes'),
            superficie_km2: ultimoIndicador(iso,desde,hasta,'superficie_km2'),
            impactos: {}, modo
        };
        for (const clave of Object.keys(CAMPOS)) {
            const i = impacto(filas, clave, rf);
            res.impactos[clave] = i;
            res[clave] = i.valor;
            res[CAMPOS[clave].cobertura] = i.disponibles;
        }
        return res;
    }

    function resumirTodos(desde,hasta,tipo='todos',modo='reportado') {
        const r = {};
        for (const iso of paises.keys()) r[iso] = resumirPais(iso,desde,hasta,tipo,modo);
        return r;
    }

    function serieTemporal(iso, desde,hasta,tipo,modo,clave) {
        const filas = filasPais(iso, desde, hasta, tipo);
        const porAnio = indexar(filas, 'anio_inicio');
        const puntos = [];
        for (let anio=desde;anio<=hasta;anio++) {
            const datos=porAnio.get(String(anio)) || [];
            if (clave === 'desastres_registrados') {
                puntos.push({anio,valor: suma(datos,'total_desastres'),cobertura:null,estimado:false});
            } else {
                const i = impacto(datos,clave,modo==='rf');
                puntos.push({anio,valor:i.valor,cobertura:i.disponibles,estimado:i.experimental,
                    reportados:i.reportados,estimaciones:i.estimados,total:i.total});
            }
        }
        return puntos;
    }

    function distribucionTipos(iso,desde,hasta,tipo='todos') {
        const r = new Map();
        for (const fila of (tipos.get(iso) || [])) {
            if (dentro(fila,desde,hasta,tipo)) {
                r.set(fila.tipo_desastre,(r.get(fila.tipo_desastre) || 0)+fila.total_desastres);
            }
        }
        return [...r].map(([nombre,valor])=>({nombre,valor})).filter(r=>r.valor>0)
            .sort((a,b)=>b.valor-a.valor);
    }

    return {paises, catalogoTipos, filasPais, resumirPais, resumirTodos, serieTemporal, distribucionTipos};
}

/** Relación obligatoria mediante clave INEGI de dos dígitos, nunca por nombre. */
export function claveInegi(valor) {
    if (valor === null || valor === undefined || valor === '') return null;
    const n=Number(valor);
    return Number.isInteger(n) && n>=1 && n<=32 ? String(n).padStart(2,'0') : null;
}

export function crearObservatorioMexico(fichas, serie, conaforAnio, causasAnio, desastres, emergencias) {
    const estados=new Map(fichas.map(f=>[claveInegi(f.cve_ent_2d ?? f.cve_ent),f]));
    const series=indexar(serie.map(r=>({...r,clave:claveInegi(r.cve_ent_2d ?? r.cve_ent)})),'clave');
    const conafor=indexar(conaforAnio.map(r=>({...r,clave:claveInegi(r.cve_ent)})),'clave');
    const causas=indexar(causasAnio.map(r=>({...r,clave:claveInegi(r.cve_ent)})),'clave');
    const declarar=lista=>indexar(lista.map(r=>({...r,clave:claveInegi(r.cve_ent)})),'clave');
    const porDesastre=declarar(desastres),porEmergencia=declarar(emergencias);
    const periodo=(filas=[],desde,hasta)=>filas.filter(r=>r.anio>=desde && r.anio<=hasta);
    function estado(cve,desde,hasta) {
        const clave=claveInegi(cve);const ficha=estados.get(clave);
        if(!ficha)return null;
        const filas=periodo(series.get(clave),desde,hasta);
        const incendios=periodo(conafor.get(clave),desde,hasta);
        const superficieConCobertura=incendios.filter(f=>f.registros_con_superficie>0 && numero(f.hectareas_reportadas));
        const des=periodo(porDesastre.get(clave),desde,hasta);
        const eme=periodo(porEmergencia.get(clave),desde,hasta);
        const contar=filas=>suma(filas,'registros_declaratorias');
        const rsIncendios=filas.length ? suma(filas,'registros_incendios') : null;
        return {
            clave,nombre:ficha.estado,poblacion_inegi_2020:ficha.poblacion_inegi_2020,
            incendios:rsIncendios,
            hectareas:superficieConCobertura.length ? suma(superficieConCobertura,'hectareas_reportadas') : null,
            superficieRegistros:suma(incendios,'registros_con_superficie'),
            declaratoriasDesastre: contar(des),declaratoriasEmergencia: contar(eme),
            // Los recuentos 0 significan sin registros en los archivos entregados, no ausencia de riesgo.
            desastres:des,emergencias:eme,
            serie:filas.sort((a,b)=>a.anio-b.anio),
            causas:periodo(causas.get(clave),desde,hasta),
            rangoDisponible: [2012,2025]
        };
    }
    function causasPorEstado(cve,desde,hasta){
        const d=estado(cve,desde,hasta);if(!d)return [];
        const m=new Map();for(const fila of d.causas)
            m.set(fila.causa,(m.get(fila.causa)||0)+fila.registros_incendios);
        return [...m].map(([nombre,valor])=>({nombre,valor})).filter(x=>x.valor>0).sort((a,b)=>b.valor-a.valor);
    }
    function declaratoriasPorTipo(filas){
        const m=new Map();for(const fila of filas)
            m.set(fila.tipo_fenomeno,(m.get(fila.tipo_fenomeno)||0)+fila.registros_declaratorias);
        return [...m].map(([nombre,valor])=>({nombre,valor})).sort((a,b)=>b.valor-a.valor);
    }
    return {estados,estado,causasPorEstado,declaratoriasPorTipo};
}
