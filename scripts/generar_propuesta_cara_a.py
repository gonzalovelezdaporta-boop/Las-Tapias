#!/usr/bin/python3
"""Compone la propuesta ilustrada A3 a partir de los insumos locales."""
from collections import defaultdict
import gzip
import json
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import patheffects
from matplotlib.collections import LineCollection, PatchCollection
from matplotlib.patches import Ellipse, PathPatch
from matplotlib.path import Path as PlotPath
from matplotlib.offsetbox import AnnotationBbox, OffsetImage
from matplotlib.colors import to_rgb
import numpy as np
from osgeo import gdal, ogr
from PIL import Image, ImageDraw, ImageFont
from pyproj import Transformer
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "datos/Las_Tapias_Turismo_Datos.geojson"
OUT = ROOT / "previsualizaciones/Las_Tapias_Cara_A_Propuesta.png"
INK = "#233b34"
MUTED = "#526960"
MAIN = (292080, 6453900, 311390, 6468190)
CATEGORIES = {
    "GASTRONÓMICOS": ("Gastronomía", "o"),
    "NATURALEZA": ("Naturaleza", "h"),
    "PRODUCTOS REGIONALES": ("Productos regionales", "D"),
    "ALOJAMIENTOS": ("Alojamientos", "s"),
    "CULTURA Y RECREACIÓN": ("Cultura y recreación", "p"),
    "CIRCUITO RELIGIOSO": ("Circuito religioso", "P"),
    "CIRCUITOS CICLISTAS": ("Circuitos ciclistas", "X"),
    "CAMINO DEL VINO": ("Camino del Vino", "v"),
    "CAMINO DEL OLIVO": ("Camino del Olivo", "^"),
}
LONG_ROUTES = {"CAMINO DEL VINO", "CAMINO DEL OLIVO"}


def read_inventory():
    project = Transformer.from_crs(4326, 32720, always_xy=True)
    points, routes = [], []
    for idx, feature in enumerate(json.loads(DATA.read_text())["features"], 1):
        g, p = feature["geometry"], feature["properties"]
        xy = np.atleast_2d(g["coordinates"])
        coords = np.array(project.transform(xy[:, 0], xy[:, 1])).T
        color = "#" + re.search(r"(?<=-)[0-9A-F]{6}(?=-|$)", p["source_style"]).group()
        record = (idx, p["category"], p["name"], color, coords)
        (points if g["type"] == "Point" else routes).append(record)
    assert len(points) == 55 and len(routes) == 5
    return points, routes


def context_layers():
    db = ogr.Open(str(ROOT / "cartografia/Las_Tapias_Base.gpkg"))
    result = defaultdict(list)
    for key in ("vialidad_rutas", "vialidad_principal", "vialidad_secundaria", "vialidad_calles",
                "hidrografia", "agua_superficies", "localidades"):
        for row in db.GetLayerByName(key):
            shape = row.GetGeometryRef()
            coords = ([np.array(ring.GetPoints()) for ring in shape]
                      if key == "agua_superficies" else np.array(shape.GetPoints()))
            result[key].append((coords, row["name"], json.loads(row["tags"])))
    return result


def terrain(bounds, vrt, seed):
    left, bottom, right, top = bounds
    width = 850
    height = int(width * (top-bottom) / (right-left))
    dem = gdal.Warp("", vrt, format="MEM", dstSRS="EPSG:32720", outputBounds=bounds,
                    width=width, height=height, resampleAlg="bilinear")
    z = dem.ReadAsArray().astype(float)
    missing = z < 0
    z[missing] = np.median(z[~missing])
    gy, gx = np.gradient(gaussian_filter(z, 1.5))
    light = np.clip((gx - gy) / 18, -.32, .35)
    rng = np.random.default_rng(seed)
    grain = rng.normal(0, .017, z.shape)
    wash = gaussian_filter(rng.random(z.shape), 6)
    wash = (wash - wash.mean()) / wash.std()
    upland = np.clip((z - 560) / 710, 0, 1)
    base = np.array(to_rgb("#e5edce"))
    high = np.array(to_rgb("#a9c79e"))
    rgb = base + upland[:, :, None] * (high - base)
    rgb += (.12 * light + .018 * wash + grain)[:, :, None]
    rgb[missing] = to_rgb("#f4f4e9")
    return np.clip(rgb, 0, 1), z, missing


