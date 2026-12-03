import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

async function open(page) {
  await page.goto('/');
  await expect(page.getByRole('status')).toContainText('55 atractivos');
  await expect(page.locator('#stage > svg')).toBeVisible();
}

async function upload(page, ...files) {
  await page.locator('#files').setInputFiles(files);
  await expect(page.getByRole('dialog')).toBeVisible();
}

const jsonFile = (name, value) => ({
  name, mimeType: 'application/geo+json', buffer: Buffer.from(JSON.stringify(value)),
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
      '<Point><coordinates>-65.074,-31.946</coordinates></Point></Placemark></Folder></Document></kml>'),
  });
  await expect(page.getByRole('dialog')).toContainText('3 elementos');
  await expect(page.getByRole('dialog')).toContainText('1 elementos');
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
  await expect(sheet).toHaveAttribute('viewBox','0 0 420 297');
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
  expect(size.width).toBeCloseTo(420 * 72 / 25.4, 2);
  expect(size.height).toBeCloseTo(297 * 72 / 25.4, 2);
  expect(content.toString('latin1')).toContain('/FontFile2');
  expect(errors).toEqual([]);
});
