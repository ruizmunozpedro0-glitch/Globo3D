# Observatorio de Desastres Naturales · Globo 3D (1990–2025)

**Instituto Tecnológico Superior de los Ríos · Análisis y Exploración de Datos**

Esta entrega **amplía la Actividad 5 existente**: mantiene HTML, CSS, JavaScript nativo, MapLibre GL JS 6.15.0, globo 3D, panel lateral animado, filtros de variable/años/tipos, mapa temático, leyenda, elevación opcional y gráficas SVG. No requiere React, npm, bases de datos ni backend para calcular Random Forest.

## 1. Ejecutar la aplicación en Windows (VS Code)

1. Descomprime este ZIP y abre la carpeta `Actividad2_Globo3D` con **Archivo → Abrir carpeta** en Visual Studio Code.
2. Abre **Terminal → Nueva terminal**.
3. Con esa carpeta abierta (la que contiene `index.html`), ejecuta:

   ```powershell
   py -m http.server 8000
   ```

   Si `py` no funciona, prueba `python -m http.server 8000`.
4. En Edge o Chrome abre **http://localhost:8000/**.
5. Detén el servidor con **Ctrl+C** cuando termines.

**IMPORTANTE:** NO abras `index.html` con doble clic (`file://`), porque `fetch()` y los módulos ES necesitan un servidor HTTP. **La primera carga requiere Internet**, ya que MapLibre GL JS se importa desde `unpkg.com` y el mapa base desde `demotiles.maplibre.org`. Los JSON y GeoJSON **son locales**, no dependen de servicios en línea.

Si aparece una pantalla en blanco, pulsa **F12 → Consola** y **F12 → Red**: comprueba que se puede descargar MapLibre, el estilo del mapa y los archivos `data/mundo/...`.

## 2. Cómo utilizarlo

### Globo mundial

- Arrastra para girar el globo y usa la rueda del ratón para acercarte o alejarte.
- Haz clic en un **país** para abrir el panel lateral con población, PIB, superficie y número de desastres registrados, seguido de indicadores con cobertura y gráficas.
- Alternativamente, utiliza **Consultar país o territorio** en el panel izquierdo. La lista permite consultar las **224 fichas**, incluso si alguna no tiene polígono representable en la cartografía.
- Prueba **1990–2025**, filtra por tipo de desastre y observa cómo cambian el mapa, la distribución por tipo, la evolución anual y las tarjetas de impacto.
- En **Origen de los indicadores**, cambia de **Solo reportado (predeterminado)** a **Reportado + Random Forest experimental**. En los gráficos de afectados/fallecidos se identifican los años con estimaciones y en las tarjetas se indica la cobertura.
- Usa **Mostrar elevación estadística** y **Restablecer filtros** según lo necesites.
- Vuelve a pulsar sobre un país ya elegido para cerrar el panel o selecciona otro país directamente.

### Vista estatal de México

1. Selecciona **México (MEX)** en el globo o en la lista. El botón **Enfocar México** solo mueve la cámara, no selecciona el país.
2. En el panel derecho, cambia **País completo** por **32 estados de México (INEGI)**.
3. Espera la carga local y haz clic sobre un estado delimitado en el globo o selecciónalo en **Seleccionar estado de México**.
4. Verás **población INEGI 2020**, incendios, superficie quemada en hectáreas, cobertura y declaratorias, más gráficas por año, causas y tipos de fenómeno.
5. La casilla **Mostrar capa adicional de inundación (atlas)** activa por separado una capa de **1,035 geometrías**. Se carga solo la primera vez que se solicita. Sus indicadores no sustituyen los límites estatales ni se interpretan como pronósticos.
6. Utiliza **Volver a México (vista nacional)** y, después, **Volver al globo mundial**.

**Advertencia temporal:** La serie CONAFOR estatal disponible en la entrega va de **2012 a 2025**. Para rangos anteriores sin observaciones se muestra **“Dato no disponible”**, nunca un cero fabricado. La población estatal es la del **Censo 2020**, no una serie anual.

## 3. Estructura (rutas relativas)

