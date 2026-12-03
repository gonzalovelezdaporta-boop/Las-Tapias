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
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [297, 420],
    compress: true, putOnlyUsedFonts: true });
  await Promise.all([addFont(pdf,'Liberation Sans','Regular','normal'), addFont(pdf,'Liberation Sans','Bold','bold')]);
  pdf.setProperties({ title: project.name, creator: 'Editor cartográfico Las Tapias' });
  const sheet = renderSheet(project);
  for (const element of [sheet,...sheet.querySelectorAll('[font-family="Arial"]')]) {
    element.setAttribute('font-family','Liberation Sans');
  }
  if (sheet.querySelector('[data-reference-overflow]')) throw new Error('Las referencias exceden el marco. Ajustá la columna antes de exportar.');
  if (sheet.querySelector('[data-unplaced-numbers]')) throw new Error('Falta espacio para los números del mapa. Reducí su tamaño o ampliá el marco.');
  const staging = document.createElement('div');
  staging.style.cssText = 'position:fixed;left:-10000px;top:0;pointer-events:none';
  staging.append(sheet);
  document.body.append(staging);
  try {
    await pdf.svg(sheet, { x: 0, y: 0, width: 297, height: 420 });
  } finally {
    staging.remove();
  }
  return pdf;
}
