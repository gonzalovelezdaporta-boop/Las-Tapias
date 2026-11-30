#!/usr/bin/python3
"""Construye y verifica la base SIG. Ejecutar con Python de QGIS y GDAL."""
import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import json
import math
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import sys
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET

from osgeo import gdal, ogr, osr
from pyproj import Transformer


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "datos/Las_Tapias_Turismo_Datos.geojson"
EPSG = 32720
BBOX = (-65.202, -32.231, -65.000, -31.900)
SVG = "http://www.w3.org/2000/svg"
INK = "http://www.inkscape.org/namespaces/inkscape"
TRANSFORM = Transformer.from_crs(4326, EPSG, always_xy=True)
LAYERS = {
    "relieve": ("Relieve · curvas de nivel", "#a1a1a1", 10),
    "agua_superficies": ("Hidrografía · superficies", "#858585", 12),
    "hidrografia": ("Hidrografía · cursos", "#646464", 18),
    "limites": ("Límites administrativos", "#777777", 18),
    "vialidad_rutas": ("Vialidad · rutas", "#393939", 32),
    "vialidad_principal": ("Vialidad · caminos principales", "#565656", 25),
    "vialidad_secundaria": ("Vialidad · caminos secundarios", "#707070", 18),
    "vialidad_calles": ("Vialidad · calles y accesos", "#828282", 13),
    "vialidad_sendas": ("Vialidad · sendas y otras vías", "#929292", 10),
    "localidades": ("Localidades y referencias", "#4a4a4a", 34),
    "circuitos": ("Circuitos turísticos", "#202020", 29),
    "puntos": ("Puntos turísticos", "#202020", 38),
}


SVG_STROKE_POINTS = {
    "vialidad_rutas": 2,
    "vialidad_principal": 1.5,
    "vialidad_secundaria": 1,
    "vialidad_calles": 0.5,
    "vialidad_sendas": 0.25,
    "hidrografia": 0.75,
    "relieve": 0.25,
    "limites": 0.5,
}

def reference(epsg):
    srs = osr.SpatialReference()
    srs.ImportFromEPSG(epsg)
    srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return srs


def geometry(kind, coordinates):
    return ogr.CreateGeometryFromJson(json.dumps({"type": kind, "coordinates": coordinates}))


def create_layer(db, name, epsg, kind, fields):
    layer = db.CreateLayer(name, reference(epsg), kind)
    for field, data_type in fields.items():
        layer.CreateField(ogr.FieldDefn(field, data_type))
    return layer


def insert(layer, geom, fields):
    feature = ogr.Feature(layer.GetLayerDefn())
    feature.SetGeometry(geom)
    for key, val in fields.items():
        feature.SetField(key, val)
    if layer.CreateFeature(feature) != ogr.OGRERR_NONE:
        raise RuntimeError(f"No se pudo guardar en {layer.GetName()}")


def project_geometry(geom):
    projected = geom.Clone()
    if projected.Transform(osr.CoordinateTransformation(reference(4326), reference(EPSG))):
        raise RuntimeError("Error de reproyección")
    return projected


def road_class(highway):
    base = highway.removesuffix("_link")
    if base in {"motorway", "trunk", "primary"}:
        return "vialidad_rutas"
    if base in {"secondary", "tertiary"}:
        return "vialidad_principal"
    if base in {"unclassified", "track"}:
        return "vialidad_secundaria"
    if base in {"living_street", "residential", "service", "road"}:
        return "vialidad_calles"
    return "vialidad_sendas"


def members(elem):
    """Extrae tramos continuos de Overpass sin unir vértices separados por nulos."""
    runs, current = [], []
    for coord in elem.get("geometry", []) + [None]:
        if coord is None:
            if len(current) >= 2:
                runs.append(current)
            current = []
        else:
            current.append((coord["lon"], coord["lat"]))
    return runs


