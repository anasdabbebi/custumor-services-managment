const PDFDocument = require('pdfkit');

function formatCurrency(amount, currency = 'TND') {
  const value = Number(amount || 0).toFixed(2);
  return `${currency} ${value}`;
}

function formatDate(value) {
  if (!value) {
    return '-';
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleDateString('fr-FR');
}

function headerRow(doc, top) {
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('Description', 40, top)
    .text('Quantite', 260, top, { width: 60, align: 'center' })
    .text('PU', 340, top, { width: 80, align: 'right' })
    .text('Total', 440, top, { width: 100, align: 'right' });
  doc.moveTo(40, top + 15).lineTo(540, top + 15).stroke('#e5e7eb');
}

function itemRow(doc, item, top, currency) {
  doc
    .font('Helvetica')
    .fontSize(10)
    .text(item.description, 40, top, { width: 210 })
    .text(item.quantity, 260, top, { width: 60, align: 'center' })
    .text(formatCurrency(item.unitPrice, currency), 340, top, { width: 80, align: 'right' })
    .text(formatCurrency(item.total, currency), 440, top, { width: 100, align: 'right' });
  doc.moveTo(40, top + 14).lineTo(540, top + 14).stroke('#f1f5f9');
}

function drawSummary(doc, invoice) {
  const summaryTop = doc.y + 20;
  const currency = invoice.currency || 'TND';
  const vatRate = typeof invoice.vatRate === 'number' ? invoice.vatRate : 0;
  const rows = [
    { label: 'Sous-total', value: formatCurrency(invoice.subtotal, currency) },
    { label: `TVA (${Number(vatRate * 100).toFixed(0)}%)`, value: formatCurrency(invoice.tax, currency) },
    { label: 'Total TTC', value: formatCurrency(invoice.total, currency), strong: true }
  ];
  rows.forEach(row => {
    doc
      .font(row.strong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(11)
      .text(row.label, 340, doc.y, { width: 120 })
      .text(row.value, 460, doc.y, { width: 120, align: 'right' });
    doc.moveDown(0.6);
  });
}

function buildInvoicePdf(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const currency = invoice.currency || 'TND';
    const ticketRef = typeof invoice.ticketId === 'object' && invoice.ticketId !== null
      ? invoice.ticketId.id || invoice.ticketId._id || ''
      : invoice.ticketId;

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(22)
      .text('FACTURE', { align: 'right' })
      .moveDown(0.5)
      .fontSize(12)
      .text(`Facture #${invoice.id || invoice._id}`, { align: 'right' })
      .text(`Ticket #${ticketRef}`, { align: 'right' })
      .moveDown(2);

    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#475467')
      .text('Client', 40)
      .fillColor('#0f172a')
      .fontSize(12)
      .text(invoice.clientName || 'Client', 40)
      .fontSize(10)
      .fillColor('#475467')
      .text(invoice.clientAddress || 'Adresse non fournie', 40)
      .text(invoice.clientEmail || 'Email non fourni', 40)
      .text(invoice.clientPhone || 'Telephone non fourni', 40)
      .moveDown();

    doc
      .fillColor('#475467')
      .fontSize(10)
      .text('Appareil', 300)
      .fillColor('#0f172a')
      .fontSize(12)
      .text(invoice.deviceName || '-', 300)
      .fontSize(10)
      .fillColor('#475467')
      .text(invoice.deviceType || '-', 300)
      .text(`Date facture: ${formatDate(invoice.invoiceDate)}`, 300)
      .text(`Echeance: ${formatDate(invoice.dueDate)}`, 300)
      .moveDown(2);

    headerRow(doc, doc.y);
    let position = doc.y + 10;
    (invoice.items || []).forEach((item, index) => {
      itemRow(doc, item, position, currency);
      position += 18;
      if (position >= 720 && index < invoice.items.length - 1) {
        doc.addPage();
        headerRow(doc, 40);
        position = 50;
      }
    });

    doc.y = position + 10;
    drawSummary(doc, invoice);

    doc.moveDown(2);
    doc.font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#94a3b8')
      .text('Merci pour votre confiance. Pour toute question, contactez-nous.');

    doc.end();
  });
}

module.exports = { buildInvoicePdf };
