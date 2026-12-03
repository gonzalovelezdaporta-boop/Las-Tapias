import { checkGeometry, feature, layer, PALETTES, walk } from './model.js';

const ptPerPixel = 72 / 96;
const mmPerPixel = 25.4 / 96;
const types = new Set(['background', 'fill', 'line', 'circle']);
const allowedPaint = new Set(['background-color', 'background-opacity', 'line-color', 'line-width',
  'line-opacity', 'line-dasharray', 'fill-color', 'fill-opacity', 'fill-outline-color', 'circle-color',
  'circle-opacity', 'circle-radius', 'circle-stroke-color', 'circle-stroke-width', 'circle-stroke-opacity']);

function publicUrl(raw, base) {
  const url = new URL(raw, base);
  if (url.protocol !== 'https:' || url.username || url.password ||
      [...url.searchParams.keys()].some((key) => /key|token|credential|secret/i.test(key)) ||
      /\{[^}]+\}/.test(url.href)) {
    throw new Error('Usá recursos HTTPS públicos, sin API key, token ni parámetros de plantilla.');
  }
  return url.href;
}
async function readPublic(raw, base) {
  const url = publicUrl(raw, base);
  let response;
  try {
    response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(12000) });
  } catch {
    throw new Error('El recurso no responde o bloquea el acceso desde el navegador (CORS).');
  }
  if (!response.ok) throw new Error('El recurso respondió HTTP ' + response.status + '. Verificá el acceso público y la API key.');
  return response.json();
}
const canvas = document.createElement('canvas').getContext('2d');
function readColor(value, fallback) {
  if (!value) return fallback;
  if (typeof value !== 'string' || !CSS.supports('color', value)) throw new Error('El estilo tiene un color incompatible.');
  canvas.fillStyle = '#000000';
  canvas.fillStyle = value;
  const result = canvas.fillStyle;
  if (!/^#[0-9a-f]{6}$/i.test(result)) throw new Error('Usá colores opacos y ajustá la transparencia con la propiedad de opacidad.');
  return result;
}
function matches(filter, row) {
  if (!filter) return true;
  const [op, ref, ...values] = filter;
  if (op === 'all' || op === 'any') {
    return [ref, ...values][op === 'all' ? 'every' : 'some']((part) => matches(part, row));
  }
  const key = Array.isArray(ref) && ref[0] === 'get' ? ref[1] : ref;
  if (typeof key !== 'string' || !['==','!=','in','!in','has','!has'].includes(op)) {
    throw new Error('Filtro MapLibre incompatible.');
  }
  const value = key === '$type' ? row.geometry.type.replace(/^Multi/, '') : row.properties?.[key];
  const expected = Array.isArray(values[0]) && values[0][0] === 'literal' ? values[0][1] : values;
  if (op === 'has' || op === '!has') return (value !== undefined) === (op === 'has');
  return expected.includes(value) === (op === '==' || op === 'in');
}
const n = (value, fallback) => Number.isFinite(value) ? value : fallback;

const wizardLayers = {
  all: ['bandas_relieve','relieve','textura_monte','agua_superficies','hidrografia','limites','localidades',
    'vialidad_rutas','vialidad_principal','vialidad_secundaria','vialidad_calles','vialidad_sendas'],
  road: ['vialidad_rutas','vialidad_principal','vialidad_secundaria','vialidad_calles','vialidad_sendas'],
  'road.highway': ['vialidad_rutas'],
  'road.arterial': ['vialidad_principal','vialidad_secundaria'],
  'road.local': ['vialidad_calles','vialidad_sendas'],
  water: ['agua_superficies','hidrografia'],
  landscape: ['bandas_relieve','relieve','textura_monte'],
  'landscape.natural': ['bandas_relieve','relieve','textura_monte'],
  administrative: ['limites','localidades'],
  'administrative.locality': ['localidades'],
};
const wizardElements = new Set(['all','geometry','geometry.fill','geometry.stroke',
  'labels','labels.text','labels.text.fill','labels.text.stroke','labels.icon']);

function wizardColor(color, attrs) {
  const original = attrs.color ? readColor(attrs.color,'#000000') : color;
  if (!original || attrs.lightness === undefined && attrs.saturation === undefined) return original;
  const rgb = [1,3,5].map((i) => parseInt(original.slice(i,i+2),16));
  const light = Math.max(-1,Math.min(1,(attrs.lightness ?? 0)/100));
  const sat = Math.max(0,(attrs.saturation ?? 0)/100 + 1);
  const mean = .2126*rgb[0] + .7152*rgb[1] + .0722*rgb[2];
  return '#' + rgb.map((c) => {
    const v = mean + (c-mean)*sat;
    return Math.round(Math.min(255,Math.max(0,v*(1-Math.abs(light))+(light>0 ? 255*light : 0))))
      .toString(16).padStart(2,'0');
  }).join('');
}
function applyWizard(rules, project) {
  const original = project.layers.find((l) => l.base && !l.external);
  if (!original) throw new Error('El proyecto no tiene una base local para aplicar las reglas de Styling Wizard.');
  const root = layer('Estilo de Styling Wizard', { base:true, external:true, locked:true });
  root.children = original.children.map((l) => layer(l.name, {
    key:l.key, base:true, features:l.features.map((f) => ({ ...f, id:crypto.randomUUID(),style:{ ...f.style } })),
    style:{ ...l.style }, visible:l.visible,
  }));
  let background = PALETTES[project.sheet.palette]?.land ?? '#ffffff';
  const unavailable = new Set();
  for (const rule of rules) {
    if (!Array.isArray(rule.stylers) || !rule.stylers.length) throw new Error('Estilo para Google Maps incompleto. Cada regla requiere stylers.');
    const category = rule.featureType ?? 'all';
    const element = rule.elementType ?? 'all';
    const keys = wizardLayers[category];
    if (!keys || !wizardElements.has(element)) { unavailable.add(category + ' / ' + element); continue; }
    const attrs = Object.assign({},...rule.stylers);
    for (const key of Object.keys(attrs)) {
      if (!['color','visibility','weight','lightness','saturation'].includes(key)) unavailable.add('styler ' + key);
    }
    if (!element.startsWith('labels') && ['all','landscape','landscape.natural'].includes(category)) {
      background = wizardColor(background,attrs);
    }
    for (const target of root.children.filter((l) => keys.includes(l.key))) {
      if (element.startsWith('labels')) {
        if (attrs.visibility) target.style.labels = attrs.visibility !== 'off';
        if (element.endsWith('fill') && attrs.color) target.style.labelColor = readColor(attrs.color);
      } else {
        if (attrs.visibility) target.visible = attrs.visibility !== 'off';
        if (element !== 'geometry.fill') {
          target.style.color = wizardColor(target.style.color,attrs);
          if (Number.isFinite(attrs.weight)) target.style.width = attrs.weight * ptPerPixel;
        }
        if (element !== 'geometry.stroke') {
          target.style.fill = wizardColor(target.style.fill,attrs);
          for (const f of target.features) if (f.style.fill) f.style.fill = wizardColor(f.style.fill,attrs);
        }
      }
    }
  }
  return { layer:root, background, attribution:'© colaboradores de OpenStreetMap (ODbL) · relieve local HGT',
    warning:unavailable.size ? 'Reglas sin equivalente local: ' + [...unavailable].join(', ') : '' };
}

export async function loadBasemap(input, isUrl, project) {
  const origin = isUrl ? publicUrl(input.trim()) : undefined;
  const style = isUrl ? await readPublic(origin) : JSON.parse(await input.text());
  if (Array.isArray(style)) return applyWizard(style,project);
  if (style?.version !== 8 || !Array.isArray(style.layers) || !style.sources) {
    throw new Error('Se requiere un estilo MapLibre v8 con layers y sources.');
  }
  if (style.sprite || style.glyphs) throw new Error('Este estilo usa sprites o tipografías externas. Exportá capas GeoJSON sin esos recursos.');
  const name = typeof style.name === 'string' ? style.name : 'Estilo MapLibre';
  const result = layer(name, { base: true, external: true, locked: true });
  const sources = new Map();
  const attribution = new Set();
  let background = '#ffffff';
  for (const item of style.layers) {
    if (!types.has(item.type)) throw new Error('Capa incompatible: ' + item.id + ' (' + item.type + '). Se admiten fondo, polígonos, líneas y círculos GeoJSON.');
    if (item['source-layer'] || item.minzoom !== undefined || item.maxzoom !== undefined) {
      throw new Error('El estilo depende de teselas vectoriales o reglas de zoom dinámicas.');
    }
    if (item.layout?.visibility === 'none') continue;
    const p = item.paint ?? {};
    for (const [key, value] of Object.entries(p)) {
      if (!allowedPaint.has(key) || typeof value === 'object' &&
          !(key === 'line-dasharray' && Array.isArray(value) && value.every(Number.isFinite))) {
        throw new Error('Pintura dinámica o incompatible en ' + item.id + ' (' + key + ').');
      }
    }
    if (item.type === 'background') {
      if (p['background-opacity'] !== undefined && p['background-opacity'] !== 1) {
        throw new Error('El fondo MapLibre debe tener opacidad 1.');
      }
      background = readColor(p['background-color'], '#ffffff');
      continue;
    }
    if (!sources.has(item.source)) {
      const source = style.sources[item.source];
      if (source?.type !== 'geojson') throw new Error('La fuente ' + item.source + ' debe ser GeoJSON público. No se admiten teselas ni proveedores con API key.');
      const data = typeof source.data === 'string' ? await readPublic(source.data, origin) : source.data;
      if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features) ||
          data.features.some((row) => !checkGeometry(row.geometry))) {
        throw new Error('Fuente GeoJSON inválida o con coordenadas fuera de WGS84.');
      }
      sources.set(item.source, data.features);
      if (source.attribution) {
        const parsed = new DOMParser().parseFromString(String(source.attribution), 'text/html');
        attribution.add(parsed.body.textContent.trim());
      }
    }
    const accepted = { fill: /Polygon$/, line: /(?:LineString|Polygon)$/, circle: /Point$/ }[item.type];
    const appearance = item.type === 'fill' ? { width: .35,
      fill: readColor(p['fill-color'], '#a7ccb2'), fillOpacity: n(p['fill-opacity'], 1),
      color: readColor(p['fill-outline-color'], p['fill-color'] ? readColor(p['fill-color']) : '#a7ccb2') }
      : item.type === 'line' ? { color: readColor(p['line-color'], '#477668'),
        fillOpacity: 0, width: n(p['line-width'], 1) * ptPerPixel,
        opacity: n(p['line-opacity'], 1), dash: Boolean(p['line-dasharray']), dashPattern:p['line-dasharray'] }
      : { symbol: 'dot', color: readColor(p['circle-color'], '#277865'),
        opacity: n(p['circle-opacity'], 1), size: n(p['circle-radius'], 5) * mmPerPixel,
        symbolStroke: readColor(p['circle-stroke-color'], '#000000'),
        symbolStrokeWidth: n(p['circle-stroke-width'], 0) * mmPerPixel,
        symbolStrokeOpacity: n(p['circle-stroke-opacity'], 1) };
    const features = sources.get(item.source)
      .filter((row) => accepted.test(row.geometry.type) && matches(item.filter, row))
      .map((row) => feature(row.geometry, row.properties ?? {}));
    result.children.push(layer(String(item.id), { base: true, style: appearance, features }));
  }
  if (!result.children.some((child) => child.features.length)) {
    throw new Error('El estilo debe contener al menos una geometría visible de una fuente GeoJSON.');
  }
  return { layer: result, background, attribution: [...attribution].join(' · ') };
}

