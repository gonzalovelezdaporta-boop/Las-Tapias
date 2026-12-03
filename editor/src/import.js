import JSZip from 'jszip';
import { CATEGORY_SYMBOL, checkGeometry, feature, layer, walk } from './model.js';

const direct = (node, name) => node && [...node.children].find((el) => el.localName === name);
const val = (node, name) => direct(node, name)?.textContent.trim() ?? '';
const all = (node, name) => [...node.getElementsByTagNameNS('*', name)];
const kmlColor = (value) => /^[\da-f]{8}$/i.test(value) ? {
  color: '#' + value.slice(6, 8) + value.slice(4, 6) + value.slice(2, 4),
  opacity: parseInt(value.slice(0, 2), 16) / 255,
} : {};
const coordList = (node) => val(node, 'coordinates').split(/\s+/).filter(Boolean)
  .map((s) => s.split(',').map(Number));

function kmlGeometry(node) {
  switch (node.localName) {
    case 'Point': return { type: 'Point', coordinates: coordList(node)[0] };
    case 'LineString': return { type: 'LineString', coordinates: coordList(node) };
    case 'Polygon': {
      const rings = [...node.children].filter((el) => /^(outer|inner)BoundaryIs$/.test(el.localName));
      return { type: 'Polygon', coordinates: rings.map((el) => coordList(direct(el, 'LinearRing'))) };
    }
    case 'MultiGeometry': {
      const geometries = [...node.children].map(kmlGeometry);
      return geometries.length && geometries.every(Boolean) ? { type: 'GeometryCollection', geometries } : null;
    }
    default: return null;
  }
}
function kmlStyle(node) {
  if (!node) return {};
  const line = direct(node, 'LineStyle');
  const poly = direct(node, 'PolyStyle');
  const icon = direct(node, 'IconStyle');
  const label = direct(node, 'LabelStyle');
  const style = {};
  if (line) {
    Object.assign(style, kmlColor(val(line, 'color')));
    if (val(line, 'width')) style.width = Number(val(line, 'width'));
  }
  if (poly) {
    const color = kmlColor(val(poly, 'color'));
    if (color.color) Object.assign(style, { fill: color.color, fillOpacity: color.opacity });
    if (val(poly, 'fill') === '0') style.fillOpacity = 0;
    if (val(poly, 'outline') === '0') style.width = 0;
  }
  if (icon) {
    Object.assign(style, kmlColor(val(icon, 'color')));
    const reference = direct(icon, 'Icon');
    if (reference) style.iconRef = val(reference, 'href');
    if (val(icon, 'scale')) style.size = 2.2 * Number(val(icon, 'scale'));
  }
  if (label) {
    const scale = val(label, 'scale');
    if (scale) Object.assign(style, { labels: +scale > 0, labelSize: 2.8 * +scale });
    const color = kmlColor(val(label, 'color')).color;
    if (color) style.labelColor = color;
  }
  return style;
}
function parseKml(text, name, icons, report, ordinal) {
  const xml = new DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror') || xml.documentElement.localName !== 'kml') {
    throw new Error('KML inválido');
  }
  const styles = new Map(all(xml, 'Style').filter((n) => n.id).map((n) => [n.id, kmlStyle(n)]));
  const maps = new Map(all(xml, 'StyleMap').filter((n) => n.id).map((n) =>
    [n.id, val([...n.children].find((pair) => val(pair, 'key') === 'normal') ?? n, 'styleUrl')]));
  report.unsupported += ['GroundOverlay', 'ScreenOverlay', 'NetworkLink', 'Track', 'Model']
    .reduce((sum, tag) => sum + all(xml, tag).length, 0);
  const parseContainer = (node, fallback) => {
    const group = layer(val(node, 'name') || fallback, { visible: val(node, 'visibility') !== '0', description: val(node, 'description') });
    for (const child of node.children) {
      if (['Document', 'Folder'].includes(child.localName)) {
        group.children.push(parseContainer(child, 'Carpeta'));
      } else if (child.localName === 'Placemark') {
        const importIndex = ++ordinal.value;
        const geometry = [...child.children].map(kmlGeometry).find(Boolean);
        if (!checkGeometry(geometry)) {
          report.skipped++;
          continue;
        }
        const reference = val(child, 'styleUrl');
        const key = reference.replace(/^#/, '');
        const mapped = maps.get(key)?.replace(/^#/, '') ?? key;
        const style = { ...styles.get(mapped), ...kmlStyle(direct(child, 'Style')) };
        if (reference) {
          style.originalStyle = reference;
          const myMapsColor = reference.match(/^#icon-\d+-([0-9a-f]{6})(?:-|$)/i)?.[1];
          if (myMapsColor && !style.color) style.color = '#' + myMapsColor;
          if (!styles.has(mapped) && !direct(child, 'Style')) report.unresolvedStyles++;
        }
        if (style.iconRef) {
          const href = style.iconRef.replace(/^\.\//, '');
          if (icons.has(href)) {
            style.icon = icons.get(href);
            style.symbol = 'original';
            report.icons++;
          } else {
            report.unresolvedIcons++;
          }
        }
        const fields = {};
        for (const data of all(child, 'Data')) fields[data.getAttribute('name')] = val(data, 'value');
        for (const data of all(child, 'SimpleData')) fields[data.getAttribute('name')] = data.textContent;
        const properties = { ...fields, name: val(child, 'name'), description: val(child, 'description'),
          category: group.name, ...(child.id ? { originalId: child.id } : {}) };
        const f = feature(geometry, properties, style);
        f.visible = val(child, 'visibility') !== '0';
        f.importIndex = importIndex;
        group.features.push(f);
      }
    }
    if (group.features.length) group.style = {
      color: group.features[0].style.color || '#277865', symbol: CATEGORY_SYMBOL[group.name] || 'pin',
      width: 1.4, size: 2.3, labels: false,
    };
    return group;
  };
  const root = parseContainer(xml.documentElement, name);
  return root.children.length === 1 && !root.features.length ? root.children[0] : root;
}

function geoStyle(p, report) {
  const hex = (v) => typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : undefined;
  const color = hex(p['marker-color'] ?? p.stroke ?? p.color) ||
    p.source_style?.match?.(/-([0-9A-F]{6})(?:-|$)/i)?.[0]?.replace('-', '#');
  const style = {};
  if (color) style.color = color;
  if (hex(p.fill)) style.fill = p.fill;
  const fields = { 'stroke-width': 'width', 'stroke-opacity': 'opacity', 'fill-opacity': 'fillOpacity' };
  for (const [source, key] of Object.entries(fields)) {
    if (p[source] !== undefined && Number.isFinite(+p[source])) style[key] = +p[source];
  }
  if (p['marker-size']) style.size = ({ small: 1.7, medium: 2.4, large: 3.3 })[p['marker-size']] || 2.4;
  if (p.source_style) style.originalStyle = p.source_style;
  if (p['marker-symbol'] && p['marker-symbol'] !== 'pin') {
    style.iconRef = String(p['marker-symbol']);
    report.unresolvedIcons++;
  }
  return style;
}
function parseGeoJson(text, name, report) {
  const data = JSON.parse(text);
  if (!data || typeof data.type !== 'string') throw new Error('GeoJSON inválido');
  if (data.crs && !/4326|CRS84/i.test(JSON.stringify(data.crs))) throw new Error('Se requiere GeoJSON WGS84 (EPSG:4326)');
  const values = data.type === 'FeatureCollection' ? data.features :
    [data.type === 'Feature' ? data : { type: 'Feature', geometry: data }];
  if (!Array.isArray(values)) throw new Error('Colección GeoJSON inválida');
  const root = layer(data.name ? String(data.name) : name);
  for (const [index, item] of values.entries()) {
    if (!checkGeometry(item?.geometry)) {
      report.skipped++;
      continue;
    }
    const p = { ...(item.properties ?? {}) };
    if (item.id !== undefined) p.originalId = item.id;
    const path = Array.isArray(p.layerPath) ? p.layerPath : [p.layer, p.category ?? p.categoria];
    let group = root;
    for (const value of path.filter(Boolean).slice(0, 20)) {
      const title = String(value);
      let sub = group.children.find((l) => l.name === title);
      if (!sub) {
        sub = layer(title, { style: { color: '#277865', width: 1.3, size: 2.3,
          symbol: CATEGORY_SYMBOL[title] || 'pin' } });
        group.children.push(sub);
      }
      group = sub;
    }
    group.features.push({ ...feature(item.geometry, p, geoStyle(p, report)), importIndex: index + 1 });
  }
  return root;
}

const drawableSvg = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line', 'text', 'tspan']);
const drawableAttrs = new Set(['viewBox', 'width', 'height', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry', 'd',
  'x1', 'x2', 'y1', 'y2', 'points', 'fill', 'stroke', 'stroke-width', 'opacity', 'fill-opacity',
  'stroke-opacity', 'stroke-linejoin', 'stroke-linecap', 'transform', 'fill-rule',
  'font-size', 'font-weight', 'text-anchor', 'dominant-baseline']);
export function sanitizeSvg(text) {
  const parsed = new DOMParser().parseFromString(text, 'image/svg+xml');
  const root = parsed.documentElement;
  if (root.localName !== 'svg' || parsed.querySelector('parsererror')) throw new Error('SVG inválido');
  for (const n of [root, ...root.querySelectorAll('*')]) {
    if (!drawableSvg.has(n.localName) || n.namespaceURI !== 'http://www.w3.org/2000/svg') {
      n.remove();
      continue;
    }
    for (const a of [...n.attributes]) {
      if (!drawableAttrs.has(a.name) || /url\s*\(/i.test(a.value)) n.removeAttribute(a.name);
    }
  }
  return new XMLSerializer().serializeToString(root);
}

const iconMime = (path) => ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  svg: 'image/svg+xml' })[path.split('.').pop().toLowerCase()];
async function unpackKmz(file) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  const kmls = entries.filter((entry) => /\.kml$/i.test(entry.name));
  const main = kmls.find((entry) => /(^|\/)doc\.kml$/i.test(entry.name));
  if (!kmls.length) throw new Error('El KMZ no contiene KML');
  const icons = new Map();
  await Promise.all(entries.filter((entry) => iconMime(entry.name)).map(async (entry) => {
    const mime = iconMime(entry.name);
    try {
      const asset = mime === 'image/svg+xml'
        ? { svg: sanitizeSvg(await entry.async('text')) }
        : { uri: 'data:' + mime + ';base64,' + await entry.async('base64') };
      icons.set(entry.name, asset);
    } catch {
      // La referencia original permanece en el punto para elegir un reemplazo.
    }
  }));
  return Promise.all((main ? [main, ...kmls.filter((k) => k !== main)] : kmls).map(async (kml) => {
    const prefix = kml.name.slice(0, kml.name.lastIndexOf('/') + 1);
    const local = new Map(icons);
    for (const [path, asset] of icons) if (path.startsWith(prefix)) local.set(path.slice(prefix.length), asset);
    return { name: kml.name, text: await kml.async('text'), icons: local };
  }));
}
export async function importMapFile(file) {
  const report = { file: file.name, groups: 0, features: 0, types: {}, skipped: 0, icons: 0, unresolvedIcons: 0,
    unresolvedStyles: 0, unsupported: 0 };
  const name = file.name.replace(/\.[^.]+$/, '');
  let root;
  const ordinal = { value: 0 };
  if (/\.kmz$/i.test(file.name)) {
    const documents = await unpackKmz(file);
    const children = documents.map((doc) => parseKml(doc.text, doc.name, doc.icons, report, ordinal));
    root = children.length === 1 ? children[0] : layer(name, { children });
  } else if (/\.kml$/i.test(file.name)) {
    root = parseKml(await file.text(), name, new Map(), report, ordinal);
  } else {
    root = parseGeoJson(await file.text(), name, report);
  }
  walk([root], (l) => {
    report.groups++;
    report.features += l.features.length;
    for (const f of l.features) report.types[f.geometry.type] = (report.types[f.geometry.type] ?? 0) + 1;
  });
  return { root, report };
}

export async function imageAsset(file, svgOnly = false) {
  if (/\.svg$/i.test(file.name)) return { svg: sanitizeSvg(await file.text()) };
  if (svgOnly || !/\.(png|jpe?g|webp)$/i.test(file.name)) throw new Error('Elegí un SVG, PNG, JPG o WebP compatible');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ uri: String(reader.result) });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
