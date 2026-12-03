"""Genera el relieve UTM 20S y las manzanas WGS84 de Paisajístico ilustrado.

Uso: /usr/bin/python3 editor/preparar_paisaje.py /ruta/a/manzanas_2010
"""
import argparse
import gzip
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from osgeo import gdal, ogr
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "editor/src/datos"
BOUNDS = [291750, 6431820, 311550, 6468910]
MUNICIPALITIES = {
    "las-tapias": "Las Tapias",
    "villa-dolores": "Villa Dolores",
    "villa-de-las-rosas": "Villa de las Rosas",
    "san-javier-yacanto": "San Javier y Yacanto",
    "luyaba": "Luyaba",
    "la-paz": "La Paz",
}


def terrain():
    with TemporaryDirectory(prefix="tapias-paisaje-") as tmp:
        work = Path(tmp)
        tiles = []
        for name in ("S32W066", "S33W066"):
            dest = work / f"{name}.hgt"
            with gzip.open(ROOT / f"{name}.hgt.gz") as source, dest.open("wb") as target:
                shutil.copyfileobj(source, target)
            tiles.append(str(dest))
        merged = work / "carpetas.vrt"
        subprocess.run(["gdalbuildvrt", "-q", str(merged), *tiles], check=True)
        raster = gdal.Warp("", str(merged), format="MEM", dstSRS="EPSG:32720",
                           outputBounds=BOUNDS, width=660, height=1236, resampleAlg="bilinear",
                           outputType=gdal.GDT_Float32, dstNodata=-32768)
        z = raster.ReadAsArray().astype(float)
        gt = raster.GetGeoTransform()
        assert np.allclose([gt[0], gt[3]+raster.RasterYSize*gt[5],
                            gt[0]+raster.RasterXSize*gt[1], gt[3]], BOUNDS)

    valid = z > -30000
    def smooth(sigma):
        weight = gaussian_filter(valid.astype(float), sigma)
        return gaussian_filter(np.where(valid, z, 0), sigma) / np.maximum(weight, 1e-5)

    soft = smooth(1.45)
    broad = smooth(3.6)
    dy, dx = np.gradient(soft, abs(gt[5]), gt[1])
    by, bx = np.gradient(broad, abs(gt[5]), gt[1])
    # La luz oblicua y el relieve de grano fino provienen de la misma elevación.
    relief = np.tanh((dx + 0.78 * dy) * 3.0) * .62 + np.tanh((bx + by) * 4) * .38
    slope = np.clip(np.hypot(dx, dy) * 2, 0, 1)
    altitude = np.clip((broad - 525) / 620, 0, 1)
    pigments = np.array([[231, 230, 208], [213, 218, 186], [191, 202, 168], [166, 181, 150]])
    levels = [0, .25, .62, 1]
    tone = np.stack([np.interp(altitude, levels, pigments[:, i]) for i in range(3)], axis=-1)
    tone += relief[:, :, None] * [15, 17, 13]
    tone -= slope[:, :, None] * [4.4, 5.1, 4.1]
    # Microrrelieve impreso y textura de papel sin símbolos puntuales ni límites temáticos.
    rng = np.random.default_rng(125)
    wash = gaussian_filter(rng.normal(0, 1, z.shape), 2.7)
    grain = rng.normal(0, 1, z.shape)
    tone += (10 * wash + 1.85 * grain)[:, :, None]
    tone[~valid] = [241, 242, 232]
    image = Image.fromarray(np.clip(tone, 0, 255).astype("uint8"))
    image.save(OUT / "paisaje-relieve.jpg", quality=92, subsampling=0, optimize=True)
    return BOUNDS


def blocks(directory):
    local = []
    for key, locality in MUNICIPALITIES.items():
        src = directory / f"{key}_manzanas_2010.geojson"
        for row in json.loads(src.read_text(encoding="utf-8"))["features"]:
            geometry = ogr.CreateGeometryFromJson(json.dumps(row["geometry"]))
            if not geometry or geometry.IsEmpty() or geometry.GetGeometryName() not in ("POLYGON", "MULTIPOLYGON"):
                raise ValueError(f"Geometría inesperada en {src.name}")
            # Los vértices publicados en el GeoJSON WGS84 se conservan literalmente.
            left, right, bottom, top = geometry.GetEnvelope()
            if not (-65.4 < left <= right < -64.8 and -32.4 < bottom <= top < -31.7):
                raise ValueError(f"Coordenadas fuera del sector en {src.name}")
            local.append({"type": "Feature", "geometry": row["geometry"],
                          "properties": {"localidad": locality, "edicion": 2010}})
    return {"type": "FeatureCollection", "features": local}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manzanas", type=Path)
    args = parser.parse_args()
    gdal.UseExceptions()
    ogr.UseExceptions()
    OUT.mkdir(exist_ok=True)
    data = {"bounds": terrain(), "manzanas": blocks(args.manzanas)}
    (OUT / "paisaje.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                                     encoding="utf-8")
    print("Manzanas georreferenciadas:", len(data["manzanas"]["features"]))
