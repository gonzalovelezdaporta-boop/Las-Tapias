import { jsPDF } from 'jspdf';
import 'svg2pdf.js';
import { renderSheet } from './drawing.js';

async function addFont(pdf, family, variant, style) {
  const name = family.replace(' ', '') + '-' + variant + '.ttf';
  const url = import.meta.env.BASE_URL + 'fonts/' + name;
  const response = await fetch(url);
  if (!response.ok) throw new Error('No se pudo cargar la fuente del PDF');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  pdf.addFileToVFS(name, btoa(binary));
  pdf.addFont(name, family, style);
}

export async function makePdf(project) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [420, 297],
    compress: true, putOnlyUsedFonts: true });
  await Promise.all(['Liberation Sans', 'Liberation Serif'].flatMap((family) => [
    addFont(pdf, family, 'Regular', 'normal'), addFont(pdf, family, 'Bold', 'bold'),
  ]));
  pdf.setProperties({ title: project.name, creator: 'Editor cartográfico Las Tapias' });
  const sheet = renderSheet(project);
  const staging = document.createElement('div');
  staging.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none';
  staging.append(sheet);
  document.body.append(staging);
  try {
    await pdf.svg(sheet, { x: 0, y: 0, width: 420, height: 297 });
  } finally {
    staging.remove();
  }
  return pdf;
}
