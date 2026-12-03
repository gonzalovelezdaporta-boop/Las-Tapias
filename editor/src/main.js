import './style.css';
import previousTourism from '../../datos/Las_Tapias_Turismo_Datos.geojson?raw';
import catalogUrl from '../../TURISMO LAS TAPIAS.kmz?url';
import {
  CATALOG_VERSION, PAGE, PALETTES, SYMBOLS, box, checkProject, extent, findFeature, findLayer, geometryCoordinates,
  layer, makeProject, prepareProject, savedProject, toMap, toWgs, walk,
} from './model.js';
import { importMapFile, imageAsset } from './import.js';
import { applyPalette, loadBasemap } from './basemap.js';
import { drawMap, invalidateGeometry, legendLayers, projection, referenceLayout, renderSheet, svg } from './drawing.js';

import glyph0 from 'lucide/icons/map.svg?raw';
import glyph1 from 'lucide/icons/folder-open.svg?raw';
import glyph2 from 'lucide/icons/save.svg?raw';
import glyph3 from 'lucide/icons/undo-2.svg?raw';
import glyph4 from 'lucide/icons/redo-2.svg?raw';
import glyph5 from 'lucide/icons/file-down.svg?raw';
import glyph6 from 'lucide/icons/layers.svg?raw';
import glyph7 from 'lucide/icons/panel-top.svg?raw';
import glyph8 from 'lucide/icons/plus.svg?raw';
import glyph9 from 'lucide/icons/minus.svg?raw';
import glyph10 from 'lucide/icons/maximize.svg?raw';
import glyph11 from 'lucide/icons/eye.svg?raw';
import glyph12 from 'lucide/icons/eye-off.svg?raw';
import glyph13 from 'lucide/icons/lock.svg?raw';
import glyph14 from 'lucide/icons/lock-open.svg?raw';
import glyph15 from 'lucide/icons/chevron-down.svg?raw';
import glyph16 from 'lucide/icons/chevron-right.svg?raw';
import glyph17 from 'lucide/icons/mouse-pointer-2.svg?raw';
import glyph18 from 'lucide/icons/hand.svg?raw';
import glyph19 from 'lucide/icons/sliders-horizontal.svg?raw';
import glyph20 from 'lucide/icons/map-pin.svg?raw';
import glyph21 from 'lucide/icons/mountain.svg?raw';
import glyph22 from 'lucide/icons/check.svg?raw';
import glyph23 from 'lucide/icons/x.svg?raw';
import glyph24 from 'lucide/icons/folder-plus.svg?raw';
import glyph25 from 'lucide/icons/download.svg?raw';
import glyph26 from 'lucide/icons/move-up.svg?raw';
import glyph27 from 'lucide/icons/move-down.svg?raw';
import glyph28 from 'lucide/icons/circle-help.svg?raw';

