#!/usr/bin/python3
"""Configura un proyecto QGIS con rutas relativas al GeoPackage."""
import json
import sys

from construir_base import EPSG, LAYERS
from qgis.core import (
    QgsApplication, QgsCoordinateReferenceSystem, QgsProject,
    QgsRectangle, QgsReferencedRectangle, QgsVectorLayer, QgsSingleSymbolRenderer, QgsVectorSimplifyMethod,
    QgsLineSymbol, QgsMarkerSymbol, QgsFillSymbol,
)

def qgis_project(db_path, target, bounds, context):
    app = QgsApplication([], False)
    app.initQgis()
    project = QgsProject.instance()
    project.setTitle("Las Tapias · Base cartográfica turística")
    crs = QgsCoordinateReferenceSystem(f"EPSG:{EPSG}")
    project.setCrs(crs)
    tree = project.layerTreeRoot()
    points = tree.addGroup("Puntos turísticos")
    circuits = tree.addGroup("Circuitos turísticos")
    backdrop = tree.addGroup("Contexto territorial")
    originals = tree.addGroup("Originales WGS84")
    for key in reversed(LAYERS):
        label, color, width = LAYERS[key]
        if key in {"puntos", "circuitos"}:
            layer = QgsVectorLayer(f"{db_path}|layername={key}", label, "ogr")
            categories = sorted(layer.uniqueValues(layer.fields().indexFromName("category")))
            for category in categories:
                escaped = category.replace("'", "''")
                add_qgis_layer(project, points if key == "puntos" else circuits, db_path,
                               key, category, color, width, f"category = '{escaped}'")
        elif key in context:
            add_qgis_layer(project, backdrop, db_path, key, label, color, width)
    for key in ("puntos_wgs84", "circuitos_wgs84"):
        add_qgis_layer(project, originals, db_path, key, key, "#202020", 30)
    originals.setItemVisibilityChecked(False)
    originals.setExpanded(False)
    project.viewSettings().setDefaultViewExtent(QgsReferencedRectangle(QgsRectangle(*bounds), crs))
    if not project.write(str(target)):
        raise RuntimeError("No se pudo guardar el proyecto QGIS")
    project.clear()


def add_qgis_layer(project, group, db, key, label, color, width, subset=None):
    layer = QgsVectorLayer(f"{db}|layername={key}", label, "ogr")
    if not layer.isValid() or (subset and not layer.setSubsetString(subset)):
        raise RuntimeError(f"Capa QGIS inválida: {key} / {label}")
    if layer.geometryType() == 0:
        symbol = QgsMarkerSymbol.createSimple({"name": "circle", "color": color,
                                               "size": str(width / 40), "outline_style": "no"})
    elif layer.geometryType() == 1:
        symbol = QgsLineSymbol.createSimple({"line_color": color,
                                            "line_width": str(width / 100),
                                            "line_style": "dash" if key in {"circuitos", "limites"} else "solid"})
    else:
        symbol = QgsFillSymbol.createSimple({"color": "#ededed", "outline_color": color})
    layer.setRenderer(QgsSingleSymbolRenderer(symbol))
    simplification = layer.simplifyMethod()
    simplification.setSimplifyHints(QgsVectorSimplifyMethod.NoSimplification)
    layer.setSimplifyMethod(simplification)
    project.addMapLayer(layer, False)
    group.addLayer(layer)


if __name__ == "__main__":
    config = json.load(sys.stdin)
    qgis_project(config["gpkg"], config["qgz"], config["bounds"], config["layers"])