def tree_canopies(ax, bounds, z, missing):
    left, bottom, right, top = bounds
    rng = np.random.default_rng(580)
    rows, cols = z.shape
    patches, colors = [], []
    cold = to_rgb("#6ca78b")
    warm = to_rgb("#9abd7e")
    for _ in range(1450):
        x, y = rng.random(2)
        i, j = int((1-y) * rows), int(x * cols)
        if missing[i, j] or rng.random() > np.clip((z[i, j] - 520) / 790, .055, .77):
            continue
        size = rng.uniform(34, 83)
        for _ in range(rng.integers(4, 9)):
            dx, dy = rng.normal(0, 95, 2)
            px, py = left + x*(right-left) + dx, bottom + y*(top-bottom) + dy
            r = size * rng.uniform(.55, 1.45)
            patches.append(Ellipse((px, py), r*2, r*1.6, angle=rng.uniform(-35,35)))
            color = cold if rng.random() < .7 else warm
            colors.append((*color, rng.uniform(.27, .62)))
    ax.add_collection(PatchCollection(patches, facecolors=colors, edgecolors="none", zorder=2))


def map_base(ax, bounds, vrt, layers, detailed):
    left, bottom, right, top = bounds
    rgb, z, missing = terrain(bounds, vrt, 52 if detailed else 91)
    ax.imshow(rgb, extent=(left, right, bottom, top), interpolation="bilinear", zorder=0)
    if detailed:
        tree_canopies(ax, bounds, z, missing)
    for key, color, width in (
        ("vialidad_calles", "#fff9eb", .43), ("vialidad_secundaria", "#fff8df", .57),
        ("hidrografia", "#72bfd2", 1.10 if detailed else .46),
        ("vialidad_principal", "#fff5da", 1.20 if detailed else .46),
        ("vialidad_rutas", "#fffbee", 2.15 if detailed else .77),
    ):
        if not detailed and key in {"vialidad_calles", "vialidad_secundaria"}:
            continue
        coll = LineCollection([xy for xy, _, _ in layers[key]], colors=color, linewidths=width,
                              capstyle="round", joinstyle="round", zorder=3)
        if key in {"vialidad_principal", "vialidad_rutas"}:
            coll.set_path_effects([patheffects.Stroke(linewidth=width + .65, foreground="#aaa890"),
                                   patheffects.Normal()])
        ax.add_collection(coll)
    for rings, _, _ in layers["agua_superficies"]:
        path = PlotPath.make_compound_path(*(PlotPath(ring, closed=True) for ring in rings))
        ax.add_patch(PathPatch(path, facecolor="#90cddc", edgecolor="#68b2c7", lw=.6, zorder=4))
    ax.set(xlim=(left, right), ylim=(bottom, top), aspect="equal")
    ax.axis("off")


def draw_routes(ax, routes, detailed):
    styles = {38: (0, (7, 3)), 39: (0, (2, 2)), 44: (0, (5, 2, 1, 2)),
              52: "solid", 60: (0, (7, 2))}
    for _, _, _, _, xy in routes:
        ax.plot(*xy.T, color="#fffdf1", lw=2.9, zorder=5, solid_capstyle="round")
    for idx, _, _, color, xy in routes:
        lw = 1.75 if detailed else 1.9
        ax.plot(*xy.T, color=color, lw=lw, ls=styles[idx], zorder=6,
                solid_capstyle="round", dash_capstyle="round")


def visible(bounds, point):
    x, y = point[-1][0]
    a, b, c, d = bounds
    return a <= x <= c and b <= y <= d


