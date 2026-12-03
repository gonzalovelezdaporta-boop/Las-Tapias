# Editor web del plano turístico de Las Tapias

## Instalación y ejecución

Desde la rama `editor-mapa-turistico`, con Node.js 22 o posterior:

```sh
cd editor
npm ci
npm run dev
```

Abrí la dirección indicada por Vite. Para revisar la compilación de producción, ejecutá `npm run build` y `npm run preview`. El resultado está en `editor/dist` y se sirve como sitio estático. Los archivos importados y los proyectos guardados permanecen en el navegador. El editor funciona sin servidor propio, cuenta de usuario ni proveedor comercial de teselas.

## Uso

1. **Importar.** Elegí uno o varios KMZ, KML o GeoJSON. Cada archivo se agrega como un árbol de capas. El informe registra los recuentos y los estilos que requieren revisión.
2. **Mapas base.** La galería muestra siete variantes de la base local de OpenStreetMap y relieve HGT, con una vista previa de cada una. Se puede alternar entre ellas y el estilo importado. Los estilos y las geometrías turísticas se mantienen al cambiar de base.
3. **Capas.** Arrastrá el nombre de una capa por encima o por debajo de otra dentro del mismo grupo. La primera fila queda al frente. Los botones de orden sirven también con teclado y el control **Agrupar** permite mover una capa a otro grupo. Dentro de una capa mixta, las líneas y los polígonos quedan detrás de los símbolos de esa misma capa.
4. **Símbolos y etiquetas.** El control **Escala global de los íconos** multiplica todos los tamaños turísticos. El radio de una capa o un elemento se puede cambiar con su deslizador o numéricamente en milímetros. El tamaño y la separación del número se ajustan en **Símbolos y números**. También se pueden modificar el color, el trazo, el relleno y la posición de las etiquetas.
5. **Lámina A3 vertical.** Seleccioná el marco del mapa para acercar, alejar, centrar por coordenadas, ajustar a las referencias o usar la vista **Mapa**. **Desplazar mapa dentro del marco** habilita el arrastre y la rueda sobre ese marco. **Bloquear encuadre** protege la vista. Podés cambiar la posición, el ancho y el alto del mapa y de la columna de referencias con el tirador o los campos en milímetros. En **Página** se editan los márgenes y la visibilidad de las guías.
6. **Referencias.** La columna lista el número, el símbolo y el nombre de cada punto visible dentro de los marcos de la lámina. La numeración es continua para los puntos del KMZ, en el orden de recorrido de las carpetas de origen. El índice de importación se conserva aparte e incluye las geometrías no numeradas. La lista agrupa por capa y mantiene el orden de los números aunque se reordenen las capas de dibujo. Los nuevos archivos continúan la numeración del proyecto. Podés cambiar encabezados, ocultar categorías y ajustar tamaño, interlineado y separación. Si la columna desborda, la lámina lo indica y el PDF queda pendiente hasta ajustar el marco.
7. **PDF.** **Exportar PDF** descarga una página A3 vertical de **297 × 420 mm**. Usa la misma escena y los mismos encuadres que la vista de lámina. Los símbolos PNG originales y las imágenes agregadas conservan su formato raster. Los elementos cartográficos SVG compatibles se mantienen como vectores. La interfaz y la lámina piden Arial, con Liberation Sans como alternativa. El PDF incrusta **Liberation Sans**, libre y métricamente compatible, porque el proyecto no distribuye una copia con licencia de Arial.
8. **Guardar.** **Guardar** escribe en IndexedDB. **Archivo de proyecto** descarga un `.tapias` para reabrir desde **Importar**. Se conservan el orden de capas, encuadres, bloqueo, numeración, símbolos y composición. Al abrir una lámina anterior, sus marcos se adaptan de horizontal a vertical sin cambiar sus contenidos. Los proyectos anteriores sin índice de importación conservan la numeración según el orden recuperado de sus capas.

### Paisajístico ilustrado

En **Mapas base**, elegí **Paisajístico ilustrado**. El estilo se guarda con el proyecto y comparte el encuadre de cada marco A3 con su PDF. Solo cambia la representación del fondo. Las capas turísticas, sus nombres, íconos, recorridos, orden y numeración se mantienen.

