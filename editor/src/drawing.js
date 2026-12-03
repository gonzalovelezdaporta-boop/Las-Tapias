import { PAGE, PALETTES, SYMBOLS, geometryCoordinates, isTouristPoint, toMap, walk } from './model.js';
import { sanitizeSvg } from './import.js';
import { landscape, landscapeAppearance } from './paisaje.js';

const NS = 'http://www.w3.org/2000/svg';
const XLINK = 'http://www.w3.org/1999/xlink';
let clipIndex = 0;
const FONT = 'Arial';
const measured = document.createElement('canvas').getContext('2d');
const PT = 25.4 / 72;
const projected = new WeakMap();
const boundsByGeometry = new WeakMap();
export function svg(tag, attrs = {}, children = []) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value !== undefined && value !== null) el.setAttribute(key, String(value));
  }
  el.append(...children);
  return el;
}
const number = (value, fallback, min = 0, max = 1000) =>
  Number.isFinite(+value) ? Math.max(min, Math.min(max, +value)) : fallback;
const color = (value, fallback) => /^#[a-f0-9]{6}$/i.test(value) ? value : fallback;
const fmt = (n) => Number(n.toFixed(3));

export function projection(bounds, w, h) {
  const [left, bottom, right, top] = bounds;
  const scale = Math.min(w / Math.max(right - left, 1), h / Math.max(top - bottom, 1));
  const padX = (w - (right - left) * scale) / 2;
  const padY = (h - (top - bottom) * scale) / 2;
  return {
    scale,
    position: ([x, y]) => [(x - left) * scale + padX, (top - y) * scale + padY],
    inverse: ([x, y]) => [(x - padX) / scale + left, top - (y - padY) / scale],
  };
}
function geomProject(g) {
  const old = projected.get(g);
  if (old) return old;
  const map = (coordinates) => typeof coordinates[0] === 'number' ? toMap(coordinates) : coordinates.map(map);
  const result = g.type === 'GeometryCollection'
    ? { type: g.type, geometries: g.geometries.map(geomProject) }
    : { type: g.type, coordinates: map(g.coordinates) };
  projected.set(g, result);
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of geometryCoordinates(result)) {
    bounds[0] = Math.min(bounds[0], x);
    bounds[1] = Math.min(bounds[1], y);
    bounds[2] = Math.max(bounds[2], x);
    bounds[3] = Math.max(bounds[3], y);
  }
  boundsByGeometry.set(result, bounds);
  return result;
}
export const invalidateGeometry = (g) => projected.delete(g);

