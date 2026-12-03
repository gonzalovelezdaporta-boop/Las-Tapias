import proj4 from 'proj4';

export const PAGE = { w: 297, h: 420 };
export const DEFAULT_BOX = [291700, 6431500, 311700, 6469050];
const LOCAL_BOX = [291980, 6453900, 311460, 6468390];
export const CATALOG_VERSION = 'KMZ 2026-12-03';
export const PROJECT_KEY = 'las-tapias-editor-v1';
export const BASE_STYLES = {
  bandas_relieve: ['Masas de relieve', '#83aa82', 0, 1, '#c4dfb1'],
  textura_monte: ['Monte serrano · trama ilustrativa', '#309c8c', 0, 0.87],
  relieve: ['Curvas de nivel', '#619976', 0.25, 0.17],
  agua_superficies: ['Superficies de agua', '#67b5cd', 0.55, 1, '#85d1e8'],
  hidrografia: ['Ríos y arroyos', '#85d1e8', 0.75, 0.97],
  limites: ['Límites', '#8e8c76', 0.5, 0.59],
  vialidad_sendas: ['Senderos', '#f8f6e4', 0.25, 0.86],
  vialidad_calles: ['Calles y accesos', '#fff9e8', 0.5, 1],
  vialidad_secundaria: ['Caminos secundarios', '#fff7db', 1, 1],
  vialidad_principal: ['Caminos principales', '#fff9e1', 1.5, 1],
  vialidad_rutas: ['Rutas', '#fffcef', 2, 1],
  localidades: ['Localidades', '#223b31', 0.5, 1],
};
export const SYMBOLS = {
  pin: 'Pin', dot: 'Círculo', grove: 'Copas ilustrativas', dining: 'Gastronomía', mountain: 'Naturaleza',
  bed: 'Alojamiento', museum: 'Cultura', basket: 'Productos', bike: 'Bicicleta',
  chapel: 'Capilla', wine: 'Vino', olive: 'Olivo', original: 'Original importado',
};
export const CATEGORY_SYMBOL = {
  'GASTRONÓMICOS': 'dining', 'NATURALEZA': 'mountain', 'ALOJAMIENTOS': 'bed',
  'PRODUCTOS REGIONALES': 'basket', 'CULTURA Y RECREACIÓN': 'museum',
  'CIRCUITOS CICLISTAS': 'bike', 'CIRCUITO RELIGIOSO': 'chapel',
  'CAMINO DEL VINO': 'wine', 'CAMINO DEL OLIVO': 'olive',
};
export const PALETTES = {
  paisajistico: { name: 'Paisajístico ilustrado', land: '#f1f2e8' },
  yilan: { name: 'Serrana ilustrada', land: '#fcfdf7', green: '#40996f', water: '#85d1e8', surface: '#85d1e8', road: '#fffdf1', boundary: '#8a9278', canopy: '#309c8c' },
  claro: { name: 'Claro', land: '#fffdf7', green: '#a2b498', water: '#68aec6', surface: '#bfe0e9', road: '#ffffff', boundary: '#b1aa91' },
  minimo: { name: 'Minimalista', land: '#f6f5f0', green: '#a2aca2', water: '#769dae', surface: '#d2e3e7', road: '#ffffff', boundary: '#a29d94' },
  topo: { name: 'Topográfico', land: '#f0e8d2', green: '#91764a', water: '#579cb6', surface: '#a6cfd5', road: '#fffbde', boundary: '#8a7a61' },
  serrana: { name: 'Serrana', land: '#edf2d9', green: '#779974', water: '#63b7cd', surface: '#a4dce6', road: '#fff8e0', boundary: '#8e8c76' },
  fresca: { name: 'Verde y agua', land: '#e1efe4', green: '#5e9784', water: '#4e9db7', surface: '#a8d8e7', road: '#fffdf0', boundary: '#748873' },
  papel: { name: 'Tinta cálida', land: '#f1e7ce', green: '#a48b6d', water: '#7297a7', surface: '#aed3d7', road: '#fff9e8', boundary: '#8f786b' },
};
const utm = '+proj=utm +zone=20 +south +datum=WGS84 +units=m +no_defs';
const projectCoordinates = proj4('EPSG:4326', utm);
export const toMap = (p) => projectCoordinates.forward(p.slice(0, 2));
export const toWgs = (p) => projectCoordinates.inverse(p);
export const id = () => crypto.randomUUID();
export const geometryCoordinates = (geometry) => {
  if (geometry.type === 'GeometryCollection') return geometry.geometries.flatMap(geometryCoordinates);
  const result = [];
  const visit = (value) => {
    if (typeof value[0] === 'number') result.push(value);
    else value.forEach(visit);
  };
  visit(geometry.coordinates);
  return result;
};
export const geometryTypes = {
  Point: 0, MultiPoint: 1, LineString: 1, MultiLineString: 2, Polygon: 2, MultiPolygon: 3,
};
export function checkGeometry(g) {
  if (!g || typeof g !== 'object') return false;
  if (g.type === 'GeometryCollection') {
    return Array.isArray(g.geometries) && g.geometries.length > 0 && g.geometries.every(checkGeometry);
  }
  const depth = geometryTypes[g.type];
  if (depth === undefined) return false;
  const valid = (array, level) => {
    if (!Array.isArray(array) || array.length === 0) return false;
    if (level > 0) return array.every((part) => valid(part, level - 1));
    return array.length >= 2 && array.every(Number.isFinite) &&
      Math.abs(array[0]) <= 180 && Math.abs(array[1]) <= 90;
  };
  if (!valid(g.coordinates, depth)) return false;
  const ring = (r) => r.length >= 4 && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1];
  if (g.type === 'Polygon') return g.coordinates.every(ring);
  if (g.type === 'MultiPolygon') return g.coordinates.every((p) => p.every(ring));
  if (g.type === 'LineString') return g.coordinates.length >= 2;
  if (g.type === 'MultiLineString') return g.coordinates.every((l) => l.length >= 2);
  return true;
}
export function layer(name, options = {}) {
  return { id: id(), name, visible: true, locked: false, style: {}, features: [], children: [], ...options };
}
export function feature(geometry, properties, style = {}) {
  return { id: id(), geometry, name: String(properties.name ?? properties.Nombre ?? properties.title ?? ''),
    description: String(properties.description ?? properties.Descripción ?? ''), properties, style };
}
export function walk(layers, fn, inherited = {}) {
  for (const l of layers) {
    const state = { visible: inherited.visible !== false && l.visible, locked: inherited.locked || l.locked,
      style: { ...inherited.style, ...l.style }, base: inherited.base || l.base,
      archived: inherited.archived || l.archived, external: inherited.external || l.external };
    fn(l, state);
    walk(l.children, fn, state);
  }
}
export function findLayer(layers, key) {
  for (let index = 0; index < layers.length; index++) {
    const l = layers[index];
    if (l.id === key) return { layer: l, siblings: layers, index };
    const child = findLayer(l.children, key);
    if (child) return child;
  }
  return null;
}
export function findFeature(layers, key) {
  let result;
  walk(layers, (l, state) => {
    const f = l.features.find((item) => item.id === key);
    if (f) result = { feature: f, layer: l, state };
  });
  return result;
}
export function extent(layers, onlyVisible = true) {
  const bounds = [Infinity, Infinity, -Infinity, -Infinity];
  walk(layers, (l, state) => {
    if (onlyVisible && !state.visible) return;
    for (const f of l.features) for (const coord of geometryCoordinates(f.geometry)) {
      const [x, y] = toMap(coord);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      bounds[0] = Math.min(bounds[0], x);
      bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x);
      bounds[3] = Math.max(bounds[3], y);
    }
  });
  return bounds.every(Number.isFinite) ? bounds : null;
}
function legacyArchive(tourism, original) {
  const names = new Map();
  walk([tourism], (l) => {
    for (const f of l.features) {
      const key = JSON.stringify([l.name, f.name, f.geometry.type]);
      names.set(key, (names.get(key) ?? 0) + 1);
    }
  });
  const archive = layer('Archivo · catálogo anterior', { visible: false, locked: true, archived: true, children: [] });
  for (const item of original.features) {
    const p = item.properties;
    const key = JSON.stringify([p.category, p.name, item.geometry.type]);
    if (names.get(key) > 0) {
      names.set(key, names.get(key) - 1);
      continue;
    }
    let group = archive.children.find((l) => l.name === p.category);
    if (!group) {
      group = layer(p.category, { style: { symbol: CATEGORY_SYMBOL[p.category] || 'pin' } });
      archive.children.push(group);
    }
    const rgb = p.source_style?.match(/-([0-9A-F]{6})(?:-|$)/i)?.[1];
    group.features.push(feature(item.geometry, p, { originalStyle: p.source_style, color: rgb ? '#' + rgb : '#277865' }));
  }
  return archive;
}

