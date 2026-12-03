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

1. **Importar.** Elegí uno o varios archivos KMZ, KML o GeoJSON. La aplicación agrega cada archivo como un árbol de capas. El informe de importación detalla recuentos y referencias sin resolver.
2. **Editar el mapa.** Usá la rueda o los botones para acercar, el fondo o la mano para desplazar y la flecha para seleccionar. Mové un punto o los vértices de una línea o un polígono. También se puede seleccionar un elemento desde las propiedades de su capa y editar longitud y latitud con precisión. El mapa base viene con protección de geometría activada.
3. **Estilos.** Los controles permiten modificar trazos, rellenos, opacidad, tamaños, símbolos y etiquetas. Un cambio de estilo de capa aplica esa propiedad a sus descendientes. Una selección individual permite excepciones. Las etiquetas se pueden mover y ordenar por prioridad. Los SVG propios se incorporan como símbolos o elementos de la página.
4. **Lámina A3.** Mové un elemento de la hoja y ajustá su tamaño con el tirador de la esquina o los campos en milímetros. El menú **Agregar elemento** incluye mapa, leyenda, título, texto, escala, norte, imagen y recuadro. Para actualizar el encuadre de un marco, navegá primero en **Mapa** y seleccioná **Usar encuadre de la vista Mapa** en las propiedades del marco. La extensión del mapa queda guardada en la lámina. La leyenda tiene nombres, orden y visibilidad editables. Los márgenes y pliegues aparecen como guías de edición.
5. **PDF.** **Exportar PDF** descarga una página A3 horizontal de 420 × 297 mm sin abrir el diálogo de impresión. Usa la misma escena que la lámina, con fuentes incorporadas. Los elementos SVG compatibles se exportan como vectores. Las fotos conservan su resolución original. La calidad de impresión depende del tamaño al que se las coloque.
6. **Guardar.** **Guardar** escribe en IndexedDB del navegador. **Archivo de proyecto** genera un `.tapias` que podés reabrir desde **Importar**. Las dos opciones conservan las capas, el encuadre, los estilos y la composición. Deshacer y rehacer funcionan durante la sesión.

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

La suite verifica el catálogo inicial contra los nombres, las coordenadas, los estilos y los archivos PNG del KMZ actualizado. La prueba de compatibilidad anterior toma el KMZ original de la rama `main`. Si solo existe en la rama remota, configurá `KMZ_ORIGINAL_REF=origin/main`. Para usar un Chromium instalado, configurá `CHROMIUM_PATH` con su ruta. La suite comprueba importación, jerarquías, edición, guardado, reapertura, una sola página A3 y fuentes del PDF.

El workflow **Editor cartográfico · GitHub Pages** compila el sitio, corre las pruebas y publica `editor/dist` desde `editor-mapa-turistico`. Pages ya tiene **GitHub Actions** como origen. El entorno **github-pages** admite actualmente la rama `main`. Para habilitar la rama del editor, abrí **Settings → Environments → github-pages → Deployment branches and tags**, elegí **Add deployment branch or tag rule**, seleccioná **Branch** y agregá `editor-mapa-turistico`. Luego, en la ejecución más reciente de **Actions → Editor cartográfico · GitHub Pages**, seleccioná **Re-run failed jobs** si el trabajo de despliegue ya falló. El paso **Publicar** informa la URL efectiva cuando termina con éxito.