```text
Actividad2_Globo3D/
├── index.html                # Interfaz conservada, nuevos selectores
├── css/styles.css            # Diseño original + ampliaciones
├── js/mapa.js                # MapLibre: clic país/estado, capas y filtros
├── js/observatorio-datos.js  # Contrato real, índices, agregaciones y RF
├── js/panel.js               # Panel de país y de estado
├── js/graficas.js            # SVG temporal, barras, cobertura e impactos
├── js/filtros.js             # Variables y selectores originales
├── js/datos.js               # fetch y formato numérico
├── data/paises.geojson       # Polígonos mundiales ya existentes
├── data/mundo/              # 3 JSON mundiales _CON_RF
├── data/mexico/             # 9 datasets mexicanos + GeoJSON
├── tests/comprobar_datos.mjs # Pruebas automatizadas de integridad
├── REPORTE_PRUEBAS.md
└── scripts/                  # Utilidades originales conservadas
```

Se han conservado los datasets anteriores y utilidades originales que ya estaban en `Actividad5.zip`; ya no son la fuente de la nueva vista enriquecida.

## 4. Reglas de interpretación de los datos

- **Mundo:** los datos mundiales provienen de resúmenes preparados a partir de EM-DAT y fuentes generales. Las claves son `iso`, `anio_inicio`, `tipo_desastre`, `total_desastres`, `personas_afectadas_reportadas`, `personas_fallecidas_reportadas`, `danios_miles_usd_reportados`, `registros_con_*`, `poblacion`, `pib_usd_corrientes`, `superficie_km2`.
- **RF:** `afectados_con_rf_experimental` y `fallecidos_con_rf_experimental` **ya son la combinación** de datos documentados y estimaciones elegibles. Se usan *en lugar* del total reportado al activar RF. Se mantienen separados `registros_afectados_estimados_rf`, `registros_fallecidos_estimados_rf`, `registros_afectados_disponibles_rf` y `registros_fallecidos_disponibles_rf`. Ni la cantidad de desastres ni los daños económicos tienen imputación RF en esta entrega.
- **Cobertura:** se muestra la fracción de registros con dato sobre el total del filtro. Las cifras parciales no representan el total necesariamente. Los años sin observaciones de impacto aparecen como ausencias en la línea.
- **México:** los límites, fichas y series se relacionan estrictamente con `cve_ent_2d` normalizada a **dos dígitos** (01–32). Las fuentes CONAFOR y declaratorias no equivalen a eventos EM-DAT, por lo que no se suman con los registros mundiales. **Nunca se reparten predicciones nacionales RF entre estados**.
- **Riesgo de inundación:** se ofrece como capa adicional no analítica. La interpretación de campos como `INUNDEX`, `RINUN` o `GRADO_DE_M` debe verificarse con el diccionario del atlas antes de asignarles significado.

## 5. Cobertura cartográfica (limitación de la base original)

La base de polígonos `paises.geojson` original tiene **177 unidades**; **169 códigos ISO coinciden** con las **224 fichas** mundiales. Se conservaron esos polígonos para no cambiar la experiencia del globo. Los territorios sin polígono correspondiente están disponibles en la **lista de países/territorios** sin crear contornos falsos. Los polígonos que no tienen ficha se muestran en gris como datos no disponibles.

## 6. Pruebas

Las pruebas de agregación y validación de datos se pueden ejecutar con Node.js instalado:

```bash
node --experimental-default-type=module tests/comprobar_datos.mjs
```

Se comprueban **MEX, USA, JPN** y **Aguascalientes (01), Ciudad de México (09), Estado de México (15)**, además de integridad de registros, suma de tipos, cobertura RF, claves INEGI y filtros de periodo. Consulta `REPORTE_PRUEBAS.md`.

También se probaron en un navegador automatizado los controladores DOM reales (clic país simulado, selectores, modo RF, selección de estado, gráfica SVG, capa de inundación y regreso a la vista mundial) con una **simulación de la API de MapLibre**; no se verificó un render WebGL real porque el entorno de pruebas restringe las conexiones del navegador. Para completar esa prueba visual, abre localmente la web siguiendo los pasos de la sección 1.


## Actividad 6: integración de la interfaz (25–26 de noviembre de 2026)

Se conservó el proyecto original y se incorporaron ajustes de experiencia de uso:

