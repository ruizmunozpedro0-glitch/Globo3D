# Globo3D — ampliación de datos México V3 (diciembre de 2026)

## Estado real de esta entrega

**Datos, preparación, validación y un visor independiente:** incluidos. **Modificación del Globo3D 3D original:** no verificada ni realizada, porque el ZIP del usuario solo contenía notebooks y datasets; no había `index.html`, `script.js`, `style.css` ni código fuente de Globo3D. No se reconstruyó ni sustituyó la interfaz original. Se entrega un módulo JavaScript de integración y un visor 2D funcional para comprobar las fichas estatales.

Los archivos **mundiales 1990–2025 y sus 3,003 valores experimentales de Random Forest** se preservaron exactamente como estaban en el ZIP corregido anterior. No se entrenó un modelo nuevo ni se distribuyeron los totales nacionales por estado.

## Datos nuevos, tamaños y limitaciones

| Fuente | Cobertura | Archivo principal | Unidad real | Precaución |
|---|---|---|---|---|
| CENAPRED | 2000–2024 | `MX3_CENAPRED_estado_anio_tipo.json` | Registro de **impacto documentado** | No es necesariamente un fenómeno físico único; impactos agregados por fuente |
| SSN | 1990–2025 | `MX3_SSN_estado_anio_magnitud.json` | Sismo instrumental con epicentro dentro de polígono INEGI | Puede no haber daño; no sumar con CENAPRED |
| CONAGUA | 2003–2022 | `MX3_CONAGUA_estado_anio_categoria.json` | Observación **municipio-fecha** de semáforo de sequía | No equivale a un episodio individual ni a índices D0–D4 |
| CONAFOR | 2012–2025 | `WEB_mexico_conafor_estado_anio.json` | Registro de incendio forestal | No sumar con CENAPRED por posible solapamiento |
| Declaratorias | Fechas según archivos originales | `WEB_mexico_declaratorias_*` | Declaratoria administrativa | No sumar ni tratar como evento físico |
| INEGI | Población censal 2020 y límites 2025 | `WEB_mexico_limites_32_estados_inegi_ligero.geojson` | Estado | Población 2020 no es la de cada año histórico |

### Auditoría efectuada

- CENAPRED: 10,354 filas de origen; 5,037 en categorías seleccionadas de fenómenos naturales, 5,317 filas excluidas por otros tipos (accidentes, sucesos industriales, etc.). De los naturales, **7** son multiestatales o sin código estatal unívoco y **11** son duplicados exactos marcados; los 11 duplicados no se suman en los resúmenes, pero permanecen en el detalle para revisión. **5,019** registros sirven para los resúmenes por estado. Las fechas Excel se convirtieron desde fechas seriales y se conservaron las descripciones originales.
- SSN: **345,039** filas válidas del periodo solicitado; **7** líneas finales de metadatos descartadas; **205,855** epicentros verificados dentro de polígonos estatales; **139,184** sin asignación estatal por quedar fuera de los polígonos o por una ambigüedad espacial. Los sismos mar adentro no se asignaron al estado referido en una descripción geográfica. Hay magnitudes y coordenadas originales en el CSV completo.
- CONAGUA: **2,471** municipios, **240** fechas de semáforo mensual entre enero de 2003 y diciembre de 2022, **593,040** celdas municipio-fecha, de las cuales **1,152** no tienen categoría registrada. Se conservan los códigos de semáforo originales sin convertirlos a D0–D4. Un corte del 30 de septiembre de 2026 está entregado **aparte**, y no se mezcla con las series de 1990–2025.

### IMPORTANTE: significado de impactos y costos

- En CENAPRED, valores `0` son **cero registrado en la fuente**, no necesariamente prueba de ausencia de víctimas o daños; no se fabrican valores para los faltantes.
- Los daños de CENAPRED son **millones de pesos mexicanos nominales**, sin ajuste inflacionario. No confundir con dólares de EM-DAT ni comparar sumas históricas como valores reales ajustados.
- No sumar cantidades de afectados ni costos entre distintas fuentes. Excluir filas multiestatales de estadísticas de un solo estado cuando la fuente no desagrega los impactos.
- Los campos de municipio en CENAPRED se conservan como **texto**, no se les asignan claves municipales INEGI sin verificación. CONAGUA sí tiene códigos municipales oficiales de fuente.
- No confundir peligro/actividad física, desastre documentado y declaratoria gubernamental. Para una misma tormenta, podrían existir registros en varias bases; se muestran por separado.

## Carpetas