function label(x, y, text, style = {}) {
  const el = svg('text', { x, y, 'font-family': FONT, 'font-size': style.size ?? 3,
    'font-weight': style.bold ? 'bold' : 'normal', 'text-anchor': style.anchor ?? 'start',
    fill: color(style.color, '#24453a') });
  el.textContent = text;
  return el;
}
const pictos = {
  pin: 'M0 7C-2 3-7 0-7-4A7 7 0 0 1 7-4C7 0 2 3 0 7ZM0-6a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  dining: 'M-5-7v6q0 2 2 2t2-2v-6M-3-7V7M4 7V-7q4 2 3 7H4',
  mountain: 'M-8 6-3-3 0 1 4-7 9 6ZM2-3l2 2 2-2',
  bed: 'M-8 6V-6m0 9H8v3M-8 0H5q3 0 3 3M-6-3h3v3',
  museum: 'M-8-3 0-8 8-3ZM-8 6H8M-5-2v7M0-2v7M5-2v7',
  basket: 'M-8-1H8L5 6H-5ZM-5-1 0-6 5-1M-2 1v3m4-3v3',
  bike: 'M-5 0a4 4 0 1 0 0 8a4 4 0 1 0 0-8M6 0a4 4 0 1 0 0 8a4 4 0 1 0 0-8M-5 4-1-3l4 7-8 0M3 4 6-5H3',
  chapel: 'M-7 7V0L0-6l7 6v7ZM-2 7V2h4v5M0-6v-4m-2 2h4',
  wine: 'M-5-7H5v3q0 5-5 5t-5-5ZM0 1v6m-4 0h8',
  olive: 'M-7 7 7-7M-3 3Q-9 4-8-2q6-2 5 5M1-1q-4-7 3-8q2 6-3 8M1-1q5 0 8-4 2 7-8 4',
};
function graphic(asset, x, y, w, h, tint) {
  if (asset?.svg) {
    try {
      const parsed = new DOMParser().parseFromString(sanitizeSvg(asset.svg), 'image/svg+xml').documentElement;
      const imported = document.importNode(parsed, true);
      imported.setAttribute('x', x);
      imported.setAttribute('y', y);
      if (!imported.hasAttribute('viewBox')) {
        imported.setAttribute('viewBox', '0 0 ' + (parseFloat(parsed.getAttribute('width')) || 24)
          + ' ' + (parseFloat(parsed.getAttribute('height')) || 24));
      }
      imported.setAttribute('width', w);
      imported.setAttribute('height', h);
      imported.setAttribute('overflow', 'hidden');
      if (tint) {
        imported.setAttribute('fill', tint);
        for (const el of imported.querySelectorAll('[fill],[stroke]')) {
          for (const prop of ['fill', 'stroke']) if (el.hasAttribute(prop) && el.getAttribute(prop) !== 'none') {
            el.setAttribute(prop, tint);
          }
        }
      }
      return imported;
    } catch {
      return svg('g');
    }
  }
  if (/^data:image\/(png|jpeg|webp);base64,[a-zA-Z\d+/=]+$/.test(asset?.uri ?? '')) {
    const image = svg('image', { x, y, width: w, height: h, preserveAspectRatio: 'xMidYMid meet', href: asset.uri });
    image.setAttributeNS(XLINK, 'xlink:href', asset.uri);
    return image;
  }
  return svg('g');
}
const canopyShapes = [
  'M-8 2Q-10-2-6-4Q-6-8-2-7Q0-10 4-6Q8-7 9-3Q12 0 8 4Q7 8 3 7Q0 10-3 7Q-8 8-8 2Z',
  'M-9 0Q-10-5-5-5Q-3-9 2-7Q6-8 7-4Q11-3 9 2Q10 7 5 6Q3 10-2 8Q-8 8-9 0Z',
  'M-8 2Q-11-1-7-5Q-3-8 0-6Q3-10 6-6Q10-5 8-1Q11 3 6 6Q5 9 1 7Q-3 10-6 6Q-10 6-8 2Z',
];
function groveShape(fill, size, variant) {
  const grove = svg('g', { transform: 'scale(' + size / 11 + ')' });
  const trees = [[-5,0,.68],[3,-4,.72],[7,2,.52],[-1,4,.81]];
  for (const [i, [x,y,scale]] of trees.entries()) {
    grove.append(svg('path', {
      d: canopyShapes[(i + variant) % canopyShapes.length],
      transform: 'translate(' + x + ' ' + y + ') scale(' + scale + ')',
      fill, 'fill-opacity': i === 2 ? 0.68 : 0.89, stroke: '#237e74',
      'stroke-opacity': 0.32, 'stroke-width': 0.47,
    }));
  }
  grove.append(svg('path', { d: 'M-7-3l1-1m-4 5 1-.4m11-7 1-.7m4 4 1-.6m-9 7 1-.8m1 3 1-.5',
    fill: 'none', stroke: '#e9f4d0', 'stroke-width': 1, 'stroke-opacity': 0.75, 'stroke-linecap': 'round' }));
  return grove;
}

