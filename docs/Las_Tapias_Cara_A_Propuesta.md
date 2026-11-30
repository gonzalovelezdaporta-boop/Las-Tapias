# Las Tapias · Cara A · propuesta gráfica

La previsualización es una composición preliminar para aprobar la dirección gráfica. Tiene proporciones de A3 horizontal (420 × 297 mm) y se exportó a 240 ppp. El mapa principal ocupa la mayor parte de la hoja. A su derecha, el esquema regional muestra los recorridos de Vino y Olivo. La leyenda inferior reúne las nueve categorías, los símbolos numerados y las muestras de línea de los cinco circuitos.

## Paisaje y señalización

La referencia Yilan Green Expo 2015 orientó el tratamiento en planta, los verdes suaves, las agrupaciones de copas, la hidrografía celeste, los caminos claros y la leyenda por color sobre blanco. El relieve se sombreó a partir de las teselas HGT existentes. Las manchas y copas de vegetación son ilustraciones ambientales, sin valor de inventario de cobertura vegetal. Las rutas RP 14, RN 20 y RN 148, las localidades, los cursos y las superficies de agua proceden de la cartografía existente de OpenStreetMap.

Cada punto mantiene el color de su estilo original de My Maps. Las formas distinguen categorías que comparten color. Los números corresponden al orden en el GeoJSON, por lo que hay saltos en las posiciones de los cinco recorridos. Los recorridos conservan sus colores originales y se distinguen mediante patrones de trazo. Los números de lugares próximos o coincidentes se desplazan gráficamente con líneas guía que señalan sus anclajes geográficos. Las coordenadas, los nombres, las categorías y los vértices proceden del GeoJSON original, proyectado a UTM 20S para la composición.

## Qué muestra cada mapa

El mapa principal usa un encuadre rectangular a escala aproximada **1:86.400**. La ampliación hacia el norte incorpora el conjunto de Boca del Río. Incluye **50 puntos** y cuatro circuitos completos: Circuito 1, Circuito 2, Circuito Religioso y Circuito del Vino. También muestra el tramo del Camino del Olivo que pasa por el entorno inmediato.

El esquema regional tiene escala propia y repite el **Camino del Vino y el Camino del Olivo completos**, con sus 13 puntos asociados. Incluye los cinco puntos que quedan fuera del mapa principal:

| N.º | Atractivo |
| ---: | --- |
| 55 | Chacras de Luyaba |
| 56 | Olivate |
| 57 | Sierra Pura |
| 58 | Abra de los Olivos |
| 59 | OLIVIDA |

El esquema usa el contexto disponible en el GeoPackage. La densidad de vialidad e hidrografía depende de la cobertura del extracto de OpenStreetMap. En el paisaje también quedan franjas con fondo neutro donde las teselas no aportan elevación.

## Pliegues y revisión

Las guías verticales están a 105, 210 y 315 mm desde el borde izquierdo. La horizontal está a 148,5 mm desde el borde superior. El PNG guarda esas posiciones en sus metadatos y deja los píxeles libres de líneas de plegado. Las guías editables siguen en el SVG de encuadre anterior. El PNG es una imagen de revisión y carece de guías editables propias.

El SVG definitivo queda para después de la aprobación gráfica. Para regenerar el PNG desde la raíz del repositorio, ejecutar `/usr/bin/python3 scripts/generar_propuesta_cara_a.py` con GDAL, Matplotlib, NumPy, SciPy, Pillow, pyproj y la fuente Noto Color Emoji.