export function makeProject(tourism, base, original, report) {
  const background = Object.entries(BASE_STYLES).map(([key, [name, color, width, opacity, fill]]) =>
    layer(name, { key, base: true, style: {
      color, width, opacity, fill: fill ?? color, size: key === 'textura_monte' ? 2 : 1.15, labelSize: 2.3,
      symbol: key === 'textura_monte' ? 'grove' : 'pin',
      labels: key === 'localidades', dash: key === 'limites' || key === 'vialidad_sendas',
    } }));
  const bandColors = ['#e7efc7', '#d8e9bc', '#c4dfb1', '#b3d8a7', '#a5cfa0', '#91c29c'];
  const byKey = new Map(background.map((l) => [l.key, l]));
  for (const item of base.features) {
    const style = item.properties.layer === 'bandas_relieve'
      ? { fill: bandColors[Math.max(0,Math.min(5, Math.floor((item.properties.elev_m - 460) / 140) + 1))],
        fillOpacity: 1, width: 0 } : {};
    byKey.get(item.properties.layer)?.features.push(feature(item.geometry, item.properties, style));
  }
  return {
    version: 1, name: 'Plano turístico de Las Tapias', catalog: CATALOG_VERSION, catalogReport: report,
    layers: [layer('Mapa base', { base: true, locked: true, children: background }),
      legacyArchive(tourism, original), tourism],
    view: [...LOCAL_BOX],
    sheet: {
      orientation: 'portrait', margin: 10, folds: true, guides: true, palette: 'yilan',
      symbolScale: 1, numberSize: 2.55, numberGap: 0.85,
      boxes: [
        box('title', 10, 10, 275, 18, { text: 'Las Tapias', fontSize: 14, bold: true, color: '#126f78' }),
        box('text', 11, 30, 275, 9, { text: 'PLANO TURÍSTICO  /  TRASLASIERRA, CÓRDOBA', fontSize: 3.5, color: '#147897' }),
        box('map', 10, 44, 184, 356, { bounds: [...DEFAULT_BOX] }),
        box('legend', 200, 44, 87, 356, { title: 'Referencias', legendOrder: [], legendNames: {},
          fontSize: 3.1, lineHeight: 1.22, entryGap: 0.65, color: '#126f78' }),
        box('north', 14, 49, 12, 17),
        box('scale', 15, 386, 68, 10),
        box('text', 10, 404, 277, 7, { text: 'KMZ My Maps · 03/12/2026 · © colaboradores de OpenStreetMap (ODbL) · relieve HGT', fontSize: 2.35 }),
      ],
    },
  };
}
export const isTouristPoint = (f) => ['Point', 'MultiPoint'].includes(f.geometry.type);

