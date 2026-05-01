import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export async function exportPNG(element) {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() || '#ffffff';
  const canvas = await html2canvas(element, { backgroundColor: bg });
  const link = document.createElement('a');
  link.download = 'document.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function exportPDF(element) {
  const canvas = await html2canvas(element, { scale: 2 });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW;
  const imgH = imgW / (canvas.width / canvas.height);
  let y = 0;
  let remaining = imgH;
  while (remaining > 0) {
    pdf.addImage(imgData, 'PNG', 0, -y, imgW, imgH);
    remaining -= pageH;
    if (remaining > 0) { pdf.addPage(); y += pageH; }
  }
  pdf.save('document.pdf');
}
