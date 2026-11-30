# LAS TAPIAS — ETAPA 2 / BASE CARTOGRÁFICA

## Archivos de entrada
- TURISMO_LAS_TAPIAS_DEPURADO.kmz: fuente principal y autoridad para ubicaciones y categorías.
- Las_Tapias_Turismo_Datos.geojson: geometrías extraídas, en WGS84 (EPSG:4326), coordenadas [longitud, latitud].

## Inventario comprobado
- GASTRONÓMICOS: 4 puntos, 0 líneas
- NATURALEZA: 13 puntos, 0 líneas
- PRODUCTOS REGIONALES: 5 puntos, 0 líneas
- ALOJAMIENTOS: 5 puntos, 0 líneas
- CULTURA Y RECREACIÓN: 10 puntos, 0 líneas
- CIRCUITOS CICLISTAS: 0 puntos, 2 líneas
- CIRCUITO RELIGIOSO: 5 puntos, 1 líneas
- CAMINO DEL VINO: 6 puntos, 1 líneas
- CAMINO DEL OLIVO: 7 puntos, 1 líneas

Total: 55 puntos y 5 líneas. No fusionar automáticamente ubicaciones coincidentes: pueden pertenecer a varias categorías.

## Encargo para Codex
1. Leer y validar el GeoJSON; conservar intactos nombre, categoría, descripción y coordenadas de cada elemento. No inventar ni desplazar puntos.
2. Crear una base geográfica del área efectivamente cubierta por los datos, incluyendo la localidad y el entorno turístico. Calcular y reportar extensión, escala tentativa y sistema de coordenadas proyectado apropiado para mediciones locales.
3. Obtener capas de contexto desde fuentes geográficas identificadas y documentadas: vialidad (con jerarquías), hidrografía, localidades, límites y relieve cuando estén disponibles. Diferenciar datos confirmados de los ausentes. No simular ni dibujar geometrías no verificadas.
4. Preparar un proyecto QGIS reproducible, si el entorno dispone de QGIS; en caso contrario entregar GeoPackage o GeoJSON por capas y un script reproducible para generar los SVG.
5. Exportar SVG vectorial organizado en grupos: vialidad, hidrografía, relieve, localidades, puntos turísticos (por categoría) y circuitos. Preservar el trazado original de los cinco recorridos.
6. Generar un informe de control: recuento por capa, duplicaciones de coordenadas, nombres faltantes, errores de geometría, fuentes utilizadas, licencias y límites de precisión.
7. No diseñar todavía el folleto A3, ni elegir identidad gráfica, paleta, tipografías o iconografía. La dirección gráfica se define en una etapa posterior.

## Entregables
- Proyecto GIS o capas geográficas editables.
- SVG base con grupos claramente identificados.
- Informe técnico de fuentes y control de calidad.
- Scripts utilizados para reproducir el trabajo.

## Criterio de aceptación
Coincidencia 1:1 de los 60 elementos geográficos originales; ninguna geometría desplazada, eliminada o inventada; capas editables; fuentes de contexto documentadas.