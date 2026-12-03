import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';

async function open(page) {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('57 atractivos · 4 circuitos');
  await expect(page.locator('#stage > svg')).toBeVisible();
}

async function upload(page, ...files) {
  await page.locator('#files').setInputFiles(files);
  await expect(page.getByRole('dialog')).toBeVisible();
}

const jsonFile = (name, value) => ({
  name, mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(value)),
});

test('el catálogo inicial reproduce el KMZ actualizado y conserva el archivo de la edición anterior', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ver informe del KMZ' }).click();
  await expect(page.getByRole('dialog')).toContainText('57 puntos · 4 líneas · 0 polígonos');
  await expect(page.getByRole('dialog')).toContainText('57 íconos incorporados · 0 referencias');
  await expect(page.getByRole('dialog')).toContainText('1 geometrías omitidas');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();

  const zip = await JSZip.loadAsync(await readFile(new URL('../../TURISMO LAS TAPIAS.kmz', import.meta.url)));
  const xml = await zip.file('doc.kml').async('text');
  const expected = await page.evaluate((kml) => {
    const doc = new DOMParser().parseFromString(kml, 'application/xml');
    const get = (node, name) => node.querySelector(name)?.textContent.trim() ?? '';
    return [...doc.querySelectorAll('Folder')].map((folder) => ({
      name: get(folder, ':scope > name'),
      features: [...folder.querySelectorAll(':scope > Placemark')].flatMap((f) => {
        const node = f.querySelector('Point, LineString, Polygon');
        if (!node) return [];
        const styleRef = get(f, 'styleUrl');
        const reference = doc.getElementById(styleRef.slice(1));
        const normal = [...reference.querySelectorAll('Pair')].find((pair) => get(pair,'key') === 'normal');
        const resolved = doc.getElementById(get(normal,'styleUrl').slice(1));
        const icon = get(resolved,'Icon href');
        const abgr = get(resolved,'LineStyle color');
        const color = icon ? '#' + styleRef.split('-')[2] :
          '#' + abgr.slice(6,8) + abgr.slice(4,6) + abgr.slice(2,4);
        const points = get(node,'coordinates').split(/\s+/).map((part) => part.split(',').map(Number));
        return [{ name: get(f,'name'), description: get(f,'description'), type: node.localName, reference: styleRef,
          color, icon, coordinates: node.localName === 'Point' ? points[0] : points }];
      }),
    }));
  }, xml);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Archivo de proyecto' }).click();
  const data = JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  expect(data.layers.at(-1).description).toBe('Circuitos y Sitios de interés');
  const layers = data.layers.at(-1).children;
  expect(layers.map((l) => l.name)).toEqual(expected.map((l) => l.name));
  let pointNumber = 0;
  for (const [i, folder] of expected.entries()) {
    for (const [j, reference] of folder.features.entries()) {
      const imported = layers[i].features[j];
      expect(imported.name).toBe(reference.name);
      expect(imported.description).toBe(reference.description);
      expect(imported.geometry.type).toBe(reference.type);
      expect(imported.geometry.coordinates).toEqual(reference.coordinates);
      expect(imported.style.color.toLowerCase()).toBe(reference.color.toLowerCase());
      expect(imported.style.originalStyle).toBe(reference.reference);
      if (reference.type === 'Point') expect(imported.number).toBe(++pointNumber);
      else expect(imported.number).toBeUndefined();
      if (reference.icon) {
        expect(imported.style.iconRef).toBe(reference.icon);
        expect(imported.style.icon.uri).toBe('data:image/png;base64,' + await zip.file(reference.icon).async('base64'));
      }
    }
    expect(layers[i].features.length).toBe(folder.features.length);
  }
  expect(data.layers.at(-2).visible).toBe(false);
  expect(data.layers.at(-2).children.flatMap((l) => l.features).map((f) => f.name)).toEqual([
    'Alojamiento Boca del Río', 'POSADA EN LAS TAPIAS TRANSLASIERRAS', 'La pista karting', 'Circuito Religioso',
  ]);
  await expect(page.locator('#stage [data-theme-layer="textura_monte"] > g').first()).toBeAttached();
});

test('importa el KMZ original y mantiene sus carpetas, coordenadas, estilos e íconos locales', async ({ page }) => {
  await open(page);
  const ref = process.env.KMZ_ORIGINAL_REF || 'main';
  const kmz = execFileSync('git', ['show', ref + ':TURISMO_LAS_TAPIAS_DEPURADO.kmz']);
  await upload(page, { name: 'Las_Tapias_Original.kmz', mimeType: 'application/vnd.google-earth.kmz', buffer: kmz });
  await expect(page.getByRole('dialog')).toContainText('60 elementos');
  await expect(page.getByRole('dialog')).toContainText(/\b[1-9]\d* íconos incorporados/);
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Archivo de proyecto' }).click();
  const data = JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  const kmzLayer = data.layers.at(-1);
  expect(kmzLayer.children.length).toBe(9);
  const extracted = kmzLayer.children.flatMap((layer) => layer.features);
  expect(extracted.filter((f) => f.geometry.type === 'Point').length).toBe(55);
  expect(extracted.filter((f) => f.geometry.type === 'LineString').length).toBe(5);
  expect(extracted.some((f) => f.name === 'Embalse Boca del Río')).toBe(true);
  expect(extracted.every((f) => f.style.originalStyle)).toBe(true);
});

test('edita puntos, líneas y polígonos, guarda y genera un PDF A3 vectorial de una página', async ({ page }, info) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  await page.screenshot({ path: info.outputPath('mapa.png') });
  const imports = [
    { type: 'Feature', properties: { name: 'Punto prueba', category: 'Pruebas' },
      geometry: { type: 'Point', coordinates: [-65.083, -31.951] } },
    { type: 'Feature', properties: { name: 'Línea prueba', category: 'Pruebas' },
      geometry: { type: 'LineString', coordinates: [[-65.081, -31.952], [-65.07, -31.956]] } },
    { type: 'Feature', properties: { name: 'Polígono prueba', category: 'Pruebas' },
      geometry: { type: 'Polygon', coordinates: [[[-65.07, -31.948], [-65.062, -31.95],
        [-65.063, -31.942], [-65.07, -31.948]]] } },
  ];
  await upload(page, jsonFile('geometrias.geojson', { type: 'FeatureCollection', features: imports }), {
    name: 'prueba.kml', mimeType: 'application/vnd.google-earth.kml+xml',
    buffer: Buffer.from('<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Folder><name>Sitios KML</name>' +
      '<Placemark><name>Lugar KML</name><description>Descripción de prueba</description>' +
      '<Point><coordinates>-65.074,-31.946</coordinates></Point></Placemark>' +
      '<Placemark><name>Área KML</name><Style><PolyStyle><color>ff55a322</color></PolyStyle></Style>' +
      '<Polygon><outerBoundaryIs><LinearRing><coordinates>-65.073,-31.946,0 -65.073,-31.944,0 ' +
      '-65.071,-31.944,0 -65.073,-31.946,0</coordinates></LinearRing></outerBoundaryIs></Polygon>' +
      '</Placemark></Folder></Document></kml>'),
  });
  await expect(page.getByRole('dialog')).toContainText('3 elementos');
  await expect(page.getByRole('dialog')).toContainText('2 elementos');
  await expect(page.getByRole('dialog')).toContainText('1 polígonos');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();

  for (const [name, lon] of [['Punto prueba','-65.084'], ['Línea prueba','-65.082'], ['Polígono prueba','-65.071']]) {
    await page.locator('.layer-name').filter({ hasText: 'Pruebas' }).click();
    await page.getByLabel('Elemento de la capa').selectOption({ label: name });
    const input = page.getByLabel('Longitud');
    await input.fill(lon);
    await input.press('Tab');
    await expect(page.getByLabel('Longitud')).toHaveValue(lon);
    await expect(page.locator('#stage [data-vertex]').first()).toBeVisible();
  }

  const handle = page.locator('#stage [data-vertex="0"]');
  const handleBounds = await handle.boundingBox();
  const x = handleBounds.x + handleBounds.width / 2;
  const y = handleBounds.y + handleBounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 18, y - 12, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByLabel('Longitud')).not.toHaveValue('-65.071');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByLabel('Longitud')).toHaveValue('-65.071');

  await page.getByLabel('Grosor (pt)').fill('2.5');
  await page.getByLabel('Grosor (pt)').press('Tab');
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByLabel('Grosor (pt)')).toHaveValue('1.3');
  await page.getByRole('button', { name: 'Rehacer' }).click();
  await expect(page.getByLabel('Grosor (pt)')).toHaveValue('2.5');

  await page.getByRole('button', { name: 'Lámina A3' }).click();
  const sheet = page.locator('#stage > svg');
  await expect(sheet).toHaveAttribute('viewBox','0 0 297 420');
  await expect(sheet.getByText('Referencias')).toBeVisible();
  await page.getByLabel('Agregar elemento').selectOption('text');
  await page.locator('textarea[data-field=text]').fill('Lámina de verificación');
  await page.locator('textarea[data-field=text]').press('Tab');
  await expect(sheet.getByText('Lámina de verificación')).toBeVisible();
  await page.screenshot({ path: info.outputPath('lamina.png') });

  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Proyecto guardado');
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Proyecto recuperado');
  await page.getByRole('button', { name: 'Lámina A3' }).click();
  await expect(sheet.getByText('Lámina de verificación')).toBeVisible();

  const projectDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Archivo de proyecto' }).click();
  const projectFile = await (await projectDownload).path();
  const data = JSON.parse(await readFile(projectFile, 'utf8'));
  const features = data.layers.find((l) => l.name === 'geometrias').children[0].features;
  expect(features[0].geometry.coordinates[0]).toBe(-65.084);
  expect(features[1].geometry.coordinates[0][0]).toBe(-65.082);
  expect(features[2].geometry.coordinates[0].at(-1)[0]).toBe(-65.071);
  expect(features[2].style.width).toBe(2.5);
  const area = data.layers.at(-1).children[0].features[1];
  expect(area.name).toBe('Área KML');
  expect(area.geometry.type).toBe('Polygon');
  expect(area.style.fill).toBe('#22a355');
  await upload(page, { name: 'copia.tapias', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
  await expect(page.getByRole('dialog')).toContainText('Proyecto reabierto');
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();

  const exportResult = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar PDF' }).click();
  const pdfFile = await exportResult;
  await pdfFile.saveAs(info.outputPath('Las-Tapias-A3.pdf'));
  const content = await readFile(await pdfFile.path());
  const doc = await PDFDocument.load(content);
  expect(doc.getPageCount()).toBe(1);
  const size = doc.getPage(0).getSize();
  expect(size.width).toBeCloseTo(297 * 72 / 25.4, 2);
  expect(size.height).toBeCloseTo(420 * 72 / 25.4, 2);
  expect(content.toString('latin1')).toContain('/FontFile2');
  expect(errors).toEqual([]);
});