- Encabezado y botones de navegación adaptables; botón **Mostrar/Ocultar filtros** en pantallas de hasta 760 px.
- Globo con espacio reservado en móvil, evitando que los controles de filtrado tapen el mapa.
- Panel contextual único: aparece al seleccionar un país, se actualiza con filtros y se oculta al deseleccionarlo.
- Foco de teclado visible, enlace **Saltar al globo**, nombres accesibles y estados `aria-expanded`/`aria-hidden`.
- Ajuste del canvas de MapLibre al redimensionarse y al terminar la transición, con respeto a movimiento reducido.
- No se modificaron datasets, unidades, imputaciones, modo RF, ni la lógica de selección de estados de México.

### Pruebas funcionales recomendadas en Chrome

1. Sin país seleccionado, el panel está oculto y el globo ocupa el espacio restante.
2. Selecciona México, cambia tipo de desastre y fechas; comprueba que el panel y las gráficas coincidan con los filtros.
3. Pulsa de nuevo México; se cierra el panel, sin restablecer los filtros.
4. Activa `RF experimental` y comprueba la etiqueta que identifica las estimaciones (no confundir con reportes reales).
5. Abre las herramientas de desarrollador en modo móvil de 390×844: **Mostrar filtros**, cambiar años, ocultarlos y seleccionar un país.
6. Comprueba la navegación con `Tab`, `Shift+Tab`, `Enter` y `Espacio`; observa el borde de foco visible.
7. Comprueba vista estatal de México y capa de inundación sin atribuir datos estatales a otros países.
8. Inspecciona la consola de JavaScript para detectar errores y guarda capturas para el reporte.

Las comprobaciones visuales y de accesibilidad con lector de pantalla deben completarse en el navegador real; las pruebas de datos automatizadas están en `tests/comprobar_datos.mjs`.

## Ajustes de interfaz (25 de noviembre de 2026)

- **Años escritos:** los controles de año inicial y final son campos numéricos. Solo se aceptan enteros de 1990 a 2025 y el inicial no puede superar al final. Tras escribir se actualizan los filtros; las entradas incompletas o inválidas muestran aviso.
- **Escala temática estatal de México:** al entrar a «32 estados de México (INEGI)» aparece un control independiente para colorear las 32 entidades según incendios registrados, hectáreas reportadas, declaratorias de desastre o declaratorias de emergencia. Los colores se recalculan para el periodo seleccionado, y la escala aparece en el panel territorial. Las fuentes estatales son mexicanas, no EM-DAT nacional.
- **Precaución sobre la escala:** las categorías expresan intensidad relativa del indicador seleccionado, **no riesgo predictivo**, exposición ni probabilidad futura. Para incendios y hectáreas hay datos en 2012–2025; no debe interpretarse que fuera de esos años hubo cero incendios.
- Los filtros mundiales, el modo RF y la elevación nacional conservan su funcionalidad previa. La nueva escala estatal afecta solo a la capa de relleno de estados; no se agregaron elevaciones estatales nuevas.

### Pruebas manuales sugeridas

1. Escribe `2000` y `2010` en los controles de años y comprueba que cambian el mapa y las estadísticas nacionales.
2. Prueba `1980`, `2028`, un campo vacío y un rango invertido; debe aparecer un aviso y mantenerse el último resultado válido.
3. Selecciona México y entra a «32 estados»; verifica sus colores y la nueva leyenda. Cambia a «Hectáreas reportadas» y comprueba que los colores se recalculan.
4. Cambia a un intervalo sin cobertura (por ejemplo 1990–2000) y selecciona incendios: los estados deben aparecer como sin dato, no como cero.
5. Regresa a «País completo» y verifica que el mapa mundial y el panel nacional se conservan.

## Ajustes del 1 de diciembre de 2026

Esta versión conserva los filtros y los datos del proyecto, con cinco mejoras de navegación:

