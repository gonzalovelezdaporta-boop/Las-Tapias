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

- El arranque incluye los 55 puntos y cinco circuitos en el GeoJSON del proyecto, con colores y categorías de My Maps. La navegación y la lámina proyectan WGS84 a UTM 20S, apropiada para Las Tapias y el entorno. Las coordenadas de entrada quedan en WGS84 y las modificaciones son decisiones explícitas del editor.
- La base incluye vialidad, senderos, hidrografía, límites, localidades y curvas de nivel derivados del GeoPackage. Las bandas de elevación de fondo se generalizaron a partir de las teselas HGT. El extracto OSM original carece de edificios, manzanas y polígonos de vegetación. Se pueden importar como capas adicionales con datos verificados. [Licencia ODbL y atribución de OpenStreetMap](https://www.openstreetmap.org/copyright)
- Los KML y KMZ conservan las carpetas, los nombres, las descripciones, los estilos normales reconocidos y los íconos PNG, JPEG o SVG locales compatibles. Los vínculos externos y los estilos incompatibles se registran para reemplazo manual. NetworkLinks, overlays, modelos, tracks especiales, efectos SVG complejos y contenido de terceros vinculado requieren preprocesamiento. El formato de importación GeoJSON admite geometrías simples, múltiples y colecciones, así como grupos declarados en `layerPath`, `layer` o `category`.
- Pendiente para una segunda etapa: edición topológica avanzada, ilustración editorial detallada del relieve y vegetación, tipografía de diseño más amplia, mejor colocación cartográfica en agrupaciones densas y pruebas físicas de color y plegado.

## Pruebas y publicación

```sh
cd editor
npx playwright install chromium
npm test
```

La prueba del KMZ toma el archivo original de la rama `main`. Si solo existe en la rama remota, configurá `KMZ_ORIGINAL_REF=origin/main`. Para usar un Chromium instalado, configurá `CHROMIUM_PATH` con su ruta. La suite comprueba importación, jerarquías, edición, guardado, reapertura, una sola página A3 y fuentes del PDF.

El workflow **Editor cartográfico · GitHub Pages** compila el sitio, corre las pruebas y publica `editor/dist` desde `editor-mapa-turistico`. En el repositorio, abrí **Settings → Pages** y seleccioná **GitHub Actions** como origen. En **Settings → Environments → github-pages**, habilitá despliegues de la rama `editor-mapa-turistico` si hay una restricción de ramas. Con Pages habilitado, un push sobre la rama con cambios en el editor ejecuta el workflow. El enlace se muestra en la ejecución de **Actions** y en **Settings → Pages**.