- `datos_web/`: JSON y GeoJSON de lectura directa en web (incluye los originales y tres JSON con RF).
- `datos_detalle/`: CSV completos limpios, con las columnas de impacto y coordenadas disponibles.
- `fuentes_originales/`: archivos originales entregados, Excel de CENAPRED, CSV exportado desde Excel para reproducir limpieza, CSV de SSN, históricos CONAGUA y ZIP antiguo verificado.
- `scripts/procesar_fuentes_mexico_v3.py`: procedimiento de limpieza, georreferenciación y exportaciones.
- `scripts/compactar_web_v3.py`: optimiza JSON por estado para carga bajo demanda.
- `globo3d_mexico_v3.js`: funciones de carga, filtros y consulta de estado.
- `Visor_Comprobacion_Mexico_V3.html`: prueba local para abrir un mapa 2D de 32 estados con datos interactivos, **no es el Globo3D original**.
- `documentacion/MX3_MATRIZ_DISPONIBILIDAD_32_ESTADOS_FUENTE_TIPO.csv`: 960 combinaciones de cobertura por fuente, entidad y tipo.
- `documentacion/MX3_AUDITORIA.json`, `MX3_FUENTES_OFICIALES.csv`: verificaciones y trazabilidad.

## Estructura de los JSON compactos

**SSN por estado:** `MX3_SSN_puntos_estado_XX.json` contiene `registros` en arrays de cinco posiciones: `[fecha_aaaammdd, latitud, longitud, magnitud, profundidad_km]`. No contiene afectados ni fallecidos. `XX` es el código de dos dígitos de INEGI.

**CONAGUA por estado:** `MX3_CONAGUA_municipios_estado_XX.json` contiene `municipios: [{cvegeo_municipio, municipio, serie}]`. `serie` tiene 240 caracteres; cada posición corresponde a la fecha del mismo índice en `MX3_CONAGUA_diccionario_compacto.json`, con códigos 0–5 y `x` para faltante. Esta estructura reduce mucho el tamaño de la web sin perder observaciones.

## Cómo ejecutar el visor de comprobación

1. Descomprimir `ENTREGA_WEB_GLOBO3D_MEXICO_V3.zip` en una carpeta.
2. Abrir una terminal **dentro de esa carpeta** y ejecutar `python -m http.server 8000`.
3. Abrir `http://localhost:8000/Visor_Comprobacion_Mexico_V3.html`.
4. Seleccionar Tabasco (`27`), Oaxaca (`20`), Chiapas (`07`) o cualquiera de los 32 estados. Aplicar filtros por año y por fuente.
5. El visor prueba clics, polígonos y recálculo de barras. **No es prueba del globo 3D original**.

## Cómo conectar el Globo3D de tus compañeros

```js
import { Globo3DMexicoV3 } from './globo3d_mexico_v3.js';
const mx = await new Globo3DMexicoV3('./datos_web/').init();

// Conectar a su evento real de clic en un polígono de estado:
function seleccionarEstadoEnGlobo(feature) {
  const clave = feature.properties.cve_ent_2d;
  const datos = mx.consultarEstado(clave, {anioInicio: 2010, anioFin: 2025});
  console.log(datos.ficha, datos.porFuente, datos.porTipo, datos.porAnio);
  // Actualizar sus tarjetas y gráficas con sus componentes existentes.
}

// Cargar puntos y semáforo SOLO cuando se necesiten:
const sismosTabasco = await mx.cargarSismosEstado('27');
const municipiosTabasco = await mx.cargarSemaforoEstado('27');
const municipio = await mx.serieMunicipioSequia('27', '27001');
```

La función `consultarEstado` **nunca** suma conteos de fuentes distintas en un único total. Para dibujar barras comparables o rankings, primero elegir una sola fuente/unidad de análisis. `null` debe mostrarse como «Datos no disponibles».

## Reproducibilidad

Paquetes Python: `pandas`, `numpy`, `geopandas`, `shapely`. La base original Excel de CENAPRED se extrajo con `artifact_tool` a un CSV incluido en `fuentes_originales/`; no se alteró la base original. Ejecutar desde esta carpeta:

```sh
python scripts/procesar_fuentes_mexico_v3.py
python scripts/compactar_web_v3.py
```

El paso de compactación es obligatorio para evitar cargar un JSON grande de todas las observaciones municipales en la web. No se necesita volver a entrenar Random Forest.

## Referencias de fuente

- CENAPRED / Atlas Nacional de Riesgos: https://www.atlasnacionalderiesgos.gob.mx/descargas/Basehistorica_2000_a_2024.xlsx
- SSN, Instituto de Geofísica de la UNAM: http://www2.ssn.unam.mx:8080/catalogo/ (DOI: 10.21766/SSNMX/EC/MX)
- CONAGUA, repositorio oficial de datos abiertos: https://datos.conagua.gob.mx/views/index_datos_abiertos.html
- INEGI, límites: https://gaia.inegi.org.mx/wscatgeo/v2/geo/mgee/

No se descargaron otras fuentes adicionales en esta actualización. Los datos CENAPRED, SSN y CONAGUA son exactamente los archivos proporcionados por la usuaria.
