# Las Tapias · Base cartográfica turística

## Estado de la entrega

Base cartográfica con los 60 registros turísticos originales, la red vial, la hidrografía, las localidades y los límites administrativos disponibles en el extracto de OpenStreetMap, y curvas de nivel derivadas de dos teselas HGT. Se integraron los tres insumos locales de la rama `Plano-turismo`.

| Archivo | Contenido |
| --- | --- |
| `cartografia/Las_Tapias_Base.qgz` | Proyecto QGIS con capas por categoría y referencias relativas al GeoPackage. |
| `cartografia/Las_Tapias_Base.gpkg` | Diez capas de contexto en UTM 20S, más puntos y circuitos en WGS84 y UTM 20S, con sus atributos e índice de origen. |
| `vectores/Las_Tapias_Base.svg` | Grupos editables, subgrupos turísticos por categoría y un objeto vectorial por registro. |
| `scripts/` | Consulta de Overpass, descarga de insumos, generación y validación de capas, SVG y proyecto QGIS. |

Abrir el QGZ y mantener el GPKG en el mismo directorio. QGIS presenta ocho capas de categorías de puntos y cuatro de circuitos. Las dos capas WGS84 están en un grupo inicialmente oculto. El contexto territorial se distribuye en diez capas. En el SVG, los grupos son elementos `g` con identificadores y etiquetas de capa de Inkscape. Los identificadores permiten ubicar cada registro en el panel de capas de Illustrator. Cada circuito tiene un único objeto de trazado. Los puntos superpuestos se pueden seleccionar en sus grupos respectivos.

## Cobertura y referencia espacial

| Extensión | Oeste | Sur | Este | Norte |
| --- | ---: | ---: | ---: | ---: |
| Inventario turístico (grados) | −65,1886486 | −32,2207166 | −65,0138170 | −31,9111841 |
| Ventana de trabajo (grados) | −65,202 | −32,231 | −65,000 | −31,900 |
| Envolvente proyectada (m) | 291 761,10 | 6 431 832,11 | 311 547,84 | 6 468 903,66 |

El área de trabajo cubre el inventario completo y deja un margen exterior. La envolvente UTM mide aproximadamente 19,79 × 37,07 km. Se eligió WGS84 / UTM zona 20S (EPSG:32720), cuya franja longitudinal de 66° O a 60° O contiene toda el área. GDAL/PROJ transforma las coordenadas de cada vértice en el mismo orden. Los originales EPSG:4326 también se almacenan por separado y conservan la precisión de los valores de entrada. La proyección habilita mediciones métricas y la precisión posicional sigue dependiendo de la captura original.

La escala técnica tentativa del SVG es 1:100 000 a su tamaño nativo de 197,87 × 370,72 mm. El SVG guarda en sus metadatos el EPSG, el origen métrico de la esquina superior izquierda y la inversión del eje vertical. Las coordenadas de los objetos se expresan en puntos del documento. Los metadatos registran los metros de terreno por punto para recuperar las coordenadas UTM. El documento queda preparado para una revisión técnica antes de componer el folleto.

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
- El GeoPackage superó la comprobación de integridad de SQLite y abrió con GDAL 3.10.3. Se reabrió el QGZ en QGIS 3.40.6 y se comprobaron 24 capas válidas, sus recuentos y las rutas relativas desde otra carpeta. Inkscape 1.4 leyó los 4 906 objetos geográficos del SVG. La importación con Adobe Illustrator queda sin verificar en este entorno.
- SHA-256 del GeoJSON de origen: `eff814ae08ba88bcc08b0d78cedb847e202d83ef00981ada1f7fd054cb743b5c`. La fuente no declara licencia, método de levantamiento ni precisión posicional. Estos datos deberán confirmarse para la publicación y la verificación en terreno.

## Capas de contexto y cobertura

