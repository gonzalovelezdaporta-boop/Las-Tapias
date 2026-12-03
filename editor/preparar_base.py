"""Publica una copia GeoJSON WGS84 de las capas OSM y de relieve para el editor."""
import gzip
import json
import math
import random
import shutil
import subprocess
from tempfile import TemporaryDirectory
from pathlib import Path
from osgeo import gdal, ogr, osr

ogr.UseExceptions()
gdal.UseExceptions()

ROOT = Path(__file__).resolve().parents[1]
TARGET = ROOT / "editor/public/datos/base.geojson"
db = ogr.Open(str(ROOT / "cartografia/Las_Tapias_Base.gpkg"))
wgs = osr.SpatialReference()
wgs.ImportFromEPSG(4326)
wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
features = []
for layer in db:
    key = layer.GetName()
    if key.startswith(("puntos", "circuitos")):
        continue
    source = layer.GetSpatialRef()
    source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    transform = osr.CoordinateTransformation(source, wgs)
    for row in layer:
        shape = row.GetGeometryRef().Clone()
        shape.Transform(transform)
        properties = {"layer": key}
        for field in ("name", "class", "osm_id", "tags", "elev_m"):
            if row.GetFieldIndex(field) >= 0:
                properties[field] = row[field]
        features.append({"type": "Feature", "geometry": json.loads(shape.ExportToJson()),
                         "properties": properties})
# Bandas hipsométricas generalizadas para fondo, derivadas de las teselas HGT.
with TemporaryDirectory(prefix="tapias-editor-") as scratch:
    work = Path(scratch)
    tiles = []
    for name in ("S32W066", "S33W066"):
        tile = work / f"{name}.hgt"
        with gzip.open(ROOT / (tile.name + ".gz"), "rb") as source, tile.open("wb") as target:
            shutil.copyfileobj(source, target)
        tiles.append(str(tile))
    merged, surface, result = work / "mosaico.vrt", work / "malla.tif", work / "bandas.gpkg"
    subprocess.run(["gdalbuildvrt", "-q", str(merged), *tiles], check=True)
    subprocess.run(["gdalwarp", "-q", "-t_srs", "EPSG:32720", "-te", "291750", "6431820",
                    "311550", "6468910", "-tr", "90", "90", "-r", "bilinear",
                    str(merged), str(surface)], check=True)
    subprocess.run(["gdal_contour", "-q", "-p", "-i", "140", "-off", "460",
                    "-amin", "min_elev", "-amax", "max_elev", "-f", "GPKG",
                    str(surface), str(result)], check=True)
    bands_db = ogr.Open(str(result))
    bands = bands_db.GetLayer()
    source = bands.GetSpatialRef()
    source.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    transform = osr.CoordinateTransformation(source, wgs)
    # Textura editorial condicionada por las cotas. Sus marcas no son inventario botánico.
    dem = gdal.Open(str(surface))
    raster = dem.ReadAsArray()
    west, dx, _, north, _, dy = dem.GetGeoTransform()
    rng = random.Random(198458656)
    villages = [(row.GetGeometryRef().GetX(), row.GetGeometryRef().GetY())
                for row in db.GetLayerByName("localidades")]
    for row in range(3, raster.shape[0] - 3, 5):
        for col in range(3, raster.shape[1] - 3, 5):
            r = row + rng.randint(-2, 2)
            c = col + rng.randint(-2, 2)
            x = west + (c + 0.5) * dx
            y = north + (r + 0.5) * dy
            z = float(raster[r, c])
            if z < 480 or any(math.hypot(x - vx, y - vy) < 720 for vx, vy in villages):
                continue
            gradient = min(1, max(0, (z - 535) / 430))
            patch = (1 + math.sin(x / 870 + math.cos(y / 1330))) / 2
            if rng.random() > (0.055 + gradient * 0.32) * (0.4 + 0.6 * patch):
                continue
            lon, lat, _ = transform.TransformPoint(x, y)
            features.append({
                "type": "Feature", "geometry": {"type": "Point", "coordinates": [lon, lat]},
                "properties": {"layer": "textura_monte", "name": "Copa ilustrativa",
                               "scale": rng.uniform(0.66, 1.23), "tone": rng.randrange(3)},
            })
    for row in bands:
        shape = row.GetGeometryRef().SimplifyPreserveTopology(16)
        shape.Transform(transform)
        minimum = row["min_elev"]
        features.append({"type": "Feature", "geometry": json.loads(shape.ExportToJson()),
                         "properties": {"layer": "bandas_relieve", "elev_m": minimum,
                                        "name": f"Cota desde {minimum:.0f} m"}})
TARGET.write_text(json.dumps({"type": "FeatureCollection", "features": features},
                            ensure_ascii=False, separators=(",", ":")) + "\n")
print(len(features), TARGET)