def text_color(color):
    r, g, b = to_rgb(color)
    return "#222c24" if .2126*r+.7152*g+.0722*b > .55 else "white"


def marker(ax, x, y, idx, category, color, size, transform=None):
    opts = {} if transform is None else {"transform": transform}
    symbol = CATEGORIES[category][1]
    ax.scatter(x, y, s=size**2, c=color, marker=symbol, linewidths=.75,
               edgecolors="#fffef5", zorder=11, clip_on=True, **opts)
    offset = {"^": -.13, "v": .13}.get(symbol, 0) * size
    ax.annotate(f"{idx:02}", (x, y), xycoords=transform or ax.transData,
                xytext=(0, offset), textcoords="offset points", color=text_color(color),
                size=size*(.38 if offset else .47), weight="bold",
                va="center", ha="center", zorder=12, clip_on=True)


def draw_points(ax, points, bounds, size):
    ax.figure.canvas.draw()
    inverse = ax.transData.inverted()
    dpi_factor = ax.figure.dpi / 72
    spacing = (size + 2.4) * dpi_factor
    panel = ax.get_window_extent()
    occupied = []
    for idx, category, name, color, xy in points:
        if not visible(bounds, (idx, category, name, color, xy)):
            continue
        anchor = ax.transData.transform(xy[0])
        for step in range(16):
            angles = [0] if step == 0 else np.linspace(0, 2*np.pi, 16, endpoint=False)
            for theta in angles:
                pos = anchor + step * spacing * .72 * np.array([np.cos(theta), np.sin(theta)])
                if (panel.x0+spacing/2 < pos[0] < panel.x1-spacing/2 and
                    panel.y0+spacing/2 < pos[1] < panel.y1-spacing/2 and
                    all(np.linalg.norm(pos-other) >= spacing for other in occupied)):
                    break
            else:
                continue
            break
        else:
            raise RuntimeError(f"No hay espacio para el marcador {idx} / {name}")
        occupied.append(pos)
        x, y = inverse.transform(pos)
        if step:
            ax.plot([xy[0,0], x], [xy[0,1], y], color="#435c4c", linewidth=.5, zorder=9)
            ax.scatter(*xy[0], s=5, c=color, edgecolors="#fffdf1", linewidths=.25, zorder=10)
        marker(ax, x, y, idx, category, color, size)
    return occupied


def labels(ax, items, occupied):
    canvas = ax.figure.canvas
    panel = ax.get_window_extent()
    reserved = []
    for name, xy, size, italic in items:
        for dx, dy in [(0,13), (0,-14),(15, 8),(-15,8),(22,-10),(-22,-10),(0,24),(0,-24),(17,33),(-17,33),(17,-33),(-17,-33)]:
            txt = ax.annotate(name, xy, xytext=(dx,dy), textcoords="offset points", size=size,
                              color=INK, weight="bold", fontstyle="italic" if italic else "normal",
                              ha="center", va="center", zorder=13, annotation_clip=True,
                              path_effects=[patheffects.withStroke(linewidth=2.8, foreground="#fbf9e9")])
            box = txt.get_window_extent(canvas.get_renderer()).expanded(1.08, 1.22)
            if (panel.contains(box.x0, box.y0) and panel.contains(box.x1, box.y1)
                    and not any(box.overlaps(other) for other in reserved)
                    and not any(box.padded(8).contains(*pos) for pos in occupied)):
                reserved.append(box)
                break
            txt.remove()



def add_fire_symbol(ax, text, y):
    font = ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoColorEmoji.ttf", 109)
    glyph = Image.new("RGBA", (140, 140))
    ImageDraw.Draw(glyph).text((0, 0), "🔥", font=font, embedded_color=True)
    glyph = glyph.crop(glyph.getbbox())
    right = text.get_window_extent(ax.figure.canvas.get_renderer()).x1
    x = ax.transAxes.inverted().transform((right + 4, 0))[0]
    ax.add_artist(AnnotationBbox(OffsetImage(np.array(glyph), zoom=.077), (x, y),
                                 xycoords=ax.transAxes, frameon=False, box_alignment=(0, .5)))