| Capa | Registros | Resultado y alcance |
| --- | ---: | --- |
| Rutas | 128 | Ejes y enlaces principales de OSM. |
| Caminos principales | 159 | Vías secundarias y terciarias, con sus enlaces. |
| Caminos secundarios | 481 | Caminos sin clasificación vial superior y caminos rurales etiquetados como `track`. |
| Calles y accesos | 1 453 | Calles residenciales, accesos de servicio y vías locales. |
| Sendas y otras vías | 94 | Incluye sendas, senderos peatonales y otros elementos de la red del extracto. |
| Cursos de agua | 182 | Ríos, arroyos, canales, acequias, drenajes y diques etiquetados. |
| Superficies de agua | 6 | Polígonos cerrados presentes en el extracto. Las masas de agua en relaciones multipolígono y las ausentes del extracto requieren otra consulta. |
| Localidades y referencias | 23 | Incluye Las Tapias, Chuchiras, Luyaba, San Javier, Villa Dolores y otros asentamientos. Para un nomenclátor exhaustivo se necesita contraste con una fuente oficial. |
| Límites administrativos | 262 | Tramos recortados, incluidos los de la Comuna de Las Tapias. Los tramos compartidos pueden figurar en varias relaciones. La verificación jurídica y catastral requiere fuentes oficiales. |
| Curvas de nivel | 2 058 | Intervalo de 25 m, cotas representadas de 500 a 1 175 m. Cobertura completa de la ventana WGS84 a la resolución del insumo. |

Los recuentos corresponden a objetos de salida. El recorte puede dividir una misma entidad OSM en varios tramos. El extracto no informó errores de servidor y el proceso no omitió geometrías OSM inválidas. Todas las geometrías de salida superaron la validación. La cobertura de la red vial y la hidrografía refleja el inventario disponible en OSM y no certifica relevamiento exhaustivo. La continuidad y la clasificación pueden contrastarse con el [Mapa Base Córdoba](https://www.idecor.gob.ar/mapas-cordoba-mapa-base-cordoba/) y el [catálogo de Unidades Territoriales del IGN](https://datos.gob.ar/dataset/ign-unidades-territoriales).

El mosaico HGT se reproyectó con interpolación bilineal a la envolvente UTM completa de 660 × 1 236 celdas de aproximadamente 30 × 30 m. Se contaron 13 370 celdas sin datos en la envolvente UTM, todas fuera de la ventana WGS84. Para extender el relieve a esas esquinas del encuadre se necesitan teselas vecinas al este. El intervalo entre curvas y la resolución de malla son parámetros de representación y procesamiento. La exactitud vertical no está certificada.

## Procedencia y licencias

- `export.json`. Exportación de Overpass API, instantánea OSM del 30 de noviembre de 2026 a las 16:33:06 de Argentina (19:33:06 UTC). © colaboradores de OpenStreetMap, ODbL 1.0, según los metadatos del insumo. [Licencia y atribución](https://www.openstreetmap.org/copyright)
- `S32W066.hgt.gz` y `S33W066.hgt.gz`. Teselas HGT locales de 3 601 × 3 601 muestras y 1 segundo de arco, compatibles con el formato SRTM. Los archivos no documentan distribuidor, versión, datum vertical ni licencia. La procedencia específica y los términos de reutilización quedan por confirmar antes de publicar el folleto. [Referencia del formato y programa SRTM](https://www.earthdata.nasa.gov/data/instruments/srtm)

| Insumo local | SHA-256 |
| --- | --- |
| `export.json` | `04cb11d5e50d8a5f2a38baea4cd53a3d5b7860c7e60773236a428d3c33f42a97` |
| `S32W066.hgt.gz` | `f3b3768554bd4535d86bb07d19b45b5a69c4c404b1ec0f57eaea827accfbe3e6` |
| `S33W066.hgt.gz` | `f5612a8def4b79142bd9c4a0e873a2f182d726ffd0053074ade4da35ba285a93` |

## Reproducción

Con Python 3 de QGIS, GDAL con sus utilidades de línea de comandos, NumPy y pyproj, ejecutar desde la raíz de la rama:

```sh
/usr/bin/python3 scripts/construir_base.py --insumos .
```

El script reconoce `export.json` y mantiene compatibilidad con `osm.json`, nombre usado por `descargar_contexto.sh`. Si existen ambos, se puede especificar `--osm export.json`. La ejecución local usa los tres insumos del repositorio sin hacer consultas de red. El informe JSON de salida incluye inventario, coincidencias, extensión, cobertura del relieve y huellas de los insumos.