test('respalda un proyecto guardado de la edición anterior antes de abrir el catálogo nuevo', async ({ page }) => {
  await open(page);
  const snapshotPending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Archivo de proyecto' }).click();
  const old = JSON.parse(await readFile(await (await snapshotPending).path(), 'utf8'));
  delete old.catalog;
  delete old.catalogReport;
  old.name = 'Proyecto con cambios anteriores';
  old.sheet.boxes.find((item) => item.type === 'title').text = 'Título guardado con cambios';
  await upload(page, { name: 'anterior.tapias', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Proyecto guardado');
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Proyecto anterior recuperado');
  await page.getByRole('button', { name: 'Abrir edición actualizada' }).click();
  const backupPending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar copia y abrir' }).click();
  const backup = JSON.parse(await readFile(await (await backupPending).path(), 'utf8'));
  expect(backup.name).toBe(old.name);
  expect(backup.sheet.boxes.find((item) => item.type === 'title').text).toBe('Título guardado con cambios');
  await expect(page.getByRole('status')).toContainText('57 atractivos · 4 circuitos');
  await page.getByRole('button', { name: 'Lámina A3' }).click();
  await expect(page.locator('#stage').getByText('Referencias')).toBeVisible();
});

test('paletas, estilo externo, orden por arrastre y tamaño se aplican a la composición vertical', async ({ page }, info) => {
  await open(page);
  await page.getByRole('button', { name: 'Mapas base', exact:true }).click();
  await expect(page.locator('.preset-preview svg')).toHaveCount(7);
  await page.locator('[data-preset="topo"]').click();
  const consoleMap = page.locator('#stage > svg');
  await expect(consoleMap.locator('[data-theme-layer="relieve"] path').first()).toHaveAttribute('opacity','0.64');

  const source = page.locator('.layer-name').filter({ hasText: 'CAMINO DEL OLIVO' }).first();
  const lower = page.locator('.layer-name').filter({ hasText: 'GASTRONÓMICOS' }).first();
  const vineId = await source.evaluate((e) => e.closest('[data-layer-id]').dataset.layerId);
  const pinId = await lower.evaluate((e) => e.closest('[data-layer-id]').dataset.layerId);
  const target = await lower.boundingBox();
  await source.dragTo(lower, { targetPosition: { x: 12, y: target.height - 2 } });
  const order = await consoleMap.locator('[data-layer]').evaluateAll((nodes) => nodes.map((n) => n.dataset.layer));
  expect(order.indexOf(vineId)).toBeLessThan(order.indexOf(pinId));

  await lower.click();
  const image = consoleMap.locator('[data-layer="' + pinId + '"] image').first();
  await expect(image).toBeAttached();
  const original = parseFloat(await image.getAttribute('width'));
  await page.getByLabel('Radio de símbolo (mm)', { exact:true }).fill('3');
  await page.getByLabel('Radio de símbolo (mm)', { exact:true }).press('Tab');
  await expect(image).toHaveAttribute('width','6');
  expect(original).not.toBe(6);
  await page.getByLabel('Escala global de los íconos', { exact:true }).fill('1.2');
  await page.getByLabel('Escala global de los íconos', { exact:true }).press('Tab');
  await expect.poll(async () => Number(await image.getAttribute('width'))).toBeCloseTo(7.2);

  await page.getByRole('button', { name:'Mapas base', exact:true }).click();
  await page.locator('#style-file').setInputFiles(jsonFile('wizard.json',[{ featureType:'road' }]));
  await page.getByRole('button', { name:'Validar y aplicar' }).click();
  await expect(page.locator('#style-error')).toContainText('Google Maps');
  await page.locator('#style-file').setInputFiles(jsonFile('wizard-local.json',[
    { featureType:'road.highway',elementType:'geometry.stroke',stylers:[{ color:'#ab6459' },{ weight:2 }] },
  ]));
  await page.getByRole('button', { name:'Validar y aplicar' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(consoleMap.locator('[data-theme-layer="vialidad_rutas"] path[stroke="#ab6459"]').first()).toBeAttached();
  await page.getByRole('button', { name:'Mapas base', exact:true }).click();
  const style = { version:8,name:'Base pública de prueba',sources:{local:{type:'geojson',data:{
    type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'LineString',
      coordinates:[[-65.098,-31.955],[-65.082,-31.962]]}}]},
    attribution:'Datos de prueba'
  }},layers:[{id:'papel',type:'background',paint:{'background-color':'#efe9d5'}},
    {id:'camino',type:'line',source:'local',paint:{'line-color':'#315f48','line-width':3}}] };
  await page.locator('#style-file').setInputFiles(jsonFile('paisaje.json',style));
  await page.getByRole('button', { name:'Validar y aplicar' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(consoleMap.locator('path[stroke="#315f48"]')).toBeAttached();
  await expect(image).toHaveAttribute('width',/7\.19|7\.2/);
  await page.getByRole('button', { name:'Mapas base', exact:true }).click();
  await page.route('https://cartografia.example/mapa.json', (route) => route.fulfill({
    status:200,contentType:'application/json',headers:{ 'Access-Control-Allow-Origin':'*' },body:JSON.stringify(style),
  }));
  await page.getByLabel('URL HTTPS del estilo').fill('https://cartografia.example/mapa.json');
  await page.getByRole('button', { name:'Validar y aplicar' }).click();
  await expect(page.getByRole('dialog')).not.toBeVisible();

  await page.getByRole('button', { name:'Lámina A3' }).click();
  const sheet = page.locator('#stage > svg');
  await expect(sheet).toHaveAttribute('width','297mm');
  await expect(sheet).toHaveAttribute('height','420mm');
  await expect(sheet.locator('path[stroke="#315f48"]')).toBeAttached();
  await expect(sheet.getByText('Datos de prueba')).toBeVisible();
  await expect(sheet.locator('[data-reference-number]')).toHaveCount(57);
  await expect(sheet.locator('[data-point-number]')).toHaveCount(57);
  expect(await sheet.locator('[data-reference-number]').evaluateAll((nodes) =>
    nodes.map((node) => +node.dataset.referenceNumber))).toEqual(Array.from({length:57},(_,i) => i+1));
  const stage = await page.locator('#stage').boundingBox();
  const pageBox = await sheet.boundingBox();
  expect(pageBox.y + pageBox.height).toBeLessThanOrEqual(stage.y+stage.height);
  await page.screenshot({path:info.outputPath('A3-vertical.png')});
  await sheet.locator('[data-reference-count]').locator(':scope > rect[data-box]').click();
  await page.getByLabel('Alto (mm)', { exact:true }).fill('25');
  await page.getByLabel('Alto (mm)', { exact:true }).press('Tab');
  await expect(page.locator('#sheet-warning')).toBeVisible();
  await page.getByRole('button', { name:'Exportar PDF' }).click();
  await expect(page.getByRole('status')).toContainText('Las referencias exceden');
  await page.getByRole('button', { name:'Deshacer' }).click();
  await expect(page.locator('#sheet-warning')).toBeHidden();

  await sheet.locator('[data-box]').filter({ has: page.locator('[data-map]') }).first().locator(':scope > rect[data-box]').click();
  const path = sheet.locator('path[stroke="#315f48"]');
  const before = await path.getAttribute('d');
  await page.locator('#frame-in').click();
  await expect(path).not.toHaveAttribute('d',before);
  const after = await path.getAttribute('d');
  await page.getByLabel('Bloquear encuadre').check();
  await expect(page.locator('#frame-in')).toBeDisabled();
  await page.getByRole('button', { name:'Mapa', exact:true }).click();
  await page.getByRole('button', { name:'Acercar', exact:true }).click();
  await page.getByRole('button', { name:'Lámina A3' }).click();
  await expect(path).toHaveAttribute('d',after);

  await page.getByRole('button', { name:'Guardar', exact:true }).click();
  await expect(page.getByRole('status')).toContainText('Proyecto guardado');
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Proyecto recuperado');
  await page.getByRole('button', { name:'Lámina A3' }).click();
  await expect(path).toHaveAttribute('d',after);
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name:'Exportar PDF' }).click();
  const pdf = await exported;
  await pdf.saveAs(info.outputPath('A3-estilo.pdf'));
  const parsed = await PDFDocument.load(await readFile(await pdf.path()));
  expect(parsed.getPageCount()).toBe(1);
  expect(parsed.getPage(0).getWidth()).toBeCloseTo(297*72/25.4,2);
  expect(parsed.getPage(0).getHeight()).toBeCloseTo(420*72/25.4,2);
});

test('el mapa paisajístico conserva georreferenciación y catálogo al exportar y reabrir', async ({ page }, info) => {
  await open(page);
  const map = page.locator('#stage > svg');
  const numbers = () => map.locator('[data-point-number]').evaluateAll((nodes) => nodes.map((n) => n.textContent));
  const before = await numbers();
  const originalLayers = await page.locator('#layer-tree [data-layer-id]').evaluateAll((nodes) =>
    nodes.map((n) => n.dataset.layerId));
  const cycling = await page.locator('.layer-name').filter({ hasText:'CIRCUITOS CICLISTAS' })
    .evaluate((el) => el.closest('[data-layer-id]').dataset.layerId);
  const route = map.locator('[data-layer="' + cycling + '"] path[stroke="#fffef4"]').first();
  const routes = await route.getAttribute('d');
  await page.getByRole('button', { name:'Mapas base', exact:true }).click();
  await expect(page.locator('[data-preset="paisajistico"] [data-landscape-relief]')).toBeAttached();
  await page.locator('[data-preset="paisajistico"]').click();
  await expect(map.locator('[data-landscape-relief]')).toBeAttached();
  await expect(map.locator('[data-landscape-blocks] path').first()).toBeAttached();
  await expect(map.locator('[data-theme-layer="textura_monte"]')).toHaveCount(0);
  await expect(route).toHaveAttribute('d',routes);
  expect(await numbers()).toEqual(before);
  expect(await page.locator('#layer-tree [data-layer-id]').evaluateAll((nodes) =>
    nodes.map((n) => n.dataset.layerId))).toEqual(originalLayers);
  await page.screenshot({ path:info.outputPath('Las_Tapias_Paisajistico.png') });

  await page.getByRole('button', { name:'Guardar', exact:true }).click();
  await expect(page.getByRole('status')).toContainText('Proyecto guardado');
  await page.reload();
  await expect(page.getByRole('status')).toContainText('Proyecto recuperado');
  await expect(map.locator('[data-landscape-relief]')).toBeAttached();

  await page.getByRole('button', { name:'Lámina A3' }).click();
  await expect(map.locator('[data-landscape-relief]')).toBeAttached();
  await expect(map.getByText('Manzanas censales 2010', {exact:false})).toBeVisible();
  await expect(map.locator('[data-reference-number]')).toHaveCount(57);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name:'Exportar PDF' }).click();
  const download = await pending;
  await download.saveAs(info.outputPath('Las_Tapias_Paisajistico_A3.pdf'));
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getWidth()).toBeCloseTo(297*72/25.4,2);
  expect(pdf.getPage(0).getHeight()).toBeCloseTo(420*72/25.4,2);
  expect(pdf.context.enumerateIndirectObjects().some(([,object]) =>
    /\/Subtype\s*\/Image/.test(String(object.dict)) &&
    /\/Width\s+660\b/.test(String(object.dict)) &&
    /\/Height\s+1236\b/.test(String(object.dict)))).toBe(true);

  await page.getByRole('button', { name:'Mapa', exact:true }).click();
  await page.getByRole('button', { name:'Mapas base', exact:true }).click();
  await page.locator('[data-preset="yilan"]').click();
  await expect(map.locator('[data-landscape-relief]')).toHaveCount(0);
  expect(await numbers()).toEqual(before);
});
