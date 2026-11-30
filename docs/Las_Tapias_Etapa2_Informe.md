# Las Tapias · Base cartográfica turística

## Estado de la entrega

Avance cartográfico con los 60 registros turísticos del repositorio. La red vial, la hidrografía, el relieve, las localidades y los límites administrativos están pendientes de incorporar. Los grupos de contexto del SVG están vacíos. Los puntos turísticos con nombres de embalses, arroyos o senderos conservan su clasificación y geometría de origen.

| Archivo | Contenido |
| --- | --- |
| `cartografia/Las_Tapias_Base.qgz` | Proyecto QGIS con capas por categoría y referencias relativas al GeoPackage. |
| `cartografia/Las_Tapias_Base.gpkg` | Puntos y circuitos en WGS84 y UTM 20S, con sus atributos y el índice de la entidad original. |
| `vectores/Las_Tapias_Base.svg` | Grupos editables, subgrupos turísticos por categoría y un objeto vectorial por registro. |
| `scripts/` | Consulta de Overpass, descarga de insumos, generación y validación de capas, SVG y proyecto QGIS. |

Abrir el QGZ y mantener el GPKG en el mismo directorio. QGIS presenta ocho capas de categorías de puntos y cuatro de circuitos. Las dos capas WGS84 están en un grupo inicialmente oculto. En el SVG, los grupos son elementos `g` con identificadores y etiquetas de capa de Inkscape. Los identificadores permiten ubicar cada registro en el panel de capas de Illustrator. Cada circuito tiene un único objeto de trazado. Los puntos superpuestos se pueden seleccionar en sus grupos respectivos.

## Cobertura y referencia espacial

| Extensión | Oeste | Sur | Este | Norte |
| --- | ---: | ---: | ---: | ---: |
| Inventario turístico (grados) | −65,1886486 | −32,2207166 | −65,0138170 | −31,9111841 |
| Ventana de trabajo (grados) | −65,202 | −32,231 | −65,000 | −31,900 |
| Envolvente proyectada (m) | 291 761,10 | 6 431 832,11 | 311 547,84 | 6 468 903,66 |

El área de trabajo cubre el inventario completo y deja un margen exterior. La envolvente UTM mide aproximadamente 19,79 × 37,07 km. Se eligió WGS84 / UTM zona 20S (EPSG:32720), cuya franja longitudinal de 66° O a 60° O contiene toda el área. GDAL/PROJ transforma las coordenadas de cada vértice en el mismo orden. Los originales EPSG:4326 también se almacenan por separado y conservan la precisión de los valores de entrada. La proyección habilita mediciones métricas y la precisión posicional sigue dependiendo de la captura original.

La escala técnica tentativa del SVG es 1:100 000 a su tamaño nativo de 197,87 × 370,72 mm. El SVG guarda en sus metadatos el EPSG, el origen métrico de la esquina superior izquierda y la inversión del eje vertical. Las coordenadas de los objetos se expresan como metros desde ese origen. El documento queda preparado para una revisión técnica antes de componer el folleto.

## Control de calidad

| Categoría | Puntos | Circuitos |
| --- | ---: | ---: |
| Gastronómicos | 4 | 0 |
| Naturaleza | 13 | 0 |
| Productos regionales | 5 | 0 |
| Alojamientos | 5 | 0 |
| Cultura y recreación | 10 | 0 |
| Circuitos ciclistas | 0 | 2 |
| Circuito religioso | 5 | 1 |
| Camino del Vino | 6 | 1 |
| Camino del Olivo | 7 | 1 |
| **Total** | **55** | **5** |