const icons = {'map': glyph0, 'folder-open': glyph1, 'save': glyph2, 'undo-2': glyph3, 'redo-2': glyph4, 'file-down': glyph5, 'layers-3': glyph6, 'panel-top': glyph7, 'plus': glyph8, 'minus': glyph9, 'maximize': glyph10, 'eye': glyph11, 'eye-off': glyph12, 'lock': glyph13, 'lock-open': glyph14, 'chevron-down': glyph15, 'chevron-right': glyph16, 'mouse-pointer-2': glyph17, 'hand': glyph18, 'sliders-horizontal': glyph19, 'map-pin': glyph20, 'mountain': glyph21, 'check': glyph22, 'x': glyph23, 'folder-plus': glyph24, 'download': glyph25, 'move-up': glyph26, 'move-down': glyph27, 'circle-help': glyph28};
const icon = (name) => icons[name] ?? '';
const app = document.querySelector('#app');
const escape = (value) => String(value ?? '').replace(/[&<>"']/g,
  (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const button = (id, name, glyph, cls = '', iconOnly = false) =>
  '<button type="button" id="' + id + '" class="btn ' + cls + '" title="' + escape(name) + '" aria-label="' +
  escape(name) + '">' + icon(glyph) + (iconOnly ? '' : '<span>' + escape(name) + '</span>') + '</button>';
const $ = (id) => document.getElementById(id);
const filePicker = (id, accept, multiple = false) =>
  '<input type="file" id="' + id + '" accept="' + accept + '"' + (multiple ? ' multiple' : '') + ' hidden>';
app.innerHTML = `
  <header class="header">
    <div class="identity"><div class="brand-icon">${icon('mountain')}</div>
      <div><strong>Las Tapias</strong><span>EDITOR CARTOGRÁFICO</span></div>
    </div>
    <div class="head-actions">
      ${button('import', 'Importar', 'folder-open')}
      ${button('save', 'Guardar', 'save')}
      ${button('download-project', 'Archivo de proyecto', 'download', 'square', true)}
      <span class="divider"></span>
      ${button('undo', 'Deshacer', 'undo-2', 'square', true)}
      ${button('redo', 'Rehacer', 'redo-2', 'square', true)}
    </div>
    <div class="head-end"><span id="save-state">Proyecto local</span>${button('pdf', 'Exportar PDF', 'file-down', 'primary')}</div>
  </header>
  <div class="workbench">
    <aside class="left">
      <div class="pane-head"><div>${icon('layers-3')}<h2>Capas</h2></div>
        ${button('group', 'Agrupar capa', 'folder-plus', 'square quiet', true)}</div>
      <div id="layer-tree" class="layer-tree"></div>
      <div id="layer-extra" class="layer-extra"></div>
    </aside>
    <main class="workspace" aria-label="Área de edición">
      <div class="canvas-head"><div class="tabs" aria-label="Vista de edición">
        ${button('mode-map','Mapa','map','tab')}
        ${button('mode-sheet','Lámina A3','panel-top','tab')}
      </div><div id="context-actions"></div></div>
      <div id="sheet-warning" class="sheet-warning" role="alert" hidden></div>
      <div id="stage" class="stage"></div>
      <div class="canvas-foot"><span id="status" role="status" aria-live="polite"></span>
        <span id="coords"></span></div>
    </main>
    <aside class="right">
      <div class="pane-head"><div>${icon('sliders-horizontal')}<h2>Propiedades</h2></div></div>
      <div id="properties" class="properties"></div>
    </aside>
  </div>
  <footer class="footer"><span><b>Las Tapias</b> · Traslasierra, Córdoba</span>
    <span>UTM 20S · EPSG:32720 <span class="sep">/</span> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · ODbL</span></footer>
  ${filePicker('files','.kmz,.kml,.geojson,.json,.tapias',true)}
  ${filePicker('asset','.svg,.png,.jpg,.jpeg,.webp')}
  <dialog id="dialog"></dialog>
`;

const state = {
  project: null, mode: 'map', tool: 'select', selected: {}, expanded: new Set(),
  undo: [], redo: [], drag: null, changed: false, busy: false, assetAction: null, stageView: null,
};
const copy = structuredClone;
const project = () => state.project;
const status = (message) => { $('status').textContent = message; };
const changeSaveStatus = () => { $('save-state').textContent = state.changed ? 'Cambios sin guardar' : 'Proyecto local'; };
const setActive = (buttonId, enabled) => $(buttonId)?.setAttribute('aria-pressed', String(enabled));
function markChanged() {
  state.changed = true;
  changeSaveStatus();
}
function keepHistory(before) {
  state.undo.push(before);
  if (state.undo.length > 18) state.undo.shift();
  state.redo.length = 0;
  markChanged();
}
function edit(fn, message) {
  const before = copy(project());
  fn();
  keepHistory(before);
  render();
  if (message) status(message);
}
function undo(direction) {
  const from = direction === 'undo' ? state.undo : state.redo;
  const to = direction === 'undo' ? state.redo : state.undo;
  if (!from.length || state.busy) return;
  to.push(copy(project()));
  state.project = from.pop();
  markChanged();
  render();
  status(direction === 'undo' ? 'Cambio deshecho' : 'Cambio rehecho');
}
function setMode(mode) {
  state.mode = mode;
  state.frameEditing = null;
  render();
}
function reportDialog(title, html) {
  const dialog = $('dialog');
  dialog.innerHTML = '<form method="dialog"><div class="dialog-head"><h2>' + escape(title) +
    '</h2><button aria-label="Cerrar" class="btn square quiet">' + icon('x') + '</button></div></form>' + html;
  if (!dialog.open) dialog.showModal();
}
const fmtNumber = (value, maximumFractionDigits = 2) =>
  new Intl.NumberFormat('es-AR', { maximumFractionDigits }).format(value);
function download(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function showImportReport(results) {
  reportDialog('Informe de importación', '<div class="report">' + results.map((r) =>
      '<section><h3>' + escape(r.file) + '</h3>' +
      (r.error ? '<p>' + escape(r.error) + '</p>' : r.project ? '<p>Proyecto reabierto con sus capas, estilos y lámina.</p>' :
        '<p><strong>' + r.features + ' elementos</strong> en ' + r.groups +
        ' capas y grupos. Se conservaron las geometrías, los nombres, las descripciones y los estilos compatibles.</p>' +
        (r.types ? '<p>' + (r.types.Point ?? 0) + ' puntos · ' +
          ((r.types.LineString ?? 0) + (r.types.MultiLineString ?? 0)) + ' líneas · ' +
          ((r.types.Polygon ?? 0) + (r.types.MultiPolygon ?? 0)) + ' polígonos simples o múltiples.</p>' : '') +
        '<p>' + r.icons + ' íconos incorporados · ' + r.unresolvedIcons + ' referencias de íconos con reemplazo editable · ' +
        r.unresolvedStyles + ' referencias de estilo sin resolver.</p><p>' + r.skipped + ' geometrías omitidas · ' +
        r.unsupported + ' objetos KML especiales fuera del alcance del editor.</p>') + '</section>').join('') + '</div>');
}
function selectLayer(l) {
  state.selected = { layer: l.id };
  render();
}
function selectFeature(f) {
  const found = findFeature(project().layers, f);
  if (!found) return;
  state.selected = { layer: found.layer.id, feature: f, vertex: 0 };
  render();
}
function selectBox(key) {
  state.selected = { box: key };
  state.frameEditing = null;
  render();
}
function isSelectedLayer(l) {
  return l.id === state.selected.layer;
}
function currentBox() {
  return project().sheet.boxes.find((b) => b.id === state.selected.box);
}
function currentFeature() {
  return findFeature(project().layers, state.selected.feature);
}
const currentLayer = () => findLayer(project().layers, state.selected.layer);

function renderLayers() {
  const list = $('layer-tree');
  list.replaceChildren();
  const featureCount = (l) => l.features.length || l.children.length;
  function makeTree(layers, depth = 0, inheritedLock = false, inheritedHide = false) {
    for (const l of [...layers].reverse()) {
      const row = document.createElement('div');
      row.className = 'layer-row' + (isSelectedLayer(l) ? ' selected' : '') +
        (inheritedHide || !l.visible ? ' muted' : '');
      row.style.setProperty('--depth', depth);
      row.dataset.layerId = l.id;
      const open = state.expanded.has(l.id);
      const lock = inheritedLock || l.locked;
      row.innerHTML = '<button class="tiny expander" aria-label="' + (open ? 'Contraer' : 'Expandir') +
        '" title="' + (open ? 'Contraer' : 'Expandir') + '">' + (l.children.length ? icon(open ? 'chevron-down' : 'chevron-right') : '') +
        '</button><button class="layer-name" title="' + escape(l.name) + '"><span class="layer-dot" style="background:' +
        (/^#[0-9a-f]{6}$/i.test(l.style.color) ? l.style.color : '#6e8e7e') + '"></span><span>' + escape(l.name) +
        '</span><small>' + featureCount(l) + '</small></button><button class="tiny visibility" aria-label="' +
        (l.visible ? 'Ocultar ' : 'Mostrar ') + escape(l.name) + '" title="Visibilidad">' + icon(l.visible ? 'eye' : 'eye-off') +
        '</button><button class="tiny locking ' + (lock ? 'locked' : '') + '" title="Bloqueo" aria-label="' +
        (l.locked ? 'Desbloquear ' : 'Bloquear ') + escape(l.name) + '">' + icon(lock ? 'lock' : 'lock-open') + '</button>';
      row.querySelector('.expander').disabled = !l.children.length;
      row.querySelector('.expander').onclick = () => {
        if (open) state.expanded.delete(l.id); else state.expanded.add(l.id);
        renderLayers();
      };
      const name = row.querySelector('.layer-name');
      name.onclick = () => selectLayer(l);
      name.draggable = true;
      name.ondragstart = (event) => {
        state.dragLayer = l.id;
        event.dataTransfer.setData('text/plain',l.id);
        event.dataTransfer.effectAllowed = 'move';
      };
      const canDrop = () => state.dragLayer !== l.id &&
        findLayer(project().layers,state.dragLayer)?.siblings === layers;
      const side = (event) => event.clientY < row.getBoundingClientRect().top + row.offsetHeight/2 ? 'above' : 'below';
      row.ondragover = (event) => {
        if (!canDrop()) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        row.dataset.drop = side(event);
      };
      row.ondragleave = () => delete row.dataset.drop;
      row.ondrop = (event) => {
        if (!canDrop()) return;
        event.preventDefault();
        const source = findLayer(project().layers, state.dragLayer);
        const above = side(event) === 'above';
        state.dragLayer = null;
        edit(() => {
          layers.splice(source.index,1);
          layers.splice(layers.indexOf(l)+(above ? 1 : 0),0,source.layer);
        }, 'Orden de capas actualizado');
      };
      name.ondragend = () => {
        state.dragLayer = null;
        list.querySelectorAll('[data-drop]').forEach((target) => delete target.dataset.drop);
      };
      row.querySelector('.visibility').onclick = () => edit(() => { l.visible = !l.visible; });
      row.querySelector('.locking').onclick = () => edit(() => { l.locked = !l.locked; });
      list.append(row);
      if (open) makeTree(l.children, depth + 1, lock, inheritedHide || !l.visible);
    }
  }
  makeTree(project().layers);
  const extra = $('layer-extra');
  extra.innerHTML = '<span>Superior = al frente</span><div>' +
    button('layer-up', 'Subir capa', 'move-up', 'square quiet', true) +
    button('layer-down', 'Bajar capa', 'move-down', 'square quiet', true) + '</div>';
  const current = currentLayer();
  $('layer-up').disabled = !current || current.index >= current.siblings.length - 1;
  $('layer-down').disabled = !current || current.index <= 0;
  const move = (by) => edit(() => {
    const { siblings, index } = currentLayer();
    [siblings[index], siblings[index + by]] = [siblings[index + by], siblings[index]];
  });
  $('layer-up').onclick = () => move(1);
  $('layer-down').onclick = () => move(-1);
  const catalogAction = document.createElement('button');
  catalogAction.id = 'catalog-action';
  catalogAction.className = 'btn full catalog-action';
  if (project().catalogReport) {
    catalogAction.textContent = 'Ver informe del KMZ';
    catalogAction.onclick = () => showImportReport([project().catalogReport]);
  } else {
    catalogAction.textContent = 'Abrir edición actualizada';
    catalogAction.onclick = () => openNewCatalog();
  }
  extra.after(catalogAction);
  for (const old of [...extra.parentNode.querySelectorAll('.catalog-action')]) {
    if (old !== catalogAction) old.remove();
  }
}

function field(key, text, type, value, options = {}) {
  const attrs = Object.entries(options).map(([k, v]) => k + '="' + escape(v) + '"').join(' ');
  if (type === 'checkbox') return '<label class="field check"><span>' + escape(text) +
    '</span><input data-field="' + key + '" type="checkbox"' + (value ? ' checked' : '') + '></label>';
  if (type === 'textarea') return '<label class="field"><span>' + escape(text) +
    '</span><textarea data-field="' + key + '">' + escape(value) + '</textarea></label>';
  if (type === 'select') return '<label class="field"><span>' + escape(text) + '</span><select data-field="' +
    key + '">' + Object.entries(options).map(([val, title]) => '<option value="' + escape(val) + '"' +
    (val === value ? ' selected' : '') + '>' + escape(title) + '</option>').join('') + '</select></label>';
  return '<label class="field ' + (type === 'color' ? 'swatch' : '') + '"><span>' + escape(text) +
    '</span><input data-field="' + key + '" type="' + type + '" value="' + escape(value) + '" ' + attrs + '></label>';
}
const qty = (key, text, value, min, max, step = .1) => field(key, text, 'number', value, { min, max, step });
const pair = (...fields) => '<div class="field-pair">' + fields.join('') + '</div>';
const section = (title, body) => '<section class="prop-section"><h3>' + escape(title) + '</h3>' + body + '</section>';
function bindFields(panel, fn) {
  panel.querySelectorAll('[data-field]').forEach((input) => {
    input.onchange = () => {
      if (!input.reportValidity()) return;
      const value = input.type === 'checkbox' ? input.checked :
        input.type === 'number' ? input.valueAsNumber : input.value;
      if (typeof value === 'number' && !Number.isFinite(value)) return;
      fn(input.dataset.field, value);
    };
  });
}
function styleControls(style) {
  return section('Apariencia',
    pair(field('style.color','Color','color',style.color || '#277865'),
      field('style.fill','Relleno','color',style.fill || '#a7ccb2')) +
    pair(qty('style.width','Grosor (pt)',style.width ?? 1.25,0,24),
      qty('style.opacity','Opacidad',style.opacity ?? 1,0,1,.05)) +
    qty('style.fillOpacity','Opacidad del relleno',style.fillOpacity ?? 0.65,0,1,.05) +
    sizeInput('feature-size','Radio de símbolo (mm)',style.size ?? 2.15,.35,25,.05) +
    field('style.symbol','Símbolo','select',style.symbol || 'pin',SYMBOLS) +
    field('style.dash','Línea discontinua','checkbox',style.dash) +
    field('style.tintIcon','Teñir SVG personalizado','checkbox',style.tintIcon) +
    '<button id="custom-icon" class="btn full">' + icon('plus') + 'Importar símbolo SVG</button>') +
    section('Etiquetas',
      field('style.labels','Mostrar nombre','checkbox',style.labels) +
      pair(qty('style.labelSize','Tamaño (mm)',style.labelSize ?? 2.7,.8,25),
        qty('style.priority','Prioridad',style.priority ?? 0,-100,100,1)) +
      pair(qty('style.labelX','Desplazamiento X',style.labelX ?? 2.1,-500,500),
        qty('style.labelY','Desplazamiento Y',style.labelY ?? -1.6,-500,500)) +
      pair(field('style.labelColor','Color de texto','color',style.labelColor || '#24453a'),
        field('style.bold','Negrita','checkbox',style.bold)));
}
const paletteButton = () => '<button class="btn full" id="pick-basemap">Elegir mapa base</button>';
function sizeInput(key,label,value,min,max,step) {
  return '<div class="size-input"><label for="' + key + '">' + label +
    '</label><div><input type="range" aria-label="' + label + ' deslizante" id="' + key + '-range" min="' +
    min + '" max="' + max + '" step="' + step + '" value="' + value + '">' +
    '<input type="number" id="' + key + '" min="' + min + '" max="' + max + '" step="any" value="' +
    value + '"></div></div>';
}
function bindSize(key,apply) {
  const input = $(key);
  const range = $(key + '-range');
  if (!input || !range) return;
  let before;
  const live = (source,other) => {
    const n = source.valueAsNumber;
    if (!Number.isFinite(n) || n < +source.min || n > +source.max) return;
    before ??= copy(project());
    other.value = n;
    apply(n);
    nextDraw();
  };
  const finish = () => {
    if (!before) return;
    keepHistory(before);
    before = null;
    $('undo').disabled = false;
    $('redo').disabled = true;
  };
  input.oninput = () => live(input,range);
  range.oninput = () => live(range,input);
  input.onchange = range.onchange = finish;
}
function globalSymbols() {
  const sheet = project().sheet;
  return section('Símbolos y números',
    sizeInput('all-symbols','Escala global de los íconos',sheet.symbolScale ?? 1,.2,3,.05) +
    pair(qty('numberSize','Número (mm)',sheet.numberSize ?? 2.55,1,12,.05),
      qty('numberGap','Separación (mm)',sheet.numberGap ?? .85,0,10,.05)));
}
function bindGlobal() {
  bindSize('all-symbols',(n) => { project().sheet.symbolScale = n; });
  if ($('pick-basemap')) $('pick-basemap').onclick = basemapDialog;
}
function basemapDialog() {
  const keys = ['paisajistico','yilan','claro','minimo','topo','fresca','papel'];
  reportDialog('Mapas base', '<div class="map-picker"><div class="map-presets">' +
    keys.map((key) => '<button class="map-preset" data-preset="' + key + '" aria-pressed="' +
      String(project().sheet.baseMode !== 'external' && project().sheet.palette === key) +
      '"><div class="preset-preview"></div><strong>' + PALETTES[key].name +
      '</strong><small>' + (key === 'paisajistico' ? 'OSM · HGT · manzanas 2010' : 'OpenStreetMap · relieve local') + '</small></button>').join('') +
    '</div><form id="custom-base"><h3>Estilo propio</h3><p class="hint">Styling Wizard sobre la base local o MapLibre v8 con fondo y capas GeoJSON.</p>' +
    '<label class="field"><span>URL HTTPS del estilo</span><input type="url" id="style-url" placeholder="https://…"></label>' +
    '<label class="field"><span>Archivo de estilo JSON</span><input type="file" id="style-file" accept=".json,application/json"></label>' +
    '<p id="style-error" role="alert"></p><button class="btn primary">Validar y aplicar</button>' +
    (project().layers.some((l) => l.external) ? ' <button id="restore-base" class="btn" type="button">Usar estilo importado</button>' : '') +
    '</form></div>');
  const sample = copy(project());
  sample.layers = sample.layers.filter((l) => l.base && !l.external);
  const bounds = [298400,6459450,305400,6464500];
  for (const item of $('dialog').querySelectorAll('[data-preset]')) {
    const key = item.dataset.preset;
    applyPalette(sample,key);
    const preview = drawMap(sample,bounds,52,29).group;
    item.querySelector('.preset-preview').append(svg('svg',{ viewBox:'0 0 52 29','aria-hidden':'true' },[preview]));
    item.onclick = () => {
      edit(() => applyPalette(project(),key));
      $('dialog').close();
    };
  }
  if ($('restore-base')) $('restore-base').onclick = () => {
    edit(() => { project().sheet.baseMode = 'external'; });
    $('dialog').close();
  };
  $('custom-base').onsubmit = async (event) => {
    event.preventDefault();
    const file = $('style-file').files[0];
    const url = $('style-url').value.trim();
    const error = $('style-error');
    if (!file && !url) { error.textContent = 'Elegí un JSON o ingresá una URL HTTPS.'; return; }
    const submit = event.submitter;
    submit.disabled = true;
    error.textContent = '';
    try {
      const result = await loadBasemap(file || url,!file,project());
      edit(() => {
        project().layers = [result.layer,...project().layers.filter((l) => !l.external)];
        Object.assign(project().sheet,{ baseMode:'external',externalBackground:result.background,
          externalAttribution:result.attribution });
        state.expanded.add(result.layer.id);
      },result.warning || 'Estilo de mapa base aplicado');
      $('dialog').close();
    } catch (e) {
      error.textContent = e.message;
    } finally {
      submit.disabled = false;
    }
  };
}
function editableVertex(g, index, newValue) {
  const coords = geometryCoordinates(g);
  const target = coords[index];
  if (!target) return;
  const original = target.slice(0, 2);
  const adjustRing = (ring) => {
    if (ring.length > 3 && (ring[0] === target || ring.at(-1) === target) &&
        ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) {
      ring[0].splice(0, 2, ...newValue);
      ring.at(-1).splice(0, 2, ...newValue);
    }
  };
  if (g.type === 'Polygon') g.coordinates.forEach(adjustRing);
  if (g.type === 'MultiPolygon') g.coordinates.flat().forEach(adjustRing);
  if (g.type === 'GeometryCollection') {
    const sub = g.geometries.find((child) => geometryCoordinates(child).includes(target));
    if (sub) editableVertex(sub, geometryCoordinates(sub).indexOf(target), newValue);
  } else if (original[0] !== newValue[0] || original[1] !== newValue[1]) target.splice(0, 2, ...newValue);
  invalidateGeometry(g);
}

function renderMapProps(panel) {
  const f = currentFeature();
  const current = currentLayer();
  if (!current) {
    panel.innerHTML = '<div class="inspector-intro"><div class="inspector-icon">' + icon('map') +
      '</div><h3>Mapa de Las Tapias</h3><p>Seleccioná una capa o un elemento para editar su representación.</p></div>' +
      section('Mapa base', paletteButton()) + globalSymbols();
    bindFields(panel, (key,value) => edit(() => { project().sheet[key] = value; }));
    bindGlobal();
    return;
  }
  const l = current.layer;
  const target = f?.feature ?? l;
  let lock = false;
  let effective = {};
  walk(project().layers, (item, effectiveState) => {
    if (item.id === l.id) {
      lock = effectiveState.locked;
      effective = effectiveState.style;
    }
  });
  const heading = f ? f.feature.geometry.type : l.children.length ? 'Grupo de capas' : 'Capa';
  const g = f?.feature.geometry;
  const coords = g ? geometryCoordinates(g) : [];
  const index = Math.min(state.selected.vertex ?? 0, coords.length - 1);
  const xy = coords[index];
  panel.innerHTML = '<div class="inspect-title"><span>' + escape(heading) + '</span><strong>' +
    escape(target.name || 'Sin nombre') + '</strong></div>' +
    section('Identificación', field('name', 'Nombre', 'text', target.name) +
      (f ? field('description','Descripción','textarea',target.description) :
        field('visible','Visible','checkbox',l.visible) + field('locked','Bloqueada','checkbox',l.locked) +
        (l.features.length ? field('select-feature','Elemento de la capa','select','', {
          '': 'Elegí un elemento', ...Object.fromEntries(l.features.map((item, i) => [item.id, item.name || 'Elemento ' + (i + 1)])),
        }) : ''))) +
    styleControls({ ...effective, ...target.style }) +
    (f?.feature.style?.iconRef ? section('Símbolo original',
      '<p class="hint source-ref">' + escape(f.feature.style.iconRef) + '</p>') : '') +
    (f && xy ? section('Geometría',
      (coords.length > 1 ? qty('vertex', 'Vértice', index + 1, 1, coords.length, 1) : '') +
      pair(field('lon','Longitud','number',xy[0],{min:-180,max:180,step:'any'}),
        field('lat','Latitud','number',xy[1],{min:-89.9,max:89.9,step:'any'})) +
      '<p class="hint">' + (lock ? 'La capa está bloqueada. Desbloqueala para editar la geometría.' :
        'Arrastrá los vértices en el mapa para moverlos.') + '</p>') : '') +
    (!f ? section('Mapa base', paletteButton()) + globalSymbols() : '');
  if (lock) for (const key of ['lon','lat']) {
    const input = panel.querySelector('[data-field="' + key + '"]');
    if (input) input.disabled = true;
  }
  bindFields(panel, (key, value) => {
    if (key === 'select-feature') {
      if (value) selectFeature(value);
    } else if (key === 'vertex') {
      state.selected.vertex = value - 1;
      renderProps();
    } else edit(() => {
      if (['numberSize','numberGap'].includes(key)) project().sheet[key] = value;
      else if (key.startsWith('style.')) {
        const prop = key.slice(6);
        target.style[prop] = value;
        if (!f) walk([l], (child) => {
          if (child !== l) delete child.style[prop];
          for (const item of child.features) delete item.style?.[prop];
        });
      }
      else if (key === 'lon' || key === 'lat') editableVertex(g, index, key === 'lon' ? [value, xy[1]] : [xy[0], value]);
      else target[key] = value;
    });
  });
  bindGlobal();
  bindSize('feature-size',(value) => {
    target.style.size = value;
    if (!f) walk([l], (child) => {
      if (child !== l) delete child.style.size;
      for (const item of child.features) delete item.style?.size;
    });
  });
  $('custom-icon').onclick = () => chooseAsset(async (file) => {
    const asset = await imageAsset(file, true);
    edit(() => {
      Object.assign(target.style, { symbol: 'original', icon: asset, tintIcon: true });
      if (!f) walk([l], (child) => {
        const clear = (styles) => {
          if (styles) for (const key of ['symbol', 'icon', 'tintIcon']) delete styles[key];
        };
        if (child !== l) clear(child.style);
        for (const item of child.features) clear(item.style);
      });
    });
  }, '.svg');
}

const COMPONENTS = { map: 'Mapa', legend: 'Leyenda', title: 'Título', text: 'Texto o subtítulo',
  scale: 'Escala gráfica', north: 'Norte', image: 'Imagen o SVG', rect: 'Recuadro' };
function addComponent(type) {
  if (!type) return;
  const defaults = {
    map: { w: 145, h: 110, bounds: [...project().view] }, legend: { w: 95, h: 100, title: 'Referencias' },
    title: { w: 130, h: 20, text: 'Título', bold: true, fontSize: 12 },
    text: { w: 110, h: 20, text: 'Texto' }, rect: { w: 70, h: 35 },
    north: { w: 13, h: 20 }, scale: { w: 64, h: 10 }, image: { w: 65, h: 48 },
  };
  const add = (asset) => edit(() => {
    const { w, h, ...opts } = defaults[type];
    const item = box(type, 26, 56, w, h, { ...opts, ...(asset ? { asset } : {}) });
    project().sheet.boxes.push(item);
    state.selected = { box: item.id };
  }, 'Elemento agregado a la lámina');
  if (type === 'image') chooseAsset(async (file) => add(await imageAsset(file)));
  else add();
}
function renderSheetProps(panel) {
  const b = currentBox();
  const sheet = project().sheet;
  if (!b) {
    panel.innerHTML = '<div class="inspect-title"><span>Una página</span><strong>A3 vertical</strong></div>' +
      section('Página', '<p class="hint">297 × 420 mm</p>' +
      qty('margin','Margen (mm)',sheet.margin,0,100,1) +
      field('guides','Guías de margen','checkbox',sheet.guides) +
      field('folds','Guías de plegado','checkbox',sheet.folds)) + section('Mapa base',paletteButton()) + globalSymbols();
    bindFields(panel, (key, value) => edit(() => { sheet[key] = value; }));
    bindGlobal();
    return;
  }
  let content = '';
  if (b.type === 'legend') {
    const entries = legendLayers(project(), { ...b, legendHidden: [] });
    const layout = referenceLayout(project(),b);
    content = section('Referencias', field('title','Título','text',b.title || 'Referencias') +
      '<p class="hint">' + layout.count + ' referencias en el encuadre.</p>' +
      pair(qty('fontSize','Texto (mm)',b.fontSize,1.8,14,.05),qty('lineHeight','Interlineado',b.lineHeight ?? 1.22,1,3,.01)) +
      qty('entryGap','Separación (mm)',b.entryGap ?? .65,0,12,.05) +
      '<div class="legend-editor">' + entries.map((l) => '<div>' +
        '<input aria-label="Nombre en leyenda" type="text" data-legend-name="' + l.id + '" value="' +
        escape(b.legendNames?.[l.id] ?? l.name) + '">' + '<button class="tiny" aria-label="Mostrar u ocultar referencia" data-legend-toggle="' +
        l.id + '">' + icon(b.legendHidden?.includes(l.id) ? 'eye-off' : 'eye') + '</button>' +
        '</div>').join('') + '</div>');
  } else if (b.type === 'map') {
    const [lon,lat] = toWgs(frameCenter(b));
    content = section('Encuadre en la lámina',
      field('frameLocked','Bloquear encuadre','checkbox',b.frameLocked) +
      '<button class="btn full" id="frame-pan" aria-pressed="' + (state.frameEditing === b.id) + '">' +
      icon('hand') + (state.frameEditing === b.id ? 'Terminar ajuste' : 'Desplazar mapa dentro del marco') + '</button>' +
      '<div class="field-pair"><button class="btn full" id="frame-in">Acercar</button>' +
      '<button class="btn full" id="frame-out">Alejar</button></div>' +
      '<button class="btn full" id="frame-fit">Ajustar a las referencias</button>' +
      '<button class="btn full" id="use-view">Usar encuadre de la vista Mapa</button>' +
      pair(qty('centerLon','Centro · longitud',+lon.toFixed(6),-180,180,.000001),
        qty('centerLat','Centro · latitud',+lat.toFixed(6),-89.9,89.9,.000001)) +
      '<p class="hint">El marco guarda su propio encuadre. La exportación usa esa vista.</p>');
  } else if (['title','text'].includes(b.type)) {
    content = section('Contenido', field('text','Texto','textarea',b.text) +
      qty('fontSize','Tamaño (mm)',b.fontSize,1,36) + field('bold','Negrita','checkbox',b.bold));
  } else if (b.type === 'image') {
    content = section('Contenido', '<button class="btn full" id="replace-image">Reemplazar imagen</button>');
  }
  panel.innerHTML = '<div class="inspect-title"><span>Lámina A3</span><strong>' + escape(COMPONENTS[b.type]) +
    '</strong></div>' + section('Posición y tamaño',
    pair(qty('x','X (mm)',+b.x.toFixed(2),0,PAGE.w),qty('y','Y (mm)',+b.y.toFixed(2),0,PAGE.h)) +
    pair(qty('w','Ancho (mm)',+b.w.toFixed(2),4,PAGE.w),qty('h','Alto (mm)',+b.h.toFixed(2),4,PAGE.h))) +
    section('Apariencia', pair(field('color','Color','color',b.color),
      field('fill','Fondo','color',b.fill)) + qty('opacity','Opacidad',b.opacity,0,1,.05)) +
    content + '<div class="prop-section"><button class="btn full" id="box-back">Enviar atrás</button>' +
    '<button class="btn full danger" id="remove-box">Quitar elemento</button></div>';
  bindFields(panel, (key,value) => edit(() => {
    if (key === 'centerLon' || key === 'centerLat') {
      const [lon,lat] = toWgs(frameCenter(b));
      const [x,y] = toMap(key === 'centerLon' ? [value,lat] : [lon,value]);
      const [cx,cy] = frameCenter(b);
      b.bounds = shifted(b.bounds || project().view,x-cx,y-cy);
    } else if (['x','y','w','h'].includes(key)) {
      const available = { x:PAGE.w-b.w,y:PAGE.h-b.h,w:PAGE.w-b.x,h:PAGE.h-b.y };
      b[key] = Math.min(value,available[key]);
    } else {
      b[key] = value;
      if (key === 'frameLocked' && value) state.frameEditing = null;
    }
  }));
  if (b.type === 'map') {
    const setters = {
      'frame-in': () => frameZoom(b,.8), 'frame-out': () => frameZoom(b,1.25),
      'frame-fit': () => {
        const bounds = tourismExtent();
        if (bounds) edit(() => { b.bounds = padding(bounds); },'Encuadre ajustado a las referencias');
      },
      'use-view': () => edit(() => { b.bounds = [...project().view]; },'Encuadre aplicado'),
      'frame-pan': () => { state.frameEditing = state.frameEditing === b.id ? null : b.id; render(); },
    };
    for (const [name,fn] of Object.entries(setters)) {
      $(name).disabled = Boolean(b.frameLocked);
      $(name).onclick = fn;
    }
    for (const fieldName of ['centerLon','centerLat']) {
      panel.querySelector('[data-field="' + fieldName + '"]').disabled = Boolean(b.frameLocked);
    }
  }
  if ($('replace-image')) $('replace-image').onclick = () => chooseAsset(async (file) => {
    const asset = await imageAsset(file);
    edit(() => { b.asset = asset; });
  });
  $('remove-box').onclick = () => edit(() => {
    sheet.boxes = sheet.boxes.filter((item) => item.id !== b.id);
    state.selected = {};
  });
  $('box-back').onclick = () => edit(() => {
    sheet.boxes = [b, ...sheet.boxes.filter((item) => item.id !== b.id)];
  });
  for (const el of panel.querySelectorAll('[data-legend-name]')) el.onchange = () =>
    edit(() => { b.legendNames = { ...b.legendNames, [el.dataset.legendName]: el.value }; });
  for (const el of panel.querySelectorAll('[data-legend-toggle]')) el.onclick = () => edit(() => {
    b.legendHidden = b.legendHidden?.includes(el.dataset.legendToggle)
      ? b.legendHidden.filter((key) => key !== el.dataset.legendToggle)
      : [...(b.legendHidden ?? []), el.dataset.legendToggle];
  });

}
function renderProps() {
  if (state.mode === 'map') renderMapProps($('properties'));
  else renderSheetProps($('properties'));
}

function renderStage() {
  const stage = $('stage');
  stage.classList.toggle('sheet-stage', state.mode === 'sheet');
  stage.replaceChildren();
  if (state.mode === 'sheet') {
    const sheet = renderSheet(project(),state.selected.box,true);
    const fit = Math.max(.1,Math.min((stage.clientWidth-36)/PAGE.w,(stage.clientHeight-36)/PAGE.h));
    sheet.style.width = PAGE.w*fit + 'px';
    sheet.style.height = PAGE.h*fit + 'px';
    stage.append(sheet);
    const warning = $('sheet-warning');
    const referenceOverflow = sheet.querySelector('[data-reference-overflow]');
    const unplaced = sheet.querySelector('[data-unplaced-numbers]');
    warning.hidden = !referenceOverflow && !unplaced;
    warning.textContent = referenceOverflow
      ? 'Las referencias exceden el marco. Ajustá su ancho, alto, texto o espaciado para exportar.'
      : unplaced ? 'El marco no tiene espacio para todos los números. Reducí su tamaño o ampliá el marco.' : '';
    stage.classList.toggle('frame-editing', Boolean(state.frameEditing));
    return;
  }
  $('sheet-warning').hidden = true;
  stage.classList.remove('frame-editing');
  const w = Math.max(stage.clientWidth, 1) / 4;
  const h = Math.max(stage.clientHeight, 1) / 4;
  const { group, tx } = drawMap(project(), project().view, w, h, state.selected, true);
  const root = svg('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img',
    'aria-label': 'Mapa editable de Las Tapias', class: state.tool === 'pan' ? 'pan-mode' : '' }, [group]);
  state.stageView = { w, h, tx };
  stage.append(root);
  const controls = document.createElement('div');
  controls.className = 'map-tools';
  controls.innerHTML = button('select-tool','Seleccionar','mouse-pointer-2','square',true) +
    button('pan-tool','Desplazar','hand','square',true) +
    '<span></span>' + button('zoom-in','Acercar','plus','square',true) +
    button('zoom-out','Alejar','minus','square',true) +
    button('zoom-fit','Ajustar extensión','maximize','square',true);
  stage.append(controls);
  $('select-tool').onclick = () => { state.tool = 'select'; renderStage(); };
  $('pan-tool').onclick = () => { state.tool = 'pan'; renderStage(); };
  setActive('select-tool', state.tool === 'select');
  setActive('pan-tool', state.tool === 'pan');
  $('zoom-in').onclick = () => zoom(.72);
  $('zoom-out').onclick = () => zoom(1.39);
  $('zoom-fit').onclick = () => fit();
  const indicator = document.createElement('div');
  indicator.className = 'map-caption';
  indicator.innerHTML = '<span>' + icon('map-pin') + ' <b>Las Tapias</b></span><span>Escala de vista 1:' +
    fmtNumber(Math.round(1000 / tx.scale), 0) + '</span>';
  stage.append(indicator);
}
function render() {
  if (!project()) return;
  setActive('mode-map', state.mode === 'map');
  setActive('mode-sheet', state.mode === 'sheet');
  $('undo').disabled = !state.undo.length;
  $('redo').disabled = !state.redo.length;
  $('context-actions').innerHTML = state.mode === 'sheet'
    ? '<select id="new-component" aria-label="Agregar elemento"><option value="">＋ Agregar elemento</option>' +
      Object.entries(COMPONENTS).map(([key,value]) => '<option value="' + key + '">' + value + '</option>').join('') +
      '</select><button class="btn quiet" id="page-settings">Página</button>'
    : '<button class="btn quiet" id="base-toolbar">Mapas base</button>';
  if ($('base-toolbar')) $('base-toolbar').onclick = basemapDialog;
  if ($('new-component')) $('new-component').onchange = (event) => addComponent(event.target.value);
  if ($('page-settings')) $('page-settings').onclick = () => { state.selected = {}; state.frameEditing = null; render(); };
  renderLayers();
  renderProps();
  renderStage();
}

const shifted = ([x1,y1,x2,y2],dx,dy) => [x1+dx,y1+dy,x2+dx,y2+dy];
function frameCenter(b) {
  const [x1,y1,x2,y2] = b.bounds || project().view;
  return [(x1+x2)/2,(y1+y2)/2];
}
function frameZoom(b,factor,center = frameCenter(b)) {
  if (b.frameLocked) return;
  const [x1,y1,x2,y2] = b.bounds || project().view;
  const [x,y] = center;
  if ((x2-x1)*factor < 20 || (x2-x1)*factor > 18000000) return;
  edit(() => { b.bounds = [x+(x1-x)*factor,y+(y1-y)*factor,x+(x2-x)*factor,y+(y2-y)*factor]; });
}
function tourismExtent() {
  return extent(project().layers.filter((l) => !l.base && !l.archived));
}
function padding(bounds) {
  const pad = Math.max(bounds[2]-bounds[0],bounds[3]-bounds[1],600)*.075+60;
  return [bounds[0]-pad,bounds[1]-pad,bounds[2]+pad,bounds[3]+pad];
}

function zoom(factor, center) {
  const [x1,y1,x2,y2] = project().view;
  const [x,y] = center ?? [(x1+x2)/2,(y1+y2)/2];
  if ((x2-x1) * factor < 10 || (x2-x1) * factor > 18000000) return;
  project().view = [x + (x1-x)*factor,y+(y1-y)*factor,x+(x2-x)*factor,y+(y2-y)*factor];
  markChanged();
  renderStage();
}
function fit(layers = project().layers) {
  const bounds = extent(layers);
  if (!bounds) return;
  project().view = padding(bounds);
  markChanged();
  renderStage();
}

function svgPoint(event, root = $('stage').querySelector('svg')) {
  const matrix = root?.getScreenCTM();
  return matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
}
let drawFrame;
function nextDraw() {
  if (!drawFrame) drawFrame = requestAnimationFrame(() => { drawFrame = null; renderStage(); });
}
const stage = $('stage');
stage.addEventListener('wheel', (event) => {
  if (!project() || !event.target.closest('svg') || event.target.closest('button')) return;
  if (state.mode === 'sheet') {
    const b = currentBox();
    if (b?.id !== state.frameEditing || b.frameLocked || event.target.closest('[data-box]')?.dataset.box !== b.id) return;
    event.preventDefault();
    const point = svgPoint(event,stage.querySelector(':scope > svg'));
    if (point) {
      const tx = projection(b.bounds || project().view,b.w,b.h);
      frameZoom(b,event.deltaY<0 ? .89 : 1.12,tx.inverse([point.x-b.x,point.y-b.y]));
    }
    return;
  }
  event.preventDefault();
  const point = svgPoint(event, stage.querySelector(':scope > svg'));
  if (point) zoom(event.deltaY < 0 ? .88 : 1.14, state.stageView.tx.inverse([point.x,point.y]));
}, { passive: false });
stage.addEventListener('pointerdown', (event) => {
  if (!project() || event.target.closest('button') || ![0, 1].includes(event.button)) return;
  const root = stage.querySelector(':scope > svg');
  const point = svgPoint(event, root);
  if (!point) return;
  const before = copy(project());
  if (state.mode === 'sheet') {
    const target = event.target.closest('[data-box]');
    if (!target) {
      state.selected = {};
      state.frameEditing = null;
      render();
      return;
    }
    const id = target.dataset.box;
    state.selected = { box: id };
    const b = currentBox();
    if (b.type === 'map' && state.frameEditing === b.id && !b.frameLocked && !event.target.hasAttribute('data-resize')) {
      const bounds = [...(b.bounds || project().view)];
      state.drag = { kind:'sheet-pan',before,point,bounds,scale:projection(bounds,b.w,b.h).scale };
    } else {
      state.frameEditing = null;
      state.drag = { kind: event.target.hasAttribute('data-resize') ? 'resize' : 'box',
        id, before, point, start: { x:b.x,y:b.y,w:b.w,h:b.h } };
    }
  } else {
    const el = event.target.closest('[data-feature]');
    const f = el && findFeature(project().layers, el.dataset.feature);
    if (f && !f.state.locked && state.tool !== 'pan' && event.button === 0) {
      const id = el.dataset.feature;
      const vertex = event.target.dataset.vertex === undefined ? null : +event.target.dataset.vertex;
      state.selected = { layer: f.layer.id, feature: id, vertex: vertex ?? 0 };
      if (event.target.dataset.label) {
        const style = { ...f.state.style, ...f.feature.style };
        state.drag = { kind: 'label', id, point, before, start: [style.labelX ?? 2.1, style.labelY ?? -1.6] };
      } else if (vertex !== null || f.feature.geometry.type === 'Point') {
        state.drag = { kind: 'vertex', id, point, before, vertex: vertex ?? 0,
          origin: toMap(geometryCoordinates(f.feature.geometry)[vertex ?? 0]), tx: state.stageView.tx };
      }
    } else {
      state.drag = { kind: 'pan', before, point, view: [...project().view], scale: state.stageView.tx.scale };
    }
  }
  if (state.drag) stage.setPointerCapture(event.pointerId);
  event.preventDefault();
  render();
});
stage.addEventListener('pointermove', (event) => {
  if (!project()) return;
  const point = svgPoint(event, stage.querySelector(':scope > svg'));
  if (!point) return;
  if (state.mode === 'map') {
    const [lon, lat] = toWgs(state.stageView.tx.inverse([point.x,point.y]));
    $('coords').textContent = fmtNumber(lat, 5) + '°, ' + fmtNumber(lon, 5) + '°';
  }
  const d = state.drag;
  if (!d) return;
  const dx = point.x - d.point.x;
  const dy = point.y - d.point.y;
  if (!d.moved && Math.hypot(dx,dy) < 0.6) return;
  d.moved = true;
  if (d.kind === 'pan') {
    const [x1,y1,x2,y2] = d.view;
    project().view = [x1-dx/d.scale,y1+dy/d.scale,x2-dx/d.scale,y2+dy/d.scale];
  } else if (d.kind === 'sheet-pan') {
    currentBox().bounds = shifted(d.bounds,-dx/d.scale,dy/d.scale);
  } else if (d.kind === 'box' || d.kind === 'resize') {
    const b = currentBox();
    if (d.kind === 'box') {
      b.x = Math.max(0,Math.min(PAGE.w-b.w,d.start.x+dx));
      b.y = Math.max(0,Math.min(PAGE.h-b.h,d.start.y+dy));
    } else {
      b.w = Math.max(4,Math.min(PAGE.w-b.x,d.start.w+dx));
      b.h = Math.max(4,Math.min(PAGE.h-b.y,d.start.h+dy));
    }
  } else {
    const f = currentFeature().feature;
    if (d.kind === 'label') Object.assign(f.style,{ labelX: d.start[0]+dx, labelY: d.start[1]+dy });
    else editableVertex(f.geometry,d.vertex,toWgs([d.origin[0]+dx/d.tx.scale,d.origin[1]-dy/d.tx.scale]));
  }
  nextDraw();
});
const finishDrag = () => {
  if (!state.drag) return;
  const { before, moved, kind } = state.drag;
  state.drag = null;
  if (moved) {
    if (kind === 'pan') markChanged();
    else keepHistory(before);
  }
  render();
};
stage.addEventListener('pointerup', finishDrag);
stage.addEventListener('pointercancel', finishDrag);

function chooseAsset(fn, accept = '.svg,.png,.jpg,.jpeg,.webp') {
  state.assetAction = fn;
  $('asset').accept = accept;
  $('asset').click();
}
$('asset').onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file || !state.assetAction) return;
  try { await state.assetAction(file); } catch (error) { status(error.message); }
  state.assetAction = null;
};

$('files').onchange = async (event) => {
  const files = [...event.target.files];
  event.target.value = '';
  if (!files.length || !project() || state.busy) return;
  state.busy = true;
  status('Importando archivos…');
  try {
    const results = [];
    const roots = [];
    let restored;
    for (const file of files) {
      try {
        if (/\.(json|tapias)$/i.test(file.name)) {
          const parsed = JSON.parse(await file.text());
          if (checkProject(parsed)) {
            restored = parsed;
            results.push({ file: file.name, project: true });
            continue;
          }
        }
        const imported = await importMapFile(file);
        roots.push(imported.root);
        results.push(imported.report);
      } catch (error) {
        results.push({ file: file.name, error: error.message });
      }
    }
    if (roots.length || restored) {
      edit(() => {
        if (restored) state.project = restored;
        state.selected = {};
        for (const root of roots) {
          project().layers.push(root);
          state.expanded.add(root.id);
        }
        prepareProject(project());
      });
      if (roots.length && !restored) fit(roots);
    }
    showImportReport(results);
    status('Importación terminada');
  } finally {
    state.busy = false;
  }
};
$('group').onclick = () => {
  if (!project()) return;
  const current = currentLayer();
  const options = [];
  if (current) walk(project().layers, (l) => {
    if (l.id !== current.layer.id && !findLayer(current.layer.children, l.id)) options.push(l);
  });
  reportDialog('Agrupar capas', '<form id="group-form" class="report"><label class="field"><span>Nombre del grupo nuevo</span>' +
    '<input name="name" value="Nuevo grupo"></label>' +
    (current ? '<label class="field"><span>Destino para ' + escape(current.layer.name) +
      '</span><select name="target"><option value="">Crear grupo</option>' + options.map((l) =>
        '<option value="' + l.id + '">' + escape(l.name) + '</option>').join('') + '</select></label>' : '') +
    '<button class="btn primary">Aplicar</button></form>');
  $('group-form').onsubmit = (event) => {
    event.preventDefault();
    const fields = new FormData(event.target);
    edit(() => {
      if (current) {
        current.siblings.splice(current.index, 1);
        const destination = findLayer(project().layers, fields.get('target'))?.layer;
        if (destination) {
          destination.children.push(current.layer);
          state.expanded.add(destination.id);
        } else {
          const g = layer(String(fields.get('name')).trim() || 'Nuevo grupo', { children: [current.layer] });
          current.siblings.splice(current.index, 0, g);
          state.expanded.add(g.id);
        }
      } else {
        const g = layer(String(fields.get('name')).trim() || 'Nuevo grupo');
        project().layers.push(g);
        state.selected = { layer: g.id };
      }
    });
    $('dialog').close();
  };
};
$('import').onclick = () => $('files').click();
$('save').onclick = async () => {
  if (!project()) return;
  try {
    await savedProject(project());
    state.changed = false;
    changeSaveStatus();
    status('Proyecto guardado en este navegador');
  } catch (error) { status('Error al guardar: ' + error.message); }
};
$('download-project').onclick = () => {
  if (project()) download('Las-Tapias.tapias', new Blob([JSON.stringify(project())], { type: 'application/json' }));
};
$('undo').onclick = () => undo('undo');
$('redo').onclick = () => undo('redo');
$('mode-map').onclick = () => project() && setMode('map');
$('mode-sheet').onclick = () => project() && setMode('sheet');
$('pdf').onclick = async () => {
  if (!project() || state.busy) return;
  state.busy = true;
  $('pdf').disabled = true;
  status('Preparando el PDF A3…');
  try {
    const { makePdf } = await import('./pdf.js');
    const pdf = await makePdf(project());
    download('Las-Tapias-A3.pdf', pdf.output('blob'));
    status('PDF A3 exportado · 1 página');
  } catch (error) {
    status('No se pudo exportar el PDF: ' + error.message);
    console.error(error);
  } finally {
    state.busy = false;
    $('pdf').disabled = false;
  }
};
document.addEventListener('keydown', (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.target.matches('input, textarea, select')) return;
  const key = event.key.toLowerCase();
  if (key === 's') { event.preventDefault(); $('save').click(); }
  if (key === 'z') { event.preventDefault(); undo(event.shiftKey ? 'redo' : 'undo'); }
  if (key === 'y') { event.preventDefault(); undo('redo'); }
});

new ResizeObserver(() => { if (project() && !state.drag) nextDraw(); }).observe(stage);
async function loadCatalog() {
  const [base, kmz] = await Promise.all([
    fetch(import.meta.env.BASE_URL + 'datos/base.geojson'),
    fetch(catalogUrl),
  ]);
  if (!base.ok || !kmz.ok) throw new Error('No se pudieron cargar la base y el KMZ de Las Tapias');
  const archive = new File([await kmz.blob()], 'TURISMO LAS TAPIAS.kmz', {
    type: 'application/vnd.google-earth.kmz',
  });
  const { root, report } = await importMapFile(archive);
  return prepareProject(makeProject(root, await base.json(), JSON.parse(previousTourism), report));
}

function expandCatalog() {
  state.expanded.add(project().layers.findLast((l) => !l.base && l.visible)?.id);
}

function catalogSummary(catalog = project()) {
  const types = catalog.catalogReport.types;
  return (types.Point ?? 0) + ' atractivos · ' + (types.LineString ?? 0) + ' circuitos';
}

function openNewCatalog() {
  reportDialog('Abrir edición actualizada', '<div class="report"><p>Se descargará una copia del proyecto actual. ' +
    'La nueva lámina empezará con el KMZ del 3 de diciembre. Podés recuperar tus cambios importando la copia.</p>' +
    '<button id="load-updated" class="btn primary">Descargar copia y abrir</button></div>');
  $('load-updated').onclick = async () => {
    $('load-updated').disabled = true;
    try {
      const catalog = await loadCatalog();
      download('Las-Tapias-respaldo.tapias', new Blob([JSON.stringify(project())], { type: 'application/json' }));
      edit(() => {
        state.project = catalog;
        state.selected = {};
        expandCatalog();
      }, catalogSummary(catalog));
      $('dialog').close();
    } catch (error) {
      $('load-updated').disabled = false;
      status(error.message);
    }
  };
}

async function start() {
  status('Cargando cartografía…');
  try {
    const saved = await savedProject().catch(() => null);
    const recovered = checkProject(saved);
    state.project = recovered ? prepareProject(saved) : await loadCatalog();
    expandCatalog();
    state.selected = {};
    render();
    status(recovered ? (saved.catalog === CATALOG_VERSION ? 'Proyecto recuperado' :
      'Proyecto anterior recuperado · hay un KMZ actualizado') : catalogSummary());
  } catch (error) {
    status(error.message);
    stage.textContent = error.message;
  } finally {
    app.removeAttribute('aria-busy');
  }
}
start();
