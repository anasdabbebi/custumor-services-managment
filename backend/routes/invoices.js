const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Invoice = require('../models/Invoice');
const Ticket = require('../models/Ticket');
const { buildInvoicePdf } = require('../utils/invoicePdf');
const { sendInvoiceEmail } = require('../utils/emailService');

const BLOCKED_TICKET_STATUSES = ['IRREPARABLE', 'PIECE_INTRUVABLE'];
const STATUS_MAP = {
  BROUILLON: 'DRAFT',
  DRAFT: 'DRAFT',
  EMISE: 'ISSUED',
  'ÉMISE': 'ISSUED',
  ISSUED: 'ISSUED',
  PAYEE: 'PAID',
  'PAYÉE': 'PAID',
  PAID: 'PAID'
};

function normalizeStatus(value) {
  if (!value) {
    return undefined;
  }
  const key = value.toString().trim().toUpperCase();
  return STATUS_MAP[key] || value;
}

function sanitizeItems(items) {
  if (!Array.isArray(items) || !items.length) {
    return [];
  }
  return items.map(item => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    return {
      description: item.description,
      quantity,
      unitPrice,
      total: Number((quantity * unitPrice).toFixed(3))
    };
  });
}

function buildItemsFromTicket(ticket) {
  const list = [];
  const laborCost = Number(ticket.laborCost) || 0;
  const laborHours = Number(ticket.laborDurationHours) || 0;
  if (laborCost > 0) {
    const quantity = laborHours > 0 ? Number(laborHours.toFixed(2)) : 1;
    const unitPrice = laborHours > 0 ? Number((laborCost / quantity).toFixed(3)) : laborCost;
    list.push({
      description: "Main d'oeuvre",
      quantity,
      unitPrice,
      total: Number((quantity * unitPrice).toFixed(3))
    });
  }
  (ticket.usedParts || []).forEach(part => {
    if (!part?.name) {
      return;
    }
    const quantity = Number(part.quantity) || 1;
    const unitPrice = Number(part.unitCost) || 0;
    list.push({
      description: `${part.name}${part.partNumber ? ` (${part.partNumber})` : ''}`,
      quantity,
      unitPrice,
      total: Number((quantity * unitPrice).toFixed(3))
    });
  });
  if (!list.length) {
    const fallbackTotal = Number(ticket.totalCost) || 0;
    list.push({
      description: 'Diagnostic et frais divers',
      quantity: 1,
      unitPrice: fallbackTotal,
      total: fallbackTotal
    });
  }
  return list;
}

function buildInvoicePayload(ticket, body) {
  const baseCurrency = body.currency || 'TND';
  const vatRate = typeof body.vatRate === 'number' ? body.vatRate : Number(process.env.DEFAULT_VAT_RATE ?? 0.19);
  const items = sanitizeItems(body.items && body.items.length ? body.items : buildItemsFromTicket(ticket));
  const invoiceDate = body.invoiceDate ? new Date(body.invoiceDate) : new Date();
  const dueDate = body.dueDate ? new Date(body.dueDate) : undefined;
  const payload = {
    ticketId: ticket._id,
    clientName: body.clientName || ticket.clientName,
    clientEmail: body.clientEmail || ticket.clientEmail,
    clientPhone: body.clientPhone || ticket.clientPhone,
    clientAddress: body.clientAddress || ticket.clientAddress,
    deviceName: body.deviceName || ticket.deviceName,
    deviceType: body.deviceType || ticket.deviceType,
    items,
    currency: baseCurrency,
    vatRate,
    invoiceDate,
    status: normalizeStatus(body.status) || 'DRAFT'
  };
  if (dueDate) {
    payload.dueDate = dueDate;
  }
  return payload;
}

async function findInvoiceByIdentifier(identifier) {
  let invoice = await Invoice.findOne({ id: identifier }).populate('ticketId');
  if (invoice) {
    return invoice;
  }
  if (mongoose.Types.ObjectId.isValid(identifier)) {
    invoice = await Invoice.findById(identifier).populate('ticketId');
  }
  return invoice;
}

