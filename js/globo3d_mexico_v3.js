/**
 * Adaptador de datos para Globo3D - México V3 (ES module; sin dependencias).
 * No modifica el globo existente; conecte `seleccionarEstado()` a su evento de clic.
 * Todos los conteos conservan su FUENTE y UNIDAD DE ANÁLISIS.
 */
export class Globo3DMexicoV3 {
  constructor(base = './datos_web/') {
    this.base = base.replace(/\/?$/, '/');
    this.cache = new Map();
    this.estados = new Map();
    this.serie = [];
  }
  async json(nombre) {
    if (!this.cache.has(nombre)) {
      this.cache.set(nombre, fetch(this.base + nombre).then(r => {
        if (!r.ok) throw new Error(`No se pudo cargar ${nombre}: HTTP ${r.status}`);
        return r.json();
      }));
    }
    return this.cache.get(nombre);
  }
  async init() {
    const [fichas, serie] = await Promise.all([
      this.json('WEB_mexico_ficha_32_estados_AMPLIADA_v3.json'),
      this.json('MX3_SERIE_ESTADO_ANIO_FUENTE_TIPO.json')
    ]);
    this.estados = new Map(fichas.map(e => [String(e.cve_ent).padStart(2, '0'), e]));
    this.serie = serie;
    if (this.estados.size !== 32) throw new Error('No hay 32 estados en las fichas.');
    return this;
  }
  clave(entrada) {
    const raw = typeof entrada === 'object' && entrada !== null
      ? (entrada.properties?.cve_ent_2d ?? entrada.properties?.cve_ent ?? entrada.cve_ent_2d ?? entrada.cve_ent)
      : entrada;
    const id = String(raw ?? '').padStart(2,'0');
    if (!/^(0[1-9]|[12][0-9]|3[0-2])$/.test(id)) throw new Error('Clave de estado INEGI inválida: ' + raw);
    return id;
  }
  /** Resumen de series; nunca sumar conteos de fuentes/unidades diferentes. */
  consultarEstado(estado, filtros = {}) {
    const id = this.clave(estado);
    const ficha = this.estados.get(id);
    if (!ficha) throw new Error('Estado no encontrado en las fichas: ' + id);
    const {anioInicio = null, anioFin = null, fuente = null, tipo = null} = filtros;
    const filas = this.serie.filter(x => String(x.cve_ent).padStart(2,'0') === id
      && (anioInicio == null || Number(x.anio) >= anioInicio)
      && (anioFin == null || Number(x.anio) <= anioFin)
      && (fuente == null || x.fuente === fuente)
      && (tipo == null || x.tipo_desastre === tipo));
    const porFuente = {};
    const porTipo = {};
    const porAnio = {};
    for (const x of filas) {
      const key = `${x.fuente} | ${x.unidad_analisis}`;
      porFuente[key] = (porFuente[key] || 0) + Number(x.conteo);
      const tk = `${x.fuente} | ${x.tipo_desastre}`;
      porTipo[tk] = (porTipo[tk] || 0) + Number(x.conteo);
      const ak = `${x.anio} | ${x.fuente}`;
      porAnio[ak] = (porAnio[ak] || 0) + Number(x.conteo);
    }
    const cenapred = filas.filter(x => x.fuente === 'CENAPRED');
    const sumaConocida = nombre => {
      const valores = cenapred.map(x=>x[nombre]).filter(x=>x !== null && x !== undefined && Number.isFinite(Number(x)));
      return valores.length ? valores.reduce((a,b)=>a+Number(b),0) : null;
    };
    return {
      estado: ficha.estado, cve_ent_2d:id, ficha, filas,
      porFuente, porTipo, porAnio,
      impactosCENAPRED: {
        afectados_reportados: sumaConocida('personas_afectadas_reportadas'),
        fallecidos_reportados: sumaConocida('personas_fallecidas_reportadas'),
        danos_millones_mxn_nominales: sumaConocida('danos_millones_mxn_nominales')
      },
      advertencias: [
        'Los conteos de SSN son sismos instrumentales; no equivalen a desastres con impactos.',
        'Los conteos de CONAGUA son observaciones municipio-fecha, no episodios únicos de sequía.',
        'No sumar impactos CENAPRED a declaratorias ni a sismos SSN.',
        'Los daños de CENAPRED están en millones de pesos nominales; comparaciones históricas requieren ajuste de inflación.',
        'Los valores 0 proceden de la fuente; su ausencia real de daños requiere corroboración.'
      ]
    };
  }
  async obtenerLimites() {return this.json('WEB_mexico_limites_32_estados_inegi_ligero.geojson');}
  async cargarSismosEstado(estado) {
    const id = this.clave(estado);
    const obj = await this.json(`MX3_SSN_puntos_estado_${id}.json`);
    return obj.registros.map(([f, lat,lon,magnitud,profundidad_km]) => ({
      fecha: `${String(f).slice(0,4)}-${String(f).slice(4,6)}-${String(f).slice(6,8)}`,
      latitud:lat,longitud:lon,magnitud,profundidad_km
    }));
  }
  async cargarSemaforoEstado(estado) {
    const id = this.clave(estado);
    const [datos,dict] = await Promise.all([
      this.json(`MX3_CONAGUA_municipios_estado_${id}.json`),
      this.json('MX3_CONAGUA_diccionario_compacto.json')
    ]);
    return {fechas:dict.fechas, codigos:dict.codigos, municipios:datos.municipios};
  }
  async serieMunicipioSequia(estado,cvegeoMunicipio) {
    const obj = await this.cargarSemaforoEstado(estado);
    const mun = obj.municipios.find(x => x.cvegeo_municipio === String(cvegeoMunicipio));
    if (!mun) return {municipio: null, observaciones: [], mensaje:'Datos no disponibles para el municipio solicitado'};
    return {municipio:mun.municipio, cvegeo_municipio:mun.cvegeo_municipio,
      observaciones: [...mun.serie].map((v,i) => ({fecha:obj.fechas[i],categoria:obj.codigos[v]}))};
  }
}