export function symbol(cx, cy, style, select = false) {
  const fill = color(style.color, '#227762');
  const size = number(style.size, 2.15, 0.35, 25);
  const kind = style.symbol in SYMBOLS ? style.symbol : 'pin';
  const g = svg('g', { transform: 'translate(' + fmt(cx) + ' ' + fmt(cy) + ')',
    opacity: number(style.opacity, 1, 0, 1) });
  if (kind === 'grove') {
    g.append(groveShape(fill, size, Math.max(0, Number(style.variant) || 0) % 3));
  } else if (kind === 'original' && style.icon) {
    g.append(graphic(style.icon, -size, -size, size * 2, size * 2, style.tintIcon ? fill : undefined));
  } else if (kind === 'pin' || kind === 'dot') {
    g.append(svg('circle', { r: size, fill, stroke: style.symbolStroke || '#ffffff',
      'stroke-width': style.symbolStrokeWidth ?? .36, 'stroke-opacity': style.symbolStrokeOpacity ?? 1 }));
    if (kind === 'pin') g.append(svg('circle', { r: size * 0.31, fill: '#ffffff' }));
  } else {
    g.append(svg('circle', { r: size, fill, stroke: '#ffffff', 'stroke-width': 0.32 }));
    g.append(svg('path', { d: pictos[kind], transform: 'scale(' + size / 10.5 + ')', fill: 'none',
      stroke: '#ffffff', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
  if (select) g.append(svg('circle', { r: size + 0.64, fill: 'none', stroke: '#f1ae48', 'stroke-width': 0.52 }));
  return g;
}
function renderGeometry(g, destination, tx, style, selected, casing) {
  const pos = (coord) => tx.position(coord).map(fmt);
  const line = (coords) => 'M' + coords.map((coord) => pos(coord).join(',')).join('L');
  const stroke = color(style.color, '#247661');
  const width = number(style.width, 1.25, 0, 24) * PT;
  const attrs = { stroke, 'stroke-width': width, opacity: number(style.opacity, 1, 0, 1),
    'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'stroke-dasharray': style.dash ? (style.dashUnits || style.dashPattern?.map((d) => d * width).join(' ') || '1.6 1.1') : undefined };
  const path = (d, polygon) => {
    if (casing || selected) destination.append(svg('path', { d, fill: 'none', ...attrs,
      stroke: selected ? '#f0a938' : casing, 'stroke-opacity': selected ? 1 : style.casingOpacity ?? .53,
      'stroke-width': width + (selected ? 1.25 : style.casingWidth ?? .25) }));
    const p = svg('path', { d, ...attrs, fill: polygon ? color(style.fill, '#a7ccb2') : 'none',
      'fill-opacity': polygon ? number(style.fillOpacity, 0.65, 0, 1) : undefined,
      'fill-rule': polygon ? 'evenodd' : undefined });
    destination.append(p);
  };
  switch (g.type) {
    case 'Point': destination.append(symbol(...pos(g.coordinates), style, selected)); break;
    case 'MultiPoint': for (const item of g.coordinates) destination.append(symbol(...pos(item), style, selected)); break;
    case 'LineString': path(line(g.coordinates), false); break;
    case 'MultiLineString': for (const item of g.coordinates) path(line(item), false); break;
    case 'Polygon': path(g.coordinates.map((item) => line(item) + 'Z').join(''), true); break;
    case 'MultiPolygon': for (const item of g.coordinates) path(item.map((ring) => line(ring) + 'Z').join(''), true); break;
    case 'GeometryCollection': for (const item of g.geometries) renderGeometry(item, destination, tx, style, selected, casing); break;
  }
}
function symbolAppearance(project, style, tourist) {
  return tourist ? { ...style, size: number(style.size, 2.15, .35, 25) *
    number(project.sheet.symbolScale, 1, .2, 3) } : style;
}
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const inFrame = ([x, y], w, h) => x >= 0 && x <= w && y >= 0 && y <= h;

function numberPositions(project, tx, w, h) {
  const pins = [];
  walk(project.layers, (l, st) => {
    if (st.base || !st.visible) return;
    for (const f of l.features) {
      if (!f.number || f.visible === false || !isTouristPoint(f)) continue;
      const position = geometryCoordinates(geomProject(f.geometry)).map(tx.position)
        .find((point) => inFrame(point, w, h));
      if (position) {
        const style = symbolAppearance(project, { ...st.style, ...f.style }, true);
        pins.push({ f, position, radius: number(style.size, 2.15, .35, 25) });
      }
    }
  });
  const boxForIcon = ({ position: [x, y], radius: r }) => [x - r, y - r, x + r, y + r];
  const occupied = pins.map(boxForIcon);
  const result = new Map();
  const font = number(project.sheet.numberSize, 2.55, 1, 12);
  const gap = number(project.sheet.numberGap, .85, 0, 10);
  for (const { f, position: [x,y], radius } of pins.sort((a,b) => a.f.number-b.f.number)) {
    const labelWidth = String(f.number).length * font * .58 + .85;
    const halfHeight = font * .59;
    let found;
    for (let ring = 0; ring < 18 && !found; ring++) {
      const r = radius + gap + ring * font;
      const options = [[x+r+labelWidth/2,y],[x-r-labelWidth/2,y],
        [x,y-r-halfHeight],[x,y+r+halfHeight],
        [x+r+labelWidth/2,y-r],[x-r-labelWidth/2,y+r]];
      for (const [cx,cy] of options) {
        const box = [cx-labelWidth/2,cy-halfHeight,cx+labelWidth/2,cy+halfHeight];
        if (inFrame(box.slice(0,2),w,h) && inFrame(box.slice(2),w,h) && !occupied.some((a) => overlap(a,box))) {
          found = { x,y,cx,cy,box,ring,font };
          occupied.push(box);
          break;
        }
      }
    }
    if (found) result.set(f.id, found);
  }
  return { positions:result, unplaced:pins.length-result.size };
}

function renderLandscapeTerrain(destination,tx,w,h) {
  const [west,south,east,north] = landscape.bounds;
  const [x,y] = tx.position([west,north]);
  const [right,bottom] = tx.position([east,south]);
  const ink = svg('image', { x,y,width:right-x,height:bottom-y,href:landscape.relief,preserveAspectRatio:'none',
    'data-landscape-relief': 'HGT · EPSG:32720' });
  ink.setAttributeNS(XLINK,'xlink:href',landscape.relief);
  destination.append(ink);
  const blocks = svg('g', { 'data-landscape-blocks': '2010', 'pointer-events':'none' });
  const [left,top] = tx.inverse([0,0]);
  const [maxX,minY] = tx.inverse([w,h]);
  for (const feature of landscape.blocks) {
    const geom = geomProject(feature.geometry);
    const [a,b,c,d] = boundsByGeometry.get(geom);
    if (c < left || a > maxX || d < minY || b > top) continue;
    renderGeometry(geom,blocks,tx,{ color:'#9b9c91',fill:'#c0c1b4',fillOpacity:.74,opacity:.83,width:.32 },false);
  }
  destination.append(blocks);
}

export function drawMap(project, bounds, w, h, selection = {}, interactive = false) {
  const tx = projection(bounds, w, h);
  const group = svg('g', { 'data-map': 'true' });
  const [left, top] = tx.inverse([0, 0]);
  const [right, bottom] = tx.inverse([w, h]);
  const pad = 9 / tx.scale;
  const clip = 'encuadre-' + ++clipIndex;
  group.append(svg('defs', {}, [svg('clipPath', { id: clip }, [svg('rect', { width: w, height: h })])]));
  const scene = svg('g', { 'clip-path': 'url(#' + clip + ')' });
  group.append(scene);
  const palette = PALETTES[project.sheet.palette] ?? PALETTES.serrana;
  const custom = project.sheet.baseMode === 'external';
  const scenic = !custom && project.sheet.palette === 'paisajistico';
  scene.append(svg('rect', { width: w, height: h, fill: custom ? project.sheet.externalBackground : palette.land }));
  const { positions:numbers, unplaced } = numberPositions(project,tx,w,h);
  if (unplaced) group.dataset.unplacedNumbers = unplaced;
  const candidates = [];
  const toolNodes = [];
  walk(project.layers, (l, state) => {
    if (!state.visible || !l.features.length || (state.base && Boolean(state.external) !== custom) ||
        (scenic && state.base && l.key === 'textura_monte')) return;
    const layerNode = svg('g', { 'data-layer': l.id });
    scene.append(layerNode);
    if (l.key) layerNode.dataset.themeLayer = l.key;
    if (scenic && state.base && l.key === 'bandas_relieve') {
      renderLandscapeTerrain(layerNode,tx,w,h);
      return;
    }
    const features = state.base ? l.features : [
      ...l.features.filter((f) => !isTouristPoint(f)), ...l.features.filter(isTouristPoint),
    ];
    for (const f of features) {
      if (f.visible === false) continue;
      const style = symbolAppearance(project, { ...state.style, ...f.style }, !state.base && isTouristPoint(f));
      if (l.key === 'textura_monte') {
        style.size = number(style.size, 2) * number(f.properties.scale, 1, 0.2, 4);
        style.variant = f.properties.tone;
      }
      const g = geomProject(f.geometry);
      const [west, south, east, north] = boundsByGeometry.get(g);
      if (east < left - pad || west > right + pad || north < bottom - pad || south > top + pad) continue;
      const selected = interactive && selection.feature === f.id;
      const featureNode = interactive
        ? svg('g', { 'data-feature': f.id, 'data-locked': state.locked ? 'true' : undefined,
          'pointer-events': state.locked ? 'none' : undefined })
        : layerNode;
      if (interactive) layerNode.append(featureNode);
      const casing = l.key?.startsWith('vialidad_') ? '#8da479'
        : l.key === 'hidrografia' ? '#4aa9c1'
        : !state.base && g.type.includes('Line') ? '#fffef4' : undefined;
      const appearance = scenic && state.base ? landscapeAppearance(l,f,style,casing) : { style,casing };
      renderGeometry(g,featureNode,tx,appearance.style,selected,appearance.casing);
      const badge = numbers.get(f.id);
      if (badge) {
        const { x,y,cx,cy,box,ring,font } = badge;
        if (ring) featureNode.append(svg('line', { x1:x,y1:y,x2:cx,y2:cy,stroke:'#536a58','stroke-width':.22 }));
        featureNode.append(svg('rect',{ x:box[0],y:box[1],width:box[2]-box[0],height:box[3]-box[1],
          rx:.55,fill:'#fffef8','fill-opacity':.94 }));
        const stamp = label(cx,cy+font*.34,String(f.number),{ size:font,color:'#000000',anchor:'middle',bold:true });
        stamp.dataset.pointNumber = f.number;
        featureNode.append(stamp);
      }
      if (style.labels && f.name) {
        const coords = geometryCoordinates(g);
        const xy = tx.position(coords[Math.floor(coords.length / 2)]);
        candidates.push({ f, style, xy, selected, locked: state.locked });
      }
      if (selected && !state.locked) {
        for (const [index, point] of geometryCoordinates(g).entries()) {
          const [cx, cy] = tx.position(point);
          toolNodes.push(svg('circle', { cx, cy, r: 1.19, fill: '#ffffff', stroke: '#cb7b14',
            'stroke-width': 0.53, 'data-vertex': index, 'data-feature': f.id }));
        }
      }
    }
  });
  const used = [];
  candidates.sort((a, b) => (+b.selected - +a.selected) || (number(b.style.priority, 0, -100, 100) - number(a.style.priority, 0, -100, 100)));
  const labels = svg('g', { 'data-labels': true });
  for (const { f, style, xy, selected, locked } of candidates) {
    const size = number(style.labelSize, 2.7, 0.8, 25);
    const x = xy[0] + number(style.labelX, 2.1, -500, 500);
    const y = xy[1] + number(style.labelY, -1.6, -500, 500);
    const box = [x, y - size, x + f.name.length * size * 0.48, y + size * 0.26];
    if (x < 0 || y < 0 || x > w || y > h) continue;
    if (!selected && style.priority !== 100 &&
      used.some((r) => r[0] < box[2] && r[2] > box[0] && r[1] < box[3] && r[3] > box[1])) continue;
    used.push(box);
    const element = label(x, y, f.name, { ...style, size, color: style.labelColor });
    if (interactive && !locked) {
      element.setAttribute('data-label', f.id);
      element.setAttribute('data-feature', f.id);
    }
    labels.append(element);
  }
  scene.append(labels, ...toolNodes);
  return { group, tx };
}

function pointsOnSheet(project) {
  return project.sheet.boxes.filter((b) => b.type === 'map' && !b.hidden).map((b) => ({
    test: (f) => {
      const tx = projection(b.bounds || project.view,b.w,b.h);
      return geometryCoordinates(geomProject(f.geometry)).some((coord) => inFrame(tx.position(coord), b.w, b.h));
    },
  }));
}

export function referenceGroups(project, b) {
  const maps = pointsOnSheet(project);
  const groups = [];
  walk(project.layers, (l, st) => {
    if (st.base || !st.visible || b.legendHidden?.includes(l.id)) return;
    const entries = l.features.filter((f) => f.number && f.visible !== false && maps.some(({test}) => test(f)))
      .sort((a,d) => a.number-d.number);
    if (entries.length) groups.push({ layer: l, entries, style: st.style });
  });
  return groups.sort((a,b) => a.entries[0].number-b.entries[0].number);
}
export const legendLayers = (project,b) => referenceGroups(project,b).map((group) => group.layer);

function wrap(text, max, font, bold = false) {
  // Canvas measures at 4× to avoid rounding small sizes in browser text metrics.
  measured.font = (bold ? 'bold ' : '') + font * 4 + 'px Arial, "Liberation Sans", sans-serif';
  const fits = (value) => measured.measureText(value).width / 4 <= max;
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const joined = line ? line + ' ' + word : word;
    if (fits(joined)) { line = joined; continue; }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && !fits(line + char)) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}
export function referenceLayout(project,b) {
  const nodes = [];
  const groups = referenceGroups(project,b);
  const font = number(b.fontSize, 3.1, 1.8, 14);
  const lineHeight = font * number(b.lineHeight,1.22,1,3);
  const gap = number(b.entryGap,.65,0,12);
  const textLeft = 16;
  let y = font * 2.18;
  const rows = (text, x, size, ink, bold) => {
    for (const row of wrap(text,b.w-x-2.1,size,bold)) {
      nodes.push(label(x,y,row,{ size,color:ink,bold }));
      y += lineHeight;
    }
  };
  rows(b.title || 'Referencias',3,font*1.37,b.color,true);
  for (const { layer:l, entries, style } of groups) {
    y += gap + .75;
    rows(b.legendNames?.[l.id] ?? l.name,3,font*.90,b.color,true);
    for (const f of entries) {
      const look = { ...style, ...f.style, size: Math.min(font * .43, number(f.style?.size ?? style.size,2.15)) };
      const n = label(2.8,y,String(f.number),{ size:font,color:'#000000',bold:true });
      n.dataset.referenceNumber = f.number;
      nodes.push(n,symbol(11.8,y-font*.32,look));
      rows(f.name || 'Sin nombre',textLeft,font,'#203b32',false);
      y += gap;
    }
  }
  return { nodes, count: groups.reduce((total,g) => total+g.entries.length,0), overflow: y > b.h+lineHeight*.45 || b.w < 22 };
}

export function renderSheet(project, selected, edit = false) {
  const root = svg('svg', { viewBox: '0 0 297 420', width: '297mm', height: '420mm',
    'font-family': FONT, role: 'img', 'aria-label': 'Lámina A3 vertical' });
  root.append(svg('rect', { width: PAGE.w, height: PAGE.h, fill: '#ffffff' }));
  for (const b of project.sheet.boxes) {
    if (b.hidden) continue;
    const g = svg('g', { transform: 'translate(' + b.x + ' ' + b.y + ')',
      'data-box': edit ? b.id : undefined, opacity: number(b.opacity, 1, 0, 1) });
    if (b.type === 'map') {
      g.append(drawMap(project, b.bounds || project.view, b.w, b.h).group);
    } else if (b.type === 'legend') {
      const result = referenceLayout(project,b);
      g.dataset.referenceCount = result.count;
      if (result.overflow) g.dataset.referenceOverflow = 'true';
      g.append(svg('rect', { width: b.w, height: b.h, rx: 1.2, fill: color(b.fill, '#ffffff') }),
        svg('rect', { width: b.w, height: 0.85, fill: color(b.color, '#24453a') }));
      const clip = 'leyenda-' + ++clipIndex;
      g.append(svg('defs', {}, [svg('clipPath', { id: clip }, [svg('rect', { width: b.w,height: b.h })])]));
      g.append(svg('g', { 'clip-path': 'url(#' + clip + ')' },result.nodes));
    } else if (b.type === 'image') {
      g.append(graphic(b.asset, 0, 0, b.w, b.h));
    } else if (b.type === 'north') {
      g.append(label(b.w / 2, b.h * 0.27, 'N', { size: b.h * 0.26, bold: true, anchor: 'middle', color: b.color }),
        svg('path', { d: 'M' + b.w / 2 + ' ' + b.h * 0.34 + 'L' + b.w * 0.18 + ' ' + b.h * 0.88 +
          'L' + b.w / 2 + ' ' + b.h * 0.76 + 'L' + b.w * 0.82 + ' ' + b.h * 0.88 + 'Z',
        fill: color(b.color, '#24453a') }));
    } else if (b.type === 'scale') {
      const map = project.sheet.boxes.find((item) => item.type === 'map' && !item.hidden);
      if (map) {
        const tx = projection(map.bounds || project.view, map.w, map.h);
        const raw = b.w * 0.83 / tx.scale;
        const unit = 10 ** Math.floor(Math.log10(raw));
        const length = [5, 2, 1].find((n) => unit * n <= raw) * unit;
        const width = length * tx.scale;
        const ink = color(b.color, '#24453a');
        g.append(svg('rect', { x: 0, y: b.h * 0.67, width: width / 2, height: 1.15, fill: ink }),
          svg('rect', { x: width / 2, y: b.h * 0.67, width: width / 2, height: 1.15,
            fill: '#ffffff', stroke: ink, 'stroke-width': 0.23 }),
          label(0, b.h * 0.55, '0', { size: b.h * 0.32, color: ink }),
          label(width, b.h * 0.55, length >= 1000 ? length / 1000 + ' km' : length + ' m',
            { size: b.h * 0.32, anchor: 'end', color: ink }));
      }
    } else if (b.type === 'rect') {
      g.append(svg('rect', { width: b.w, height: b.h, fill: color(b.fill, '#ffffff'),
        stroke: color(b.color, '#24453a'), 'stroke-width': 0.38 }));
    } else {
      const font = number(b.fontSize, 5, 1, 36);
      const clip = 'texto-' + ++clipIndex;
      g.append(svg('defs', {}, [svg('clipPath', { id: clip }, [svg('rect', { width: b.w, height: b.h })])]));
      const block = svg('g', { 'clip-path': 'url(#' + clip + ')' });
      for (const [i, line] of String(b.text ?? '').split('\n').entries()) {
        block.append(label(0.3, font * (0.94 + i * 1.23), line, { size: font, bold: b.bold, color: b.color, font: b.font }));
      }
      g.append(block);
    }
    if (edit) {
      g.append(svg('rect', { width: b.w, height: b.h, fill: 'transparent',
        stroke: b.id === selected ? '#e09e35' : 'none', 'stroke-width': 0.65, 'data-box': b.id }));
      if (b.id === selected) g.append(svg('rect', { x: b.w - 1.65, y: b.h - 1.65, width: 3.3, height: 3.3,
        fill: '#e09e35', stroke: '#ffffff', 'stroke-width': 0.4, 'data-resize': b.id }));
    }
    root.append(g);
  }
  if (project.sheet.baseMode !== 'external' && project.sheet.palette === 'paisajistico' &&
      project.sheet.boxes.some((b) => b.type === 'map' && !b.hidden)) {
    root.append(label(10,PAGE.h-2.2,landscape.credit,{ size:2.1,color:'#59635c' }));
  }
  if (project.sheet.baseMode === 'external' && project.sheet.externalAttribution) {
    const m = number(project.sheet.margin,10,0,70);
    wrap(project.sheet.externalAttribution,PAGE.w-2*m,2.3).slice(0,3).forEach((line,i,lines) =>
      root.append(label(m,PAGE.h-2-(lines.length-1-i)*2.5,line,{ size:2.3,color:'#33584a' })));
  }
  if (edit) {
    const mask = svg('g', { 'pointer-events': 'none', fill: 'none', stroke: '#76a9a5',
      'stroke-opacity': 0.73, 'stroke-width': 0.36, 'stroke-dasharray': '2.3 2' });
    if (project.sheet.guides) {
      const m = number(project.sheet.margin, 10, 0, 100);
      mask.append(svg('rect', { x: m, y: m, width: PAGE.w - 2 * m, height: PAGE.h - 2 * m }));
    }
    if (project.sheet.folds) mask.append(svg('path', { d: 'M74.25 0V420M148.5 0V420M222.75 0V420M0 210H297' }));
    root.append(mask);
  }
  return root;
}