def osm_layers(db, path, frame):
    fields = {key: ogr.OFTString for key in ("osm_id", "name", "class", "tags")}
    layers = {
        key: create_layer(db, key, EPSG, kind, fields)
        for key, kind in {
            "vialidad_rutas": ogr.wkbLineString, "vialidad_principal": ogr.wkbLineString,
            "vialidad_secundaria": ogr.wkbLineString, "vialidad_calles": ogr.wkbLineString,
            "vialidad_sendas": ogr.wkbLineString, "hidrografia": ogr.wkbLineString,
            "agua_superficies": ogr.wkbPolygon, "limites": ogr.wkbLineString,
            "localidades": ogr.wkbPoint,
        }.items()
    }
    data = json.loads(path.read_text())
    if data.get("remark") or not data.get("elements"):
        raise ValueError(f"Respuesta de Overpass incompleta o vacía: {data.get('remark')}")
    issues = Counter()

    def write(key, shape, elem, class_name, tags=None):
        if not shape.IsValid():
            issues[key] += 1
            return
        clipped = shape.Intersection(frame)
        if clipped is None or clipped.IsEmpty():
            return
        tags = tags or elem["tags"]
        props = {
            "osm_id": f"{elem['type']}/{elem['id']}",
            "name": tags.get("name", ""), "class": class_name,
            "tags": json.dumps(tags, ensure_ascii=False, sort_keys=True),
        }
        expected = layers[key].GetGeomType()

        def save_parts(part):
            if part.GetGeometryType() == expected:
                insert(layers[key], project_geometry(part), props)
            elif part.GetGeometryName().startswith("MULTI") or part.GetGeometryName() == "GEOMETRYCOLLECTION":
                for subpart in part:
                    save_parts(subpart)

        save_parts(clipped)

    administrative_ways = set()
    for elem in data["elements"]:
        if elem["type"] == "relation" and elem.get("tags", {}).get("boundary") == "administrative":
            for member in elem.get("members", []):
                if member["type"] == "way":
                    administrative_ways.add(member["ref"])
                    for run in members(member):
                        write("limites", geometry("LineString", run), elem,
                              elem["tags"].get("admin_level", "administrative"))
    for elem in data["elements"]:
        tags = elem.get("tags", {})
        if elem["type"] == "node" and "place" in tags:
            write("localidades", geometry("Point", [elem["lon"], elem["lat"]]), elem, tags["place"])
        if elem["type"] != "way":
            continue
        for run in members(elem):
            line = geometry("LineString", run)
            if "highway" in tags:
                write(road_class(tags["highway"]), line, elem, tags["highway"])
            if tags.get("waterway") not in (None, "riverbank"):
                write("hidrografia", line, elem, tags["waterway"])
            if (tags.get("natural") == "water" or tags.get("waterway") == "riverbank") and run[0] == run[-1] and len(run) >= 4:
                write("agua_superficies", geometry("Polygon", [run]), elem, tags.get("water", "water"))
            if tags.get("boundary") == "administrative" and elem["id"] not in administrative_ways:
                write("limites", line, elem, tags.get("admin_level", "administrative"))
            if "place" in tags and run[0] == run[-1] and len(run) >= 4:
                poly = geometry("Polygon", [run])
                if poly.IsValid():
                    write("localidades", poly.PointOnSurface(), elem, tags["place"])
    return data["osm3s"]["timestamp_osm_base"], dict(issues)