export function applyPalette(project, name) {
  const p = PALETTES[name];
  project.sheet.palette = name;
  project.sheet.baseMode = 'native';
  if (name === 'paisajistico') return;
  walk(project.layers, (l) => {
    if (l.key === 'agua_superficies') Object.assign(l.style, { color: p.water, fill: p.surface });
    else if (l.key === 'hidrografia') l.style.color = p.water;
    else if (l.key === 'limites') l.style.color = p.boundary;
    else if (l.key === 'relieve') Object.assign(l.style, {
      color: p.green, opacity: name === 'topo' ? .64 : name === 'minimo' ? .04 : .17,
    });
    else if (l.key === 'textura_monte') Object.assign(l.style, {
      color: p.canopy ?? p.green, opacity: name === 'yilan' ? .87 : ['claro','minimo','topo'].includes(name) ? 0 : .43,
    });
    else if (l.key === 'bandas_relieve') {
      for (const f of l.features) {
        const strength = name === 'topo' ? .84 : name === 'minimo' ? .16 : name === 'claro' ? .26 : .68;
        const mix = Math.max(.07, Math.min(strength, (f.properties.elev_m-440)/810));
        f.style.fill = '#' + [1,3,5].map((i) =>
          Math.round(parseInt(p.land.slice(i,i+2),16) * (1-mix) + parseInt(p.green.slice(i,i+2),16) * mix)
            .toString(16).padStart(2,'0')).join('');
      }
    } else if (l.key?.startsWith('vialidad_')) l.style.color = p.road;
  });
}