1. **Altura temática automática:** ya no existe la casilla «Mostrar elevación». Solo se extruye el país seleccionado; al entrar a la vista de México por estados, solo se extruye el estado elegido. La altura es simbólica, se calcula sobre el indicador actual y **no equivale a una elevación topográfica ni a riesgo futuro**. Si el valor es cero o no disponible, la altura será cero.
2. **Botones territoriales:** al seleccionar México aparecen «País completo» y «Estados de México». Los demás países no muestran la navegación estatal. El segundo clic sobre el país sigue cerrando su análisis.
3. **Filtros ocultables:** el botón «Ocultar filtros / Mostrar filtros» está disponible también en equipos de escritorio. Ocultar el panel de filtros no elimina los valores seleccionados ni cambia el periodo.
4. **Tipos estatales con respaldo real:** los incendios/áreas quemadas provienen de CONAFOR (cobertura 2012–2025). Para declaratorias de desastre o emergencia aparece un segundo selector con los únicos tipos documentados en esos archivos (Geológico, Hidrometeorológico e Incendio Forestal). No se simulan categorías estatales ausentes ni se asumen equivalencias con EM-DAT mundial. El filtro por fenómeno modifica el color y la elevación del estado seleccionado y añade el recuento filtrado en la ficha; las gráficas estatales preexistentes muestran agregados generales, no el subtipo.
5. **Procedencia visible:** la vista estatal muestra los nombres de los archivos fuente usados; por ejemplo `WEB_mexico_conafor_estado_anio.json` y `WEB_mexico_declaratorias_desastre_estado_anio_tipo.json`.

### Pruebas recomendadas

- Seleccionar Brasil: verificar únicamente la extrusión de Brasil y el panel nacional.
- Seleccionar México: utilizar los dos botones para cambiar entre vista nacional y estatal.
- Seleccionar Tabasco en vista estatal: comprobar que solo Tabasco se eleva; cambiar «Indicador estatal» a «Declaratorias de desastre» y luego escoger un tipo disponible.
- Cambiar año inicial y final y observar los colores, alturas y valores estatales de ese periodo.
- Ocultar y volver a mostrar los filtros y verificar que no se restablezcan las fechas.
- Revisar la consola del navegador y registrar capturas reales para el reporte.

**Limitaciones:** aún no se dispone de un catálogo estatal exhaustivo de todos los desastres del país. No interpretar las declaratorias administrativas ni el conteo de incendios como el conjunto de eventos EM-DAT desagregados por entidad. La renderización 3D necesita validación en el navegador del equipo.


## Versión restaurada (01-12-2026)

Base: archivo original `Globo3D (3).zip`. Se conservan los datasets originales byte por byte. Se mantienen los botones País completo / Estados de México, la elevación automática de la selección y el apartado Fuentes y archivos utilizados en México. Se ocultan los botones redundantes de regreso y se retiraron los textos informativos solicitados. No se incorporan los filtros independientes del panel derecho creados en versiones posteriores.

## Integración México V3 (diciembre de 2026)

Se incorporó la ampliación V3 **sin reemplazar** los datos nacionales ni los 13 datasets mexicanos originales.

- Vista mundial: sin cambios de interacción, EM-DAT, Random Forest experimental, colores o cartografía base.
- Vista México / Estados: los 32 polígonos siguen procediendo de INEGI. Al seleccionar un estado se habilitan **Fuente V3** y **Tipo de fenómeno**; el periodo se toma de los campos globales de años. Se recalculan mapa estatal, elevación del estado seleccionado, tarjetas y dos gráficas (evolución anual y distribución de tipos).
- Se mantiene acceso desplegable al resumen y las gráficas originales de CONAFOR y declaratorias para comparar, **sin sumar fuentes**.
- La carga de fichas y series V3 se realiza al abrir la vista estatal, no al iniciar el globo; los puntos SSN y series municipales CONAGUA se consultan solo mediante sus botones.
- CENAPRED: 2000–2024, impactos documentados; daños en millones de pesos mexicanos nominales. SSN: 1990–2025, sismos con epicentro dentro de límites. CONAGUA: 2003–2022, observaciones municipio-fecha, **no** episodios de sequía ni categorías D0–D4. CONAFOR: 2012–2025, registros de incendios. Declaratorias: administrativas, no eventos físicos únicos.
- Datos V3 ubicados en `data/mexico_v3/`; módulo suministrado en `js/globo3d_mexico_v3.js` y visualizaciones en `js/mexico-v3-vistas.js`. Se preservó `data/mexico/` sin alterar un solo archivo.
- Las notas de fuente quedan disponibles en el panel y en `documentacion_mexico_v3/`.

Pruebas de lógica: ejecutar `node --experimental-default-type=module tests/comprobar_mexico_v3.mjs` y `node --experimental-default-type=module tests/comprobar_datos.mjs`.

**Pendiente de verificación local en navegador:** la carga de los tiles externos de MapLibre y el renderizado gráfico real con selección de estados. El entorno de construcción bloqueó la navegación a localhost, por lo que no se afirma que esta prueba visual esté superada.