export function assignNumbers(layers) {
  let number = 0;
  const groups = layers.map((root) => {
    const pending = [];
    walk([root], (l, state) => {
      if (state.base || state.archived) return;
      for (const f of l.features.filter(isTouristPoint)) {
        if (Number.isInteger(f.number) && f.number > 0) number = Math.max(number, f.number);
        else pending.push(f);
      }
    });
    return pending.sort((a, b) => (a.importIndex ?? Infinity) - (b.importIndex ?? Infinity));
  });
  for (const pending of groups) for (const f of pending) f.number = ++number;
}

export function prepareProject(project) {
  if (project.sheet.orientation !== 'portrait') {
    const sx = PAGE.w / 420;
    const sy = PAGE.h / 297;
    for (const b of project.sheet.boxes) {
      b.x *= sx;
      b.w *= sx;
      b.y *= sy;
      b.h *= sy;
    }
    project.sheet.orientation = 'portrait';
  }
  assignNumbers(project.layers);
  return project;
}

export function box(type, x, y, w, h, options = {}) {
  return { id: id(), type, x, y, w, h, color: '#24453a', fontSize: 5,
    text: '', fill: '#ffffff', opacity: 1, ...options };
}
export function checkProject(value) {
  const nodes = (layers, depth = 0) => depth < 40 && Array.isArray(layers) && layers.every((l) =>
    l && typeof l.id === 'string' && typeof l.name === 'string' && l.style && Array.isArray(l.features) &&
    l.features.every((f) => f && typeof f.id === 'string' && typeof f.name === 'string' && checkGeometry(f.geometry)) &&
    nodes(l.children, depth + 1));
  return value?.version === 1 && typeof value.name === 'string' && nodes(value.layers) &&
    Array.isArray(value.view) && value.view.length === 4 && value.view.every(Number.isFinite) &&
    value.view[2] > value.view[0] && value.view[3] > value.view[1] && value.sheet &&
    Array.isArray(value.sheet.boxes) && value.sheet.boxes.every((b) => b && typeof b.id === 'string' &&
      typeof b.type === 'string' && [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 0 && b.h > 0);
}
export function database() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(PROJECT_KEY, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('proyectos');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => resolve(open.result);
  });
}
export async function savedProject(value) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('proyectos', value ? 'readwrite' : 'readonly');
      const store = tx.objectStore('proyectos');
      const request = value ? store.put(value, 'activo') : store.get('activo');
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
