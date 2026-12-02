/* ACTIVIDAD 4 — Filtros reales de indicadores y periodos 1990–2025.
   Utiliza las filas país-año de la Actividad 1, sin imputar datos faltantes.
*/
export const VARIABLES = {
    desastres_registrados: { titulo: 'Registros país-desastre', unidad: 'registros', tipo: 'suma' },
    fallecidos_reportados: { titulo: 'Fallecidos reportados', unidad: 'personas', tipo: 'suma' },
    afectados_reportados: { titulo: 'Personas afectadas reportadas', unidad: 'personas', tipo: 'suma' },
    danios_reportados_miles_usd: { titulo: 'Daños reportados', unidad: 'miles de USD', tipo: 'suma' },
    poblacion: { titulo: 'Población', unidad: 'habitantes', tipo: 'ultimo' },
    pib: { titulo: 'PIB', unidad: 'USD corrientes', tipo: 'ultimo' },
    superficie_km2: { titulo: 'Superficie', unidad: 'km²', tipo: 'ultimo' }
};

const CAMPOS_COBERTURA = {
    fallecidos_reportados: 'registros_con_fallecidos',
    afectados_reportados: 'registros_con_afectados',
    danios_reportados_miles_usd: 'registros_con_danios'
};

const esNumero = valor => typeof valor === 'number' && Number.isFinite(valor);

function ultimoDisponible(filas, clave) {
    for (let i = filas.length - 1; i >= 0; i--) {
        const [anio, registro] = filas[i];
        if (esNumero(registro[clave])) return { valor: registro[clave], anio };
    }
    return { valor: null, anio: null };
}

/** Para un país y rango, agrega únicamente filas que pertenecen al intervalo.
    Los años sin filas no se inventan. Los impactos sin cobertura son null.
    Población, PIB y superficie corresponden al último año CON DATO dentro del rango.
*/
export function resumirPais(iso, serieAnual, desde, hasta, catalogo) {
    const base = catalogo[iso];
    if (!base) return null; // País sin código en el resumen de EM-DAT.
    const anual = serieAnual.paises[iso] || {};
    const filas = Object.entries(anual)
        .map(([anio, fila]) => [Number(anio), fila])
        .filter(([anio]) => anio >= desde && anio <= hasta)
        .sort((a, b) => a[0] - b[0]);

    const desastres = filas.reduce((total, [, fila]) => total + (fila.desastres_registrados ?? 0), 0);
    const resultado = {
        iso, pais: base.pais, periodo: [desde, hasta],
        desastres_registrados: desastres,
        cobertura_anios: filas.length,
        poblacion: ultimoDisponible(filas, 'poblacion'),
        pib: ultimoDisponible(filas, 'pib'),
        superficie_km2: ultimoDisponible(filas, 'superficie_km2')
    };

    for (const clave of Object.keys(CAMPOS_COBERTURA)) {
        const cobertura = CAMPOS_COBERTURA[clave];
        const validos = filas.filter(([, fila]) => esNumero(fila[clave]) && (fila[cobertura] ?? 0) > 0);
        resultado[clave] = validos.length
            ? validos.reduce((total, [, fila]) => total + fila[clave], 0)
            : null;
        resultado[cobertura] = filas.reduce((total, [, fila]) => total + (fila[cobertura] ?? 0), 0);
    }
    return resultado;
}

export function resumirTodos(serieAnual, desde, hasta, catalogo) {
    const res = {};
    for (const iso of Object.keys(catalogo)) {
        res[iso] = resumirPais(iso, serieAnual, desde, hasta, catalogo);
    }
    return res;
}

export function valorIndicador(registro, clave) {
    if (!registro) return null;
    const valor = registro[clave];
    return valor && typeof valor === 'object' ? valor.valor : (valor ?? null);
}

export function leerControles() {
    const textoDesde = document.getElementById('anio-inicial').value.trim();
    const textoHasta = document.getElementById('anio-final').value.trim();
    const desde = Number(textoDesde);
    const hasta = Number(textoHasta);
    if (!textoDesde || !textoHasta || !Number.isInteger(desde) || !Number.isInteger(hasta) ||
        desde < 1990 || hasta > 2025 || desde > 2025 || hasta < 1990) {
        throw new Error('Escribe años enteros entre 1990 y 2025.');
    }
    const variable = document.getElementById('variable-tematica').value;
    if (desde > hasta) throw new Error('El año inicial no puede ser mayor que el final.');
    if (!(variable in VARIABLES)) throw new Error('Indicador no reconocido.');
    const tipo = document.getElementById('tipo-desastre').value;
    return { desde, hasta, variable, tipo };
}

export function prepararControles() {
    // Los campos numéricos permiten escribir directamente el año.
    document.getElementById('anio-inicial').value = '1990';
    document.getElementById('anio-final').value = '2025';
}


/* ACTIVIDAD 4 (ampliación): catálogo oficial de tipos EM-DAT.
   En el archivo JSON se mantienen los nombres originales de Disaster Type.
*/
export function prepararTipos(tipos) {
    const selector = document.getElementById('tipo-desastre');
    for (const item of tipos) {
        const opcion = document.createElement('option');
        opcion.value = item.codigo;
        opcion.textContent = `${item.etiqueta} (${item.registros.toLocaleString('es-MX')})`;
        selector.append(opcion);
    }
}

/* Si se selecciona un tipo, sustituimos SOLAMENTE los indicadores
   de desastres e impactos. Población/PIB/superficie siguen saliendo
   del resumen país-año, nunca se suman a nivel evento.
*/
export function resumirTipoPais(base, iso, desde, hasta, tipo, detalle) {
    if (!base || tipo === 'todos') return base;
    const anios = detalle.paises[iso] || {};
    const registros = [];
    for (let anio = desde; anio <= hasta; anio++) {
        const registro = anios[String(anio)]?.[tipo];
        if (registro) registros.push(registro);
    }
    const res = { ...base, desastres_registrados: registros.reduce(
        (s, r) => s + r.desastres_registrados, 0) };
    for (const [valor, cobertura] of [
        ['fallecidos_reportados', 'registros_con_fallecidos'],
        ['afectados_reportados', 'registros_con_afectados'],
        ['danios_reportados_miles_usd', 'registros_con_danios']
    ]) {
        const validos = registros.filter(r => r[cobertura] > 0 && Number.isFinite(r[valor]));
        res[cobertura] = registros.reduce((s, r) => s + (r[cobertura] || 0), 0);
        res[valor] = validos.length ? validos.reduce((s, r) => s + r[valor], 0) : null;
    }
    return res;
}

export function resumirTodosPorTipo(resumen, desde, hasta, tipo, detalle) {
    if (tipo === 'todos') return resumen;
    const salida = {};
    for (const [iso, registro] of Object.entries(resumen)) {
        salida[iso] = resumirTipoPais(registro, iso, desde, hasta, tipo, detalle);
    }
    return salida;
}