// GET all invoices
router.get('/', async (req, res) => {
  try {
    const { paymentStatus, ticketId, status } = req.query;
    const filter = {};
    if (status) {
      filter.status = normalizeStatus(status);
    } else if (paymentStatus) {
      filter.paymentStatus = paymentStatus;
    }
    if (ticketId) filter.ticketId = ticketId;
    
    const invoices = await Invoice.find(filter)
      .populate('ticketId', 'id deviceName deviceType')
      .sort({ createdAt: -1 });
    res.json(invoices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET single invoice by ID
router.get('/:id', async (req, res) => {
  try {
    const invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    res.json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create new invoice
router.post('/', async (req, res) => {
  try {
    if (!req.body.ticketId) {
      return res.status(400).json({ message: 'ticketId is required to generate an invoice.' });
    }
    const ticket = await Ticket.findById(req.body.ticketId);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    if (BLOCKED_TICKET_STATUSES.includes(ticket.status)) {
      return res.status(400).json({ message: `Invoice cannot be generated because the ticket status is ${ticket.status}.` });
    }
    const payload = buildInvoicePayload(ticket, req.body);
    const invoice = new Invoice(payload);
    let savedInvoice = await invoice.save();

    if (req.body.sendEmail) {
      const populated = await savedInvoice.populate('ticketId');
      const pdfBuffer = await buildInvoicePdf(populated.toObject());
      await sendInvoiceEmail({
        invoice: populated.toObject(),
        pdfBuffer,
        to: req.body.emailTo,
        subject: req.body.emailSubject,
        message: req.body.emailBody
      });
      populated.emailedAt = new Date();
      populated.emailedTo = req.body.emailTo || populated.clientEmail;
      savedInvoice = await populated.save();
    }

    res.status(201).json(savedInvoice);
  } catch (error) {
    console.error('Failed to create invoice', error);
    res.status(400).json({ message: error.message });
  }
});

// PUT update invoice
router.put('/:id', async (req, res) => {
  try {
    let invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const status = normalizeStatus(req.body.status);
    const updates = {
      ...req.body,
      status: status || invoice.status,
      items: req.body.items ? sanitizeItems(req.body.items) : invoice.items
    };
    Object.assign(invoice, updates);
    const updatedInvoice = await invoice.save();
    res.json(updatedInvoice);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PATCH mark invoice as paid
router.patch('/:id/pay', async (req, res) => {
  try {
    const invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    invoice.status = 'PAID';
    invoice.paymentStatus = 'Paid';
    invoice.paidDate = new Date();
    const updatedInvoice = await invoice.save();
    res.json(updatedInvoice);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET invoice PDF
router.get('/:id/pdf', async (req, res) => {
  try {
    const invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const buffer = await buildInvoicePdf(invoice.toObject());
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="facture-${invoice.id || invoice._id}.pdf"`);
    res.send(buffer);
  } catch (error) {
    console.error('Failed to export invoice PDF', error);
    res.status(500).json({ message: 'Unable to generate invoice PDF.' });
  }
});

// POST send invoice through email
router.post('/:id/email', async (req, res) => {
  try {
    const invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    const pdfBuffer = await buildInvoicePdf(invoice.toObject());
    await sendInvoiceEmail({
      invoice: invoice.toObject(),
      pdfBuffer,
      to: req.body.to,
      cc: req.body.cc,
      subject: req.body.subject,
      message: req.body.message
    });
    invoice.emailedAt = new Date();
    invoice.emailedTo = req.body.to || invoice.clientEmail;
    const updated = await invoice.save();
    res.json({ message: 'Invoice emailed successfully.', invoice: updated });
  } catch (error) {
    console.error('Failed to email invoice', error);
    res.status(500).json({ message: error.message || 'Unable to send invoice email.' });
  }
});

// DELETE invoice
router.delete('/:id', async (req, res) => {
  try {
    const invoice = await findInvoiceByIdentifier(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    await Invoice.findByIdAndDelete(invoice._id);
    res.json({ message: 'Invoice deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

