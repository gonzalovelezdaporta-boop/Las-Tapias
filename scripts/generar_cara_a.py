#!/usr/bin/python3
"""Exporta la Cara A y clasifica el inventario por su distancia al centro."""
import json
import math
import xml.etree.ElementTree as ET

from construir_base import ROOT, SVG, ogr, svg_export

RADIUS = 10_000
WIDTH_MM = 420
HEIGHT_MM = 297
SCALE = 2 * RADIUS * 1000 / HEIGHT_MM
SODIPODI = "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"


def add_layout(root, center):
    metadata = root.find(f"{{{SVG}}}metadata")
    info = json.loads(metadata.text)
    info.update({
        "centro_utm_m": center.GetPoint_2D(),
        "centro_osm": "node/198458656",
        "radio_m": RADIUS,
        "pliegues_mm": {"verticales": [105, 210, 315], "horizontal": [148.5]},
    })
    metadata.text = json.dumps(info)
    root.find(f"{{{SVG}}}title").text = "Las Tapias · Cara A"
    _, _, width, height = map(float, root.get("viewBox").split())
    defs = ET.Element(f"{{{SVG}}}defs")
    clip = ET.SubElement(defs, f"{{{SVG}}}clipPath", {"id": "encuadre-10-km"})
    ET.SubElement(clip, f"{{{SVG}}}circle", {
        "cx": str(width / 2), "cy": str(height / 2), "r": str(height / 2),
    })
    root.insert(2, defs)
    for layer in root.findall(f"{{{SVG}}}g"):
        layer.set("clip-path", "url(#encuadre-10-km)")

    # Guías nativas de Inkscape, fuera del contenido imprimible del SVG.
    ET.register_namespace("sodipodi", SODIPODI)
    guides = ET.Element(f"{{{SODIPODI}}}namedview", {"id": "guias-plegado", "showguides": "true"})
    for index in range(1, 4):
        ET.SubElement(guides, f"{{{SODIPODI}}}guide", {
            "id": f"pliegue-vertical-{index}", "orientation": "1,0",
            "position": f"{width * index / 4},0",
        })
    ET.SubElement(guides, f"{{{SODIPODI}}}guide", {
        "id": "pliegue-horizontal", "orientation": "0,1", "position": f"0,{height / 2}",
    })
    root.insert(3, guides)


def write_inventory(db, center):
    rows = {"Dentro": [], "Fuera": [], "Parcial": []}
    cx, cy = center.GetPoint_2D()
    for layer, label in (("puntos", "Punto"), ("circuitos", "Circuito")):
        for feature in db.GetLayerByName(layer):
            shape = feature.GetGeometryRef()
            distance = center.Distance(shape)
            status = "Fuera" if distance > RADIUS else "Dentro"
            if status == "Dentro" and layer == "circuitos" and any(
                math.hypot(x - cx, y - cy) > RADIUS for x, y in shape.GetPoints()
            ):
                status = "Parcial"
            name = feature["name"].replace("|", r"\|")
            rows[status].append(f"| {label} | {feature['category']} | {name} | "
                                f"{feature['source_index']} | {distance / 1000:.3f} |")

    parts = [
        "# Las Tapias · Cara A · inventario del encuadre",
        "",
        "Hoja A3 horizontal (420 × 297 mm). Centro en el nodo OSM 198458656 de Las Tapias, "
        "en UTM 20S (EPSG:32720). El círculo de 20 km de diámetro ocupa los 297 mm de alto. "
        "Escala nominal de 1:67 340 al imprimir al 100 %. La máscara circular conserva "
        "los elementos completos en las capas editables.",
        "",
        "El círculo excede la ventana geográfica de la base territorial hacia el norte "
        "y, en menor medida, al este. La cobertura de contexto es incompleta en esos sectores.",
        "",
        "Los pliegues están a 105, 210 y 315 mm desde la izquierda y a 148,5 mm de altura. "
        "Se guardan como guías nativas de Inkscape y como metadatos del SVG. "
        "Otros editores pueden ignorar las guías al importar el mapa.",
    ]
    for status, features in rows.items():
        parts.extend(["", f"## {status} ({len(features)})", "",
                      "| Tipo | Categoría | Nombre | Registro | Distancia mínima (km) |",
                      "| --- | --- | --- | ---: | ---: |", *features])
    (ROOT / "docs/Las_Tapias_Cara_A_Encuadre.md").write_text("\n".join(parts) + "\n", encoding="utf-8")


def main():
    ogr.UseExceptions()
    db = ogr.Open(str(ROOT / "cartografia/Las_Tapias_Base.gpkg"))
    locality = db.GetLayerByName("localidades")
    locality.SetAttributeFilter("osm_id = 'node/198458656' AND name = 'Las Tapias'")
    feature = locality.GetNextFeature()
    if feature is None:
        raise ValueError("No se encontró el centro de Las Tapias")
    center = feature.GetGeometryRef()
    locality.SetAttributeFilter(None)
    cx, cy = center.GetPoint_2D()
    half_width = RADIUS * WIDTH_MM / HEIGHT_MM
    bounds = (cx - half_width, cy - RADIUS, cx + half_width, cy + RADIUS)
    base = ET.parse(ROOT / "vectores/Las_Tapias_Base.svg")
    sources = json.loads(base.findtext(f"{{{SVG}}}metadata"))["fuentes_externas"]
    target = ROOT / "vectores/Las_Tapias_Cara_A.svg"
    svg_export(db, target, bounds, sources, scale=SCALE)
    tree = ET.parse(target)
    add_layout(tree.getroot(), center)
    ET.indent(tree)
    tree.write(target, encoding="utf-8", xml_declaration=True)
    write_inventory(db, center)


if __name__ == "__main__":
    main()