def compose(points, routes, layers, vrt):
    plt.rcParams.update({"font.family": "DejaVu Sans", "text.color": INK})
    fig = plt.figure(figsize=(420/25.4, 297/25.4), dpi=240, facecolor="white")
    fig.text(.033,.938,"Las Tapias",fontfamily="DejaVu Serif",fontweight="bold",fontsize=41)
    fig.text(.037,.902,"PLANO TURÍSTICO  /  TRASLASIERRA, CÓRDOBA",fontsize=10.2,
             fontweight="bold",color=MUTED)
    main = fig.add_axes([.035,.325,.707,.557])
    map_base(main, MAIN, vrt, layers, True)
    draw_routes(main, routes, True)
    occupied = draw_points(main, points, MAIN, 14.7)
    places = {name: xy[0] for xy, name, _ in layers["localidades"]}
    place_names = ["Villa de Las Rosas","Villa Dolores","Piedra Pintada",
                   "Chuchiras","San Javier","Yacanto","Los Molles","Quebrada de los Pozos"]
    items = [(name, places[name], 13 if name=="Las Tapias" else 8.4, False)
             for name in place_names if name in places]
    items += [("Boca del Río", next(p[-1][0] for p in points if p[2]=="Embalse Boca del Río"), 8, True),
              ("Mirador de la Cruz", points[6][-1][0], 7.2, True)]
    for ref in ("RP14","RN20","RN148"):
        segments = [xy for xy, _, tags in layers["vialidad_rutas"] if tags.get("ref")==ref
                    and visible(MAIN,(0,"","","",xy[len(xy)//2:len(xy)//2+1]))]
        if segments:
            xy = max(segments,key=lambda seg: np.linalg.norm(np.diff(seg,axis=0),axis=1).sum())
            items.append((ref[:2]+" "+ref[2:],xy[len(xy)//2],7.2,False))
    labels(main,items,occupied)
    main.annotate("Las Tapias", places["Las Tapias"], xytext=(303500, 6464800),
                  size=11, weight="bold", zorder=15,
                  bbox={"boxstyle": "round,pad=.32", "fc": "#fffef4", "ec": "#72917a", "lw": .7},
                  arrowprops={"arrowstyle": "-", "color": "#52775f", "lw": .9})
    main.text(.035,.94,"↑ N",transform=main.transAxes,fontsize=11,color=INK,weight="bold")
    main.plot([MAIN[0]+580,MAIN[0]+2580],[MAIN[1]+410]*2,c=INK,lw=2,zorder=20)
    main.text(MAIN[0]+1580,MAIN[1]+570,"2 km",ha="center",fontsize=7.4,zorder=20)

    long_routes = [route for route in routes if route[1] in LONG_ROUTES]
    long_points = [point for point in points if point[1] in LONG_ROUTES]
    remainder = [point for point in points if not visible(MAIN,point)]
    inset_points = list({p[0]:p for p in long_points+remainder}.values())
    xy = np.concatenate([p[-1] for p in inset_points+long_routes])
    low, high = xy.min(axis=0)-[1100,950], xy.max(axis=0)+[1100,950]
    target_aspect = (.222*420)/(.526*297)
    extra = max(0,((high[1]-low[1])*target_aspect - (high[0]-low[0]))/2)
    bounds = (low[0]-extra,low[1],high[0]+extra,high[1])
    assert all(visible(bounds, p) for p in inset_points)
    assert all((bounds[0] <= x <= bounds[2]) and (bounds[1] <= y <= bounds[3])
               for route in long_routes for x, y in route[-1])
    fig.text(.761,.868,"Vino y olivo",fontfamily="DejaVu Serif",fontsize=20,fontweight="bold")
    fig.text(.763,.842,"RECORRIDOS COMPLETOS",fontsize=7.8,fontweight="bold",color=MUTED)
    inset = fig.add_axes([.762,.328,.208,.494])
    map_base(inset,bounds,vrt,layers,False)
    draw_routes(inset,long_routes,False)
    inset_occupied = draw_points(inset,inset_points,bounds,11.4)
    labels(inset,[(n,places[n],7,False) for n in ("Las Tapias","San Javier","Luyaba","La Paz")],inset_occupied)
    inset.text(.88,.93,"↑ N",transform=inset.transAxes,fontsize=7.5,weight="bold")
    fig.text(.764,.312,"Esquema regional  ·  escala propia",fontsize=7,color=MUTED)

    fig.add_artist(plt.Line2D([.035,.968],[.296,.296],transform=fig.transFigure,color="#5d8b73",lw=1.2))
    legend = fig.add_axes([.035,.052,.934,.23])
    legend.axis("off")
    columns = [
        ["GASTRONÓMICOS","ALOJAMIENTOS","CIRCUITOS CICLISTAS"],
        ["NATURALEZA"],
        ["CULTURA Y RECREACIÓN"],
        ["PRODUCTOS REGIONALES","CIRCUITO RELIGIOSO"],
        ["CAMINO DEL VINO","CAMINO DEL OLIVO"],
    ]
    for col, categories in enumerate(columns):
        x = col*.201
        y = .955
        for category in categories:
            group = [p for p in points if p[1]==category]
            group_routes = [p for p in routes if p[1]==category]
            color = (group or group_routes)[0][3]
            legend.plot([x,x+.172],[y+.057,y+.057],transform=legend.transAxes,color=color,lw=2.2,clip_on=False)
            legend.text(x,y,CATEGORIES[category][0],transform=legend.transAxes,color=INK,
                        weight="bold",size=8.6,va="center")
            y -= .065
            for idx, cat, name, color, _ in group:
                marker(legend,x+.009,y,idx,cat,color,10.4,legend.transAxes)
                text = legend.text(x+.024,y,name.removesuffix("🔥"),transform=legend.transAxes,
                                   size=6.9,va="center")
                if name.endswith("🔥"):
                    add_fire_symbol(legend, text, y)
                y -= .052 if col == 4 else .060
            for idx, _, name, color, _ in group_routes:
                line, = legend.plot([x+.001,x+.019],[y,y],transform=legend.transAxes,color=color,lw=1.7)
                line.set_linestyle({38:(0,(7,3)),39:(0,(2,2)),44:(0,(5,2,1,2)),52:"solid",60:(0,(7,2))}[idx])
                legend.text(x+.024,y,name,transform=legend.transAxes,size=6.7,va="center")
                y -= .058
            y -= .042
    fig.text(.036,.026,"Fuentes: inventario turístico de My Maps · © colaboradores de OpenStreetMap (ODbL) · relieve de teselas HGT",fontsize=6.5,color=MUTED)
    fig.text(.968,.026,"CARA A",fontsize=7.3,color=MUTED,ha="right",weight="bold")
    fig.savefig(OUT,dpi=240,metadata={
        "Title":"Las Tapias · Cara A · propuesta",
        "FoldGuides":"No imprimibles; verticales 105, 210, 315 mm; horizontal 148,5 mm",
    })
    plt.close(fig)
    return remainder


def main():
    gdal.UseExceptions()
    ogr.UseExceptions()
    points,routes = read_inventory()
    OUT.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(prefix="las-tapias-propuesta-") as temp:
        tiles = []
        for name in ("S32W066","S33W066"):
            tile = Path(temp)/f"{name}.hgt"
            with gzip.open(ROOT/f"{name}.hgt.gz") as fi, tile.open("wb") as fo:
                shutil.copyfileobj(fi,fo)
            tiles.append(str(tile))
        vrt = gdal.BuildVRT(str(Path(temp)/"relieve.vrt"),tiles)
        remainder = compose(points,routes,context_layers(),vrt)
        vrt = None
        print("Puntos fuera del mapa principal:", [(p[0],p[2]) for p in remainder])


if __name__ == "__main__":
    main()