def contours(db, source, work, bounds):
    tiles = []
    for name in ("S32W066", "S33W066"):
        tile = work / f"{name}.hgt"
        with gzip.open(source / f"{name}.hgt.gz") as fi, tile.open("wb") as fo:
            shutil.copyfileobj(fi, fo)
        if tile.stat().st_size != 3601 * 3601 * 2:
            raise ValueError(f"Tamaño inesperado para {name}; se requiere una malla de 1 segundo de arco")
        tiles.append(tile)
    mosaic = work / "mosaico.vrt"
    surface = work / "superficie.tif"
    lines = work / "curvas.gpkg"
    left, bottom, right, top = bounds
    columns, rows = math.ceil((right-left)/30), math.ceil((top-bottom)/30)
    subprocess.run(["gdalbuildvrt", "-q", str(mosaic), *map(str, tiles)], check=True)
    subprocess.run(["gdalwarp", "-q", "-t_srs", f"EPSG:{EPSG}", "-te", *map(str, bounds),
                    "-ts", str(columns), str(rows), "-r", "bilinear",
                    str(mosaic), str(surface)], check=True)
    raster = gdal.Open(str(surface))
    band = raster.GetRasterBand(1)
    missing_rows, missing_cols = (band.ReadAsArray() == band.GetNoDataValue()).nonzero()
    inverse = Transformer.from_crs(EPSG, 4326, always_xy=True)
    x = left + (missing_cols + 0.5) * (right-left) / columns
    y = top - (missing_rows + 0.5) * (top-bottom) / rows
    lon, lat = inverse.transform(x, y)
    west, south, east, north = BBOX
    missing_inside = int(((west <= lon) & (lon <= east) & (south <= lat) & (lat <= north)).sum())
    subprocess.run(["gdal_contour", "-q", "-i", "25", "-a", "elev_m", "-f", "GPKG",
                    str(surface), str(lines)], check=True)
    contour_data = ogr.Open(str(lines))
    original = contour_data.GetLayer()
    layer = db.CopyLayer(original, "relieve")
    if layer.GetFeatureCount() == 0:
        raise ValueError("El modelo de elevación no produjo curvas")
    elevations = [feature["elev_m"] for feature in layer]
    return {
        "columnas": columns, "filas": rows, "celdas_sin_datos": len(missing_rows),
        "celdas_sin_datos_en_ventana_wgs84": missing_inside,
        "resolucion_m": [(right-left)/columns, (top-bottom)/rows],
        "intervalo_m": 25, "cota_min_m": min(elevations), "cota_max_m": max(elevations),
    }


def add_tourism(db, features):
    fields = {"source_index": ogr.OFTInteger}
    fields.update({key: ogr.OFTString for key in features[0]["properties"]})
    counts = Counter()
    duplicates = defaultdict(list)
    missing = []
    nonsimple = []
    for kind, name, ogr_kind in (
        ("Point", "puntos", ogr.wkbPoint), ("LineString", "circuitos", ogr.wkbLineString),
    ):
        original = create_layer(db, f"{name}_wgs84", 4326, ogr_kind, fields)
        projected = create_layer(db, name, EPSG, ogr_kind, fields)
        for idx, item in enumerate(features, 1):
            geom = item["geometry"]
            if geom["type"] != kind:
                continue
            props = item["properties"]
            if props.keys() != fields.keys() - {"source_index"}:
                raise ValueError(f"Esquema de atributos inesperado en elemento {idx}")
            shape = geometry(kind, geom["coordinates"])
            if shape.IsEmpty() or not shape.IsValid():
                raise ValueError(f"Geometría inválida en elemento {idx}")
            if not props["name"].strip():
                missing.append(idx)
            if kind == "Point":
                duplicates[tuple(geom["coordinates"])].append({"id": idx, **props})
            elif not shape.IsSimple():
                nonsimple.append({"id": idx, "name": props["name"], "vertices": len(geom["coordinates"])})
            counts[(props["category"], kind)] += 1
            fields_value = {"source_index": idx, **props}
            insert(original, shape, fields_value)
            insert(projected, project_geometry(shape), fields_value)
    if sum(counts.values()) != len(features) or len({k[0] for k in counts}) != 9:
        raise ValueError("Inventario turístico inesperado")
    return {
        "inventario": {cat: {kind: counts[cat, kind] for kind in ("Point", "LineString")}
                       for cat in sorted({key[0] for key in counts})},
        "coincidencias": [{"coordenadas": xy, "registros": rows}
                          for xy, rows in duplicates.items() if len(rows) > 1],
        "nombres_faltantes": missing,
        "lineas_no_simples": nonsimple,
    }


