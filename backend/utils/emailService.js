const nodemailer = require('nodemailer');

let transporter;

function resolveTransporter() {
  if (transporter) {
    return transporter;
  }
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    throw new Error('Email configuration is incomplete. Please set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS.');
  }
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: SMTP_SECURE === 'true',
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS
    }
  });
  return transporter;
}

async function sendInvoiceEmail({ invoice, pdfBuffer, to, cc, subject, message }) {
  const mailer = resolveTransporter();
  const recipient = to || invoice.clientEmail;
  if (!recipient) {
    throw new Error('No target email address was provided for the invoice.');
  }
  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: recipient,
    cc,
    subject: subject || `Facture ${invoice.id || invoice._id}`,
    text: message || 'Veuillez trouver votre facture en pièce jointe.',
    attachments: [
      {
        filename: `facture-${invoice.id || invoice._id}.pdf`,
        content: pdfBuffer
      }
    ]
  };
  await mailer.sendMail(mailOptions);
}

async function sendTicketReadyEmail({ ticket, to, subject, message }) {
  const mailer = resolveTransporter();
  const recipient = to || ticket.clientEmail;
  if (!recipient) {
    throw new Error('No target email address was provided for the ticket notification.');
  }

  const ticketId = ticket.id || ticket._id;
  const device = ticket.deviceBrand ? `${ticket.deviceBrand} ${ticket.deviceModel || ''}`.trim() : ticket.deviceName;
  const estimatedReturn = ticket.estimatedReturnDate ? new Date(ticket.estimatedReturnDate).toLocaleDateString() : 'dès maintenant';
  const partsSummary = Array.isArray(ticket.usedParts) && ticket.usedParts.length
    ? ticket.usedParts
        .filter(part => part?.name)
        .map(part => `- ${part.name}${part.partNumber ? ` (${part.partNumber})` : ''}`)
        .join('\n')
    : null;

  const defaultMessage = [
    `Bonjour ${ticket.clientName},`,
    '',
    `Votre appareil ${device || ticket.deviceName} est prêt à être récupéré au comptoir SAV.`,
    `Référence ticket : ${ticketId}`,
    ticket.depositDate ? `Déposé le : ${new Date(ticket.depositDate).toLocaleDateString()}` : null,
    ticket.estimatedReturnDate ? `Retour planifié : ${estimatedReturn}` : null,
    ...(partsSummary ? ['', 'Pièces remplacées :', partsSummary] : []),
    '',
    'Merci de vous munir de la fiche ou du numéro de ticket pour faciliter la remise.',
    '',
    'Cordialement,',
    'Service Après-Vente'
  ].filter(Boolean).join('\n');

  const mailOptions = {
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: recipient,
    subject: subject || `Votre appareil est prêt - ticket ${ticketId}`,
    text: message || defaultMessage
  };

  await mailer.sendMail(mailOptions);
}

module.exports = { sendInvoiceEmail, sendTicketReadyEmail };
