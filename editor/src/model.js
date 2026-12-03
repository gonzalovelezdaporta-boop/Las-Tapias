import proj4 from 'proj4';

export const PAGE = { w: 420, h: 297 };
export const DEFAULT_BOX = [291700, 6431500, 311700, 6469050];
const LOCAL_BOX = [292000, 6453600, 311520, 6468340];
export const PROJECT_KEY = 'las-tapias-editor-v1';
export const BASE_STYLES = {
  bandas_relieve: ['Masas de relieve', '#83aa82', 0, 1, '#bcd6a8'],
  relieve: ['Relieve', '#779974', 0.25, 0.32],
  agua_superficies: ['Superficies de agua', '#73b7c9', 0.45, 1, '#a4dce6'],
  hidrografia: ['Ríos y arroyos', '#63b7cd', 0.75, 0.92],
  limites: ['Límites', '#8e8c76', 0.5, 0.59],
  vialidad_sendas: ['Senderos', '#f8f6e4', 0.25, 0.86],
  vialidad_calles: ['Calles y accesos', '#fff9e8', 0.5, 1],
  vialidad_secundaria: ['Caminos secundarios', '#fff7db', 1, 1],
  vialidad_principal: ['Caminos principales', '#fff9e1', 1.5, 1],
  vialidad_rutas: ['Rutas', '#fffcef', 2, 1],
  localidades: ['Localidades', '#223b31', 0.5, 1],
};
export const SYMBOLS = {
  pin: 'Pin', dot: 'Círculo', dining: 'Gastronomía', mountain: 'Naturaleza',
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
      style: { ...inherited.style, ...l.style }, base: inherited.base || l.base };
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
export function makeProject(tourism, base) {
  const categories = new Map();
  for (const item of tourism.features) {
    const p = item.properties;
    const category = p.category || 'Atractivos';
    if (!categories.has(category)) categories.set(category, layer(category, {
      style: { symbol: CATEGORY_SYMBOL[category] || 'pin', labels: false, size: 2.1, width: 1.5 },
    }));
    const color = p.source_style?.match(/-([0-9A-F]{6})(?:-|$)/i)?.[1];
    const l = categories.get(category);
    if (color && !l.style.color) l.style.color = '#' + color;
    l.features.push(feature(item.geometry, p, color ? { color: '#' + color, originalStyle: p.source_style } : {}));
  }
  const background = Object.entries(BASE_STYLES).map(([key, [name, color, width, opacity, fill]]) =>
    layer(name, { key, base: true, style: {
      color, width, opacity, fill: fill ?? color, size: 1.15, labelSize: 2.3,
      labels: key === 'localidades', dash: key === 'limites' || key === 'vialidad_sendas',
    } }));
  const bandColors = ['#edf2d9', '#dfebcb', '#cfe2b6', '#b7d4a6', '#a2c69b', '#8dbb9e'];
  const byKey = new Map(background.map((l) => [l.key, l]));
  for (const item of base.features) {
    const style = item.properties.layer === 'bandas_relieve'
      ? { fill: bandColors[Math.max(0,Math.min(5, Math.floor((item.properties.elev_m - 460) / 140) + 1))],
        fillOpacity: 1, width: 0 } : {};
    byKey.get(item.properties.layer)?.features.push(feature(item.geometry, item.properties, style));
  }
  return {
    version: 1, name: 'Plano turístico de Las Tapias',
    layers: [layer('Mapa base', { base: true, locked: true, children: background }),
      layer('Turismo · Las Tapias', { children: [...categories.values()] })],
    view: [...LOCAL_BOX],
    sheet: { margin: 10, folds: true, guides: true, palette: 'serrana',
      boxes: [
        box('title', 13, 10, 394, 18, { text: 'Las Tapias', fontSize: 14, bold: true, font: 'Liberation Serif' }),
        box('text', 14, 29, 393, 10, { text: 'PLANO TURÍSTICO  /  TRASLASIERRA, CÓRDOBA', fontSize: 3.7, color: '#477568' }),
        box('map', 13, 44, 275, 232, { bounds: [...LOCAL_BOX] }),
        box('legend', 300, 44, 107, 80, { title: 'Referencias', legendOrder: [], legendNames: {}, fontSize: 3.6 }),
        box('text', 301, 129, 106, 8, { text: 'CONTEXTO REGIONAL', fontSize: 3.4, bold: true }),
        box('map', 300, 140, 107, 136, { bounds: [...DEFAULT_BOX] }),
        box('north', 18, 50, 14, 21),
        box('scale', 20, 263, 69, 10),
        box('text', 14, 281, 393, 6, { text: 'Inventario My Maps · © colaboradores de OpenStreetMap (ODbL) · relieve a partir de HGT', fontSize: 2.55, color: '#536b61' }),
      ],
    },
  };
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