def svg_export(db, target, bounds, sources, scale=100000):
    ET.register_namespace("", SVG)
    ET.register_namespace("inkscape", INK)
    left, bottom, right, top = bounds
    base_pt_per_m = 72 / (25.4 * 100)
    pt_per_m = base_pt_per_m * (100000 / scale)
    width_pt = f"{(right - left) * pt_per_m:.12f}"
    height_pt = f"{(top - bottom) * pt_per_m:.12f}"
    # Las dimensiones físicas y el viewBox hacen que una unidad SVG mida un punto.
    root = ET.Element(f"{{{SVG}}}svg", {
        "viewBox": f"0 0 {width_pt} {height_pt}",
        "width": f"{width_pt}pt", "height": f"{height_pt}pt",
    })
    ET.SubElement(root, f"{{{SVG}}}title").text = "Las Tapias · Base cartográfica"
    ET.SubElement(root, f"{{{SVG}}}metadata").text = json.dumps({
        "epsg": EPSG, "origen_x_y": [left, top], "ejes_svg": ["este", "sur"],
        "unidad_svg": "pt", "metros_por_unidad_svg": 1 / pt_per_m, "escala_nominal": scale,
        "fuentes_externas": sources,
    })

    def group(parent, label, group_id):
        return ET.SubElement(parent, f"{{{SVG}}}g", {
            "id": group_id, f"{{{INK}}}groupmode": "layer", f"{{{INK}}}label": label,
        })

    def svg_length(meters):
        return f"{meters * pt_per_m:.12f}"

    def style_length(meters):
        return f"{meters * base_pt_per_m:.12f}"

    def series(shape):
        return " ".join(f"{svg_length(x-left)},{svg_length(top-y)}" for x, y in shape.GetPoints())

    def draw(parent, shape, color, width, stroke_pattern=None):
        kind = shape.GetGeometryName()
        if kind == "POINT":
            x, y = shape.GetPoint_2D()
            return ET.SubElement(parent, f"{{{SVG}}}circle", {
                "cx": svg_length(x-left), "cy": svg_length(top-y), "r": str(width), "fill": color,
            })
        attrs = {"stroke": color, "stroke-width": str(width), "stroke-linejoin": "round",
                 "stroke-linecap": "round", "fill": "none"}
        if stroke_pattern:
            attrs["stroke-dasharray"] = stroke_pattern
        if kind == "LINESTRING":
            attrs["d"] = "M" + series(shape)
        elif kind == "POLYGON":
            attrs.update({"d": " ".join("M" + series(ring) + "Z" for ring in shape),
                          "fill": "#ededed", "fill-rule": "evenodd"})
        else:
            raise ValueError(f"Tipo SVG sin soporte: {kind}")
        return ET.SubElement(parent, f"{{{SVG}}}path", attrs)

    for key, (label, color, width) in LAYERS.items():
        stroke_width = SVG_STROKE_POINTS.get(key)
        width = str(stroke_width) if stroke_width is not None else style_length(width)
        parent = group(root, label, key)
        layer = db.GetLayerByName(key)
        if layer is None:
            continue
        categories = {}
        for feature in layer:
            destination = parent
            if key in {"circuitos", "puntos"}:
                cat = feature["category"]
                if cat not in categories:
                    categories[cat] = group(parent, cat, f"{key}-categoria-{len(categories)+1}")
                destination = categories[cat]
            shape = feature.GetGeometryRef()
            mark = draw(destination, shape, color, width,
                        f"{style_length(100)} {style_length(45)}" if key in {"circuitos", "limites"} else None)
            mark.set("id", f"{key}-{feature['source_index'] if key in {'puntos', 'circuitos'} else feature.GetFID()}")
            name = str(feature["elev_m"]) + " m" if key == "relieve" else feature["name"]
            if name:
                ET.SubElement(mark, f"{{{SVG}}}title").text = name
            if key == "localidades" and name:
                ET.SubElement(destination, f"{{{SVG}}}text", {
                    "x": mark.attrib["cx"], "y": mark.attrib["cy"], "dx": style_length(55),
                    "dy": style_length(-55), "font-size": style_length(145), "fill": color,
                }).text = name
    ET.indent(root)
    ET.ElementTree(root).write(target, encoding="utf-8", xml_declaration=True)