La referencia visual es el JPEG de tonos oliva y gris incorporado en el commit `0bfd54f`. Se tomaron de allí la jerarquía de caminos marfil, los bordes agua azul grisáceo, las curvas finas, el sombreado de bajo contraste y el tejido urbano gris. [Referencia paisajística](https://github.com/gonzalovelezdaporta-boop/Las-Tapias/blob/0bfd54f/076e2534de3a0ac2e561da1ab9bab472.jpg)

| Componente | Fuente y tratamiento |
| --- | --- |
| Relieve | Teselas locales `S32W066.hgt.gz` y `S33W066.hgt.gz`. Se reproyectaron a EPSG:32720 y se compuso una superficie georreferenciada de 660 × 1236 muestras a unos 30 m por píxel, con sombreado derivado de pendientes y textura de papel. La imagen de referencia queda fuera de la cartografía. La versión y licencia específicas de las teselas no están consignadas en los archivos, como indica el informe de la base. |
| Caminos, agua y curvas | Geometrías existentes en el editor. Los ejes viales y la hidrografía proceden de © colaboradores de OpenStreetMap, ODbL 1.0. Las curvas se derivaron del relieve HGT. Rutas, calles, caminos rurales, senderos y pasos peatonales se distinguen por grosor, borde y patrón. Ríos y arroyos conservan sus ejes. [Atribución y licencia OSM](https://www.openstreetmap.org/copyright) |
| Tejido urbano | 786 manzanas censales de 2010 de Las Tapias, Villa Dolores, Villa de las Rosas, San Javier y Yacanto, Luyaba y La Paz. Se conservaron los vértices del GeoJSON WGS84 publicado por OpenDataCordoba a partir del geoportal provincial. El repositorio de distribución declara Unlicense. Las manzanas representan tejido censal histórico. [Origen de los datos](https://github.com/OpenDataCordoba/mapas-de-cordoba/tree/28572ddd8f97431205738f0cd3bdf7e270db3636) · [Licencia del repositorio](https://github.com/OpenDataCordoba/mapas-de-cordoba/blob/28572ddd8f97431205738f0cd3bdf7e270db3636/LICENSE) |
| Cobertura vegetal y edificios | El extracto disponible carece de inventario de árboles, polígonos verificados de vegetación y huellas individuales de edificios. El estilo excluye las copas ilustrativas del preset anterior. La textura oliva representa terreno sombreado. Para incorporar monte y espacios abiertos hace falta cobertura de suelo verificada, por ejemplo IDECOR 2024–2025. Para incorporar superficies de edificios hace falta un extracto de huellas con cobertura comprobada. Para ubicar copas individuales hace falta un inventario de arbolado u ortofotos con relevamiento. [Cobertura y uso de suelo de IDECOR](https://www.idecor.gob.ar/mapas/mapa-cobertura-y-uso-de-suelo-2024-2025/) · [Huellas abiertas de edificios de Microsoft, cobertura parcial](https://github.com/microsoft/SouthAmericaBuildingFootprints) |

El PDF mantiene vectoriales las manzanas, curvas, caminos, agua y circuitos. El sombreado del relieve se incrusta como imagen georreferenciada. [Captura del editor](../previsualizaciones/Las_Tapias_Paisajistico.png)

#### Regeneración de los insumos

Descargá los seis archivos `<localidad>_manzanas_2010.geojson` del [directorio fijado de OpenDataCordoba](https://github.com/OpenDataCordoba/mapas-de-cordoba/tree/28572ddd8f97431205738f0cd3bdf7e270db3636/hackathONG-2015/procesamiento_zip/geojson) en una carpeta local. Usá los nombres `las-tapias`, `villa-dolores`, `villa-de-las-rosas`, `san-javier-yacanto`, `luyaba` y `la-paz`. Desde la raíz, ejecutá `/usr/bin/python3 editor/preparar_paisaje.py /ruta/a/manzanas` con GDAL, NumPy, SciPy y Pillow. El editor y GitHub Pages usan los assets versionados y completos.

### Estilos propios y compatibilidad

En **Mapas base → Estilo propio** se puede cargar un JSON o una URL HTTPS accesible mediante CORS.

- **Styling Wizard:** las reglas JSON de Google se traducen a la base vectorial local. Se aplican color, visibilidad, grosor, luminosidad y saturación en las categorías que tienen equivalente local. El editor informa las reglas que no puede aplicar. La traducción usa datos OSM y HGT.
- **MapLibre v8:** admite fondo, relleno, línea y círculo sobre GeoJSON WGS84, tanto incrustado como servido por HTTPS. Admite pintura fija y filtros simples. Los estilos con teselas vectoriales o raster, sprites externos, expresiones dinámicas o claves de API requieren una conversión previa. La atribución declarada se conserva en la lámina y en el PDF.

## Datos y alcance de la etapa 1

- El arranque abre directamente `TURISMO LAS TAPIAS.kmz` del 3 de diciembre de 2026, con 57 puntos y cuatro circuitos repartidos en nueve carpetas. El KMZ no trae polígonos y contiene un registro vacío sin geometría. El informe del editor muestra esa omisión y las 57 asignaciones de íconos, resueltas a partir de 20 archivos PNG del KMZ. Se mantienen los nombres, las descripciones, los colores y las referencias de estilo. La navegación y la lámina proyectan WGS84 a UTM 20S, apropiada para Las Tapias y el entorno. Las coordenadas de entrada quedan en WGS84 y las modificaciones son decisiones explícitas del editor.
- El GeoJSON anterior permanece en el repositorio. La capa **Archivo · catálogo anterior**, oculta por defecto, conserva los cuatro registros con nombre que no figuran en el nuevo KMZ: Alojamiento Boca del Río, POSADA EN LAS TAPIAS TRANSLASIERRAS, La pista karting y Circuito Religioso. La ortografía actualizada de la posada y las nuevas denominaciones del KMZ se muestran tal como llegaron. Los proyectos guardados se reabren tal como estaban. **Abrir edición actualizada → Descargar copia y abrir** guarda un respaldo descargable y prepara una lámina con el catálogo nuevo.
- La base incluye vialidad, senderos, hidrografía, límites, localidades y curvas de nivel derivados del GeoPackage. Las bandas de elevación se generalizaron a partir de las teselas HGT. La paleta **Serrana ilustrada** toma de la referencia Yilan el verde salvia, las copas turquesas, el agua celeste y la jerarquía de caminos marfil con borde tenue. Las copas son motivos vectoriales editables en la capa **Monte serrano · trama ilustrativa**. Sus posiciones se distribuyen según la altitud, con claros en torno a localidades. Son una trama gráfica y carecen de precisión botánica. El agua, las calles y los límites mantienen su geometría de origen. El extracto OSM original carece de edificios, manzanas y polígonos de vegetación. Se pueden importar como capas adicionales con datos verificados. [Licencia ODbL y atribución de OpenStreetMap](https://www.openstreetmap.org/copyright)
- Los KML y KMZ conservan las carpetas, los nombres, las descripciones, los estilos normales reconocidos y los íconos PNG, JPEG o SVG locales compatibles. Los vínculos externos y los estilos incompatibles se registran para reemplazo manual. NetworkLinks, overlays, modelos, tracks especiales, efectos SVG complejos y contenido de terceros vinculado requieren preprocesamiento. El formato de importación GeoJSON admite geometrías simples, múltiples y colecciones, así como grupos declarados en `layerPath`, `layer` o `category`.
- Pendiente para una segunda etapa: edición topológica avanzada, ilustración de hitos y vegetación basada en relevamientos de mayor detalle, tipografía de diseño más amplia, mejor colocación cartográfica en agrupaciones densas y pruebas físicas de color y plegado.

## Pruebas y publicación

```sh
cd editor
npx playwright install chromium
npm test
```

La suite verifica el catálogo inicial contra los nombres, las coordenadas, los estilos y los archivos PNG del KMZ actualizado. La prueba de compatibilidad anterior toma el KMZ original de la rama `main`. Si solo existe en la rama remota, configurá `KMZ_ORIGINAL_REF=origin/main`. Para usar un Chromium instalado, configurá `CHROMIUM_PATH` con su ruta. La suite comprueba importación, jerarquías, edición, guardado, reapertura, una sola página A3 vertical y fuentes del PDF.

El workflow **Editor cartográfico · GitHub Pages** compila el sitio, corre las pruebas y publica `editor/dist` desde `editor-mapa-turistico`. Pages ya tiene **GitHub Actions** como origen. El entorno **github-pages** ya admite la rama `editor-mapa-turistico`. Un push activa el flujo y, tras las pruebas, **Publicar** informa la URL efectiva. [Editor en GitHub Pages](https://gonzalovelezdaporta-boop.github.io/Las-Tapias/)