- Correspondencia 1:1 con el GeoJSON mediante `source_index` (posición de origen desde 1). Se verificaron los nombres, categorías, descripciones, identificadores de estilo y fuente, y la igualdad exacta de las coordenadas en WGS84.
- Se volvieron a calcular las geometrías UTM para verificar su igualdad con el GeoPackage y se compararon los objetos SVG, vértice a vértice, con una tolerancia de 0,000001 m por redondeo de serialización. Los cinco circuitos conservan sus 17, 21, 13, 63 y 52 vértices, respectivamente.
- No se detectaron nombres vacíos ni geometrías vacías o inválidas. El **Circuito del Vino** (registro 52) es válido pero no simple según GEOS. Se conservó su geometría sin aplicar correcciones topológicas.
- **Tres coincidencias exactas entre categorías**, conservadas según la fuente. Truchas Boca del Río (4 y 18), Bodega Finca Las Breas (20 y 46) y Le Sommelier - Fábrica de aceite de oliva (21 y 54). «INGRESO LAS TAPIAS» aparece en tres registros con coordenadas distintas.
- El GeoPackage superó la comprobación de integridad de SQLite y abrió con GDAL 3.10.3. Se reabrió el QGZ en QGIS 3.40.6 y se comprobaron los grupos de capas, su validez y los recuentos por grupo. Inkscape 1.4 leyó los objetos SVG. La importación con Adobe Illustrator queda sin verificar en este entorno.
- SHA-256 del GeoJSON de origen: `eff814ae08ba88bcc08b0d78cedb847e202d83ef00981ada1f7fd054cb743b5c`. La fuente no declara licencia, método de levantamiento ni precisión posicional. Estos datos deberán confirmarse para la publicación y la verificación en terreno.

## Fuentes de contexto y cobertura pendiente

Los intentos de descarga de Overpass, la API de OSM y las teselas de elevación recibieron HTTP 403 por la política de salida del entorno. La configuración publicada rechazó ampliar el acceso. Tampoco se pudo descargar el servicio provincial WFS desde este entorno. Ninguna de esas fuentes fue incorporada a los archivos entregados.

| Tema | Fuente prevista y condiciones | Alcance y limitación |
| --- | --- | --- |
| Vialidad, hidrografía y localidades | © colaboradores de OpenStreetMap, ODbL 1.0. [Licencia y atribución](https://www.openstreetmap.org/copyright) | Se dispone de una consulta espacial de Overpass. Su resultado requiere revisar continuidad, cobertura, clasificación y actualidad. La consulta selecciona vías con `highway`, cursos con `waterway`, aguas cerradas en vías simples y asentamientos de clases seleccionadas. Los lugares en relaciones y multipolígonos de agua requieren integración adicional. |
| Límites administrativos | OpenStreetMap, ODbL 1.0. Para validación jurisdiccional se puede contrastar con [Unidades Territoriales del IGN](https://datos.gob.ar/dataset/ign-unidades-territoriales) y el [Mapa Base Córdoba](https://www.idecor.gob.ar/mapas-cordoba-mapa-base-cordoba/), verificando licencia por recurso. | La consulta conserva los tramos administrativos georreferenciados publicados por OSM. Su cobertura no garantiza que todos los límites municipales estén disponibles. |
| Relieve | Teselas HGT de 1 segundo de arco de [Mapzen Terrain Tiles / AWS Open Data](https://registry.opendata.aws/terrain-tiles/). Para la región, el catálogo identifica [SRTM](https://www.earthdata.nasa.gov/data/instruments/srtm) como fuente de elevación. Consultar los créditos por fuente en [Mapzen Terrain Tiles](https://www.mapzen.com/documentation/terrain-tiles/attribution/). | El script prevé una malla remuestreada de 30 m, interpolación bilineal y curvas de 25 m de intervalo. La resolución de malla no expresa exactitud vertical. Las cotas no sustituyen una mensura. |

## Reproducción

Con Python 3 de QGIS, GDAL con sus utilidades de línea de comandos y pyproj, desde la raíz:

```sh
/usr/bin/python3 scripts/construir_base.py --solo-turismo
```

Cuando se disponga de acceso a las fuentes, descargar los tres insumos a un directorio externo al repositorio y ejecutar el modo de contexto:

```sh
bash scripts/descargar_contexto.sh /ruta/a/insumos
/usr/bin/python3 scripts/construir_base.py --insumos /ruta/a/insumos
```

El script imprime el inventario, coincidencias, extensión y huellas de los insumos utilizados. El modo de contexto quedó preparado y pendiente de verificar con descargas reales y contraste territorial.