def check_outputs(db_path, svg_path, features):
    with sqlite3.connect(db_path) as conn:
        if conn.execute("PRAGMA integrity_check").fetchone() != ("ok",):
            raise RuntimeError("Fallo de integridad SQLite")
    db = ogr.Open(str(db_path))
    root = ET.parse(svg_path).getroot()
    if list(root.iter(f"{{{SVG}}}image")):
        raise RuntimeError("El SVG contiene imágenes raster")
    metadata = json.loads(root.findtext(f"{{{SVG}}}metadata"))
    origin_x, origin_y = metadata["origen_x_y"]
    meters_per_unit = metadata["metros_por_unidad_svg"]
    marks = {mark.attrib["id"]: mark for mark in root.iter() if "id" in mark.attrib}
    for layer in db:
        layer_name = layer.GetName()
        if layer_name in LAYERS and layer_name not in {"puntos", "circuitos"}:
            group = marks[layer_name]
            count = sum(element.tag in {f"{{{SVG}}}path", f"{{{SVG}}}circle"} for element in group)
            if count != layer.GetFeatureCount():
                raise RuntimeError(f"Recuento incorrecto en el grupo SVG {layer_name}")
        for feature in layer:
            geom = feature.GetGeometryRef()
            if geom is None or geom.IsEmpty() or not geom.IsValid():
                raise RuntimeError(f"Geometría de salida inválida en {layer.GetName()} / {feature.GetFID()}")
    for key, kind, total in (("puntos", "Point", 55), ("circuitos", "LineString", 5)):
        original = db.GetLayerByName(f"{key}_wgs84")
        projected = db.GetLayerByName(key)
        if original.GetFeatureCount() != total or projected.GetFeatureCount() != total:
            raise RuntimeError(f"Recuento incorrecto en {key}")
        by_index = {f["source_index"]: f for f in projected}
        for feature in original:
            idx = feature["source_index"]
            expected = features[idx-1]
            fields = expected["properties"]
            shape = feature.GetGeometryRef()
            actual = [*shape.GetPoint_2D()] if kind == "Point" else [list(xy) for xy in shape.GetPoints()]
            if actual != expected["geometry"]["coordinates"] or any(feature[k] != v for k, v in fields.items()):
                raise RuntimeError(f"No coincide con el original: {idx}")
            copy = by_index[idx]
            if not copy.GetGeometryRef().Equals(project_geometry(shape)) or any(copy[k] != v for k, v in fields.items()):
                raise RuntimeError(f"No coincide con la transformación: {idx}")
            mark = marks[f"{key}-{idx}"]
            projected_shape = copy.GetGeometryRef()
            if kind == "Point":
                vertices = [projected_shape.GetPoint_2D()]
                xy_svg = [(float(mark.attrib["cx"]), float(mark.attrib["cy"]))]
            else:
                vertices = projected_shape.GetPoints()
                xy_svg = [tuple(map(float, pair.split(","))) for pair in mark.attrib["d"][1:].split()]
            if len(xy_svg) != len(vertices) or any(
                math.hypot(x - origin_x - sx * meters_per_unit, origin_y - y - sy * meters_per_unit) > 1e-6
                for (x, y), (sx, sy) in zip(vertices, xy_svg)
            ):
                raise RuntimeError(f"El trazado proyectado no coincide con el SVG: {idx}")
    if len([key for key in marks if key.startswith(("puntos-", "circuitos-")) and "-categoria-" not in key]) != 60:
        raise RuntimeError("Inventario incorrecto en SVG")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--insumos", type=Path, help="Directorio con las teselas HGT y osm.json o export.json")
    parser.add_argument("--osm", type=Path, help="Ruta explícita al export de Overpass")
    parser.add_argument("--solo-turismo", action="store_true", help="Generar avance explícitamente sin fuentes externas")
    args = parser.parse_args()
    if bool(args.insumos) == args.solo_turismo:
        parser.error("Indicar --insumos o --solo-turismo")
    if args.osm and args.solo_turismo:
        parser.error("--osm requiere --insumos")
    features = json.loads(SOURCE.read_text(encoding="utf-8"))["features"]
    coordinates = [xy for item in features for xy in (
        [item["geometry"]["coordinates"]] if item["geometry"]["type"] == "Point"
        else item["geometry"]["coordinates"])]
    db_path = ROOT / "cartografia/Las_Tapias_Base.gpkg"
    svg_path = ROOT / "vectores/Las_Tapias_Base.svg"
    qgis_path = ROOT / "cartografia/Las_Tapias_Base.qgz"
    db_path.parent.mkdir(exist_ok=True)
    svg_path.parent.mkdir(exist_ok=True)
    west, south, east, north = BBOX
    if any(not (west < x < east and south < y < north) for x, y in coordinates):
        raise ValueError("El área de trabajo no cubre todo el inventario turístico")
    frame = geometry("Polygon", [[(west, south), (east, south), (east, north),
                                  (west, north), (west, south)]])
    bounds = TRANSFORM.transform_bounds(*BBOX, densify_pts=21)
    with TemporaryDirectory(prefix="las-tapias-") as temp:
        work = Path(temp)
        temp_db = work / db_path.name
        temp_svg = work / svg_path.name
        db = ogr.GetDriverByName("GPKG").CreateDataSource(str(temp_db))
        report = add_tourism(db, features)
        report["sha256_geojson"] = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
        report["fuentes_externas"] = {}
        if not args.solo_turismo:
            osm_path = args.osm or args.insumos / "osm.json"
            if not args.osm and not osm_path.exists():
                osm_path = args.insumos / "export.json"
            date, issues = osm_layers(db, osm_path, frame)
            report["malla_relieve"] = contours(db, args.insumos, work, bounds)
            report["fuentes_externas"] = {
                "timestamp_osm": date, "geometrias_osm_invalidas_omitidas": issues,
                "atribucion_osm": "© colaboradores de OpenStreetMap · ODbL 1.0 · https://www.openstreetmap.org/copyright",
                "sha256": {path.name: hashlib.sha256(path.read_bytes()).hexdigest()
                           for path in (osm_path, args.insumos / "S32W066.hgt.gz",
                                        args.insumos / "S33W066.hgt.gz")},
            }
        report["capas"] = {layer.GetName(): layer.GetFeatureCount() for layer in db}
        xs, ys = zip(*coordinates)
        report["extension_turismo_wgs84"] = [min(xs), min(ys), max(xs), max(ys)]
        report["extension_wgs84"] = BBOX
        report["extension_proyectada_m"] = bounds
        svg_export(db, temp_svg, bounds, report["fuentes_externas"])
        db = None
        check_outputs(temp_db, temp_svg, features)
        shutil.copyfile(temp_db, db_path)
        shutil.copyfile(temp_svg, svg_path)
    subprocess.run(
        [sys.executable, str(ROOT / "scripts/generar_proyecto_qgis.py")],
        input=json.dumps({"gpkg": str(db_path), "qgz": str(qgis_path),
                          "bounds": bounds, "layers": report["capas"]}),
        text=True, check=True,
        env={**os.environ, "OGR_SQLITE_JOURNAL": "DELETE"},
    )
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    ogr.UseExceptions()
    main()
