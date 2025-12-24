const express = require('express');
const PDFDocument = require('pdfkit');
const mongoose = require('mongoose');
const router = express.Router();
const Ticket = require('../models/Ticket');
const { sendTicketReadyEmail } = require('../utils/emailService');

const WORKFLOW_STATUSES = Ticket.WORKFLOW_STATUSES || ['DEPOSE', 'EN_COURS', 'TERMINE', 'RENDU', 'IRREPARABLE'];
const STATUS_LABELS = {
  DEPOSE: 'Déposé',
  EN_COURS: 'En cours',
  TERMINE: 'Terminé',
  RENDU: 'Rendu',
  IRREPARABLE: 'Irréparable'
};

const POPULATE_FIELDS = [
  { path: 'clientId', select: 'name email phone address' },
  { path: 'assignedTechnician', select: 'name email role username' }
];

async function findTicket(identifier) {
  let ticket = await Ticket.findOne({ id: identifier }).populate(POPULATE_FIELDS);
  if (!ticket && mongoose.Types.ObjectId.isValid(identifier)) {
    ticket = await Ticket.findById(identifier).populate(POPULATE_FIELDS);
  }
  return ticket;
}

function recordActivity(ticket, action, field, oldValue, newValue, performedBy) {
  if (!ticket.activityLog) ticket.activityLog = [];
  ticket.activityLog.push({
    action,
    field,
    oldValue,
    newValue,
    performedBy: performedBy || 'System',
    timestamp: new Date()
  });
}

function sanitizeUsedParts(parts) {
  if (!parts) return [];
  return parts
    .filter(Boolean)
    .map(part => ({
      name: part.name ? part.name.trim() : '',
      partNumber: part.partNumber ? part.partNumber.trim() : undefined,
      quantity: Number(part.quantity) || 0,
      unitCost: Number(part.unitCost) || 0
    }))
    .filter(part => part.name);
}

function normalizeNotes(notes) {
  if (!notes) return [];
  const entries = Array.isArray(notes) ? notes : [notes];
  return entries
    .filter(note => typeof note === 'string')
    .map(note => note.trim())
    .filter(Boolean);
}

function parseDate(value) {
  if (!value) return undefined;
  if (value instanceof Date) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function addStatusHistoryEntry(ticket, status, updatedBy, note) {
  if (!ticket.statusHistory) ticket.statusHistory = [];
  ticket.statusHistory.push({
    status,
    updatedBy: updatedBy || 'System',
    note,
    date: new Date()
  });
}

function addNotification(ticket, message, createdFor) {
  if (!ticket.notifications) ticket.notifications = [];
  ticket.notifications.push({
    message,
    createdFor,
    createdAt: new Date(),
    read: false
  });
}

function resetReadyNotification(ticket) {
  ticket.readyNotificationSentAt = undefined;
  ticket.readyNotificationStatus = 'PENDING';
  ticket.readyNotificationError = undefined;
  ticket.readyNotificationChannel = 'EMAIL';
}

async function maybeSendReadyNotification(ticket, performedBy) {
  if (ticket.status !== 'RENDU' || !ticket.clientEmail) {
    return null;
  }

  const alreadySent = ticket.readyNotificationStatus === 'SENT' && ticket.readyNotificationSentAt;
  if (alreadySent) {
    return { alreadySent: true };
  }

  const previousStatus = ticket.readyNotificationStatus || 'PENDING';
  try {
    await sendTicketReadyEmail({ ticket });
    ticket.readyNotificationSentAt = new Date();
    ticket.readyNotificationStatus = 'SENT';
    ticket.readyNotificationChannel = 'EMAIL';
    ticket.readyNotificationError = undefined;
    recordActivity(
      ticket,
      'CUSTOMER_NOTIFICATION',
      'readyNotificationStatus',
      previousStatus,
      'SENT',
      performedBy || 'System'
    );
    addNotification(ticket, `Client notifié du retrait (${ticket.id || ticket._id})`, ticket.clientId);
    return { sent: true };
  } catch (error) {
    ticket.readyNotificationStatus = 'FAILED';
    ticket.readyNotificationError = error.message;
    recordActivity(
      ticket,
      'CUSTOMER_NOTIFICATION',
      'readyNotificationStatus',
      previousStatus,
      'FAILED',
      performedBy || 'System'
    );
    console.warn('Ticket notification failed', error.message);
    return { sent: false, error: error.message };
  }
}

function streamTicketPdf(ticket, res, { type }) {
  const doc = new PDFDocument(type === 'label' ? { size: [226.77, 141.73], margin: 20 } : { margin: 40 });
  const filename = `${ticket.id || ticket._id}-${type}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
  doc.pipe(res);

  const data = ticket.toObject({ virtuals: true });
  const statusLabel = STATUS_LABELS[data.status] || data.status;

  if (type === 'label') {
    doc.fontSize(12).text('Fiche Réparation', { align: 'left' });
    doc.moveDown(0.5);
    doc.fontSize(10).text(`Ticket: ${data.id}`);
    doc.text(`Client: ${data.clientName}`);
    doc.text(`Appareil: ${data.deviceBrand || data.deviceName}`);
    doc.text(`Modèle: ${data.deviceModel || data.deviceType}`);
    if (data.deviceSerial) {
      doc.text(`N° Série: ${data.deviceSerial}`);
    }
    doc.text(`Statut: ${statusLabel}`);
    doc.text(`Technicien: ${data.technicianName || '—'}`);
    doc.moveDown(0.5);
    doc.fontSize(9).text(`Déposé: ${new Date(data.depositDate).toLocaleDateString()}`);
    doc.text(`Retour prévu: ${data.estimatedReturnDate ? new Date(data.estimatedReturnDate).toLocaleDateString() : '—'}`);
  } else {
    doc.fontSize(20).text('Fiche de Réparation', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).text(`Ticket: ${data.id}`);
    doc.text(`Statut: ${statusLabel}`);
    doc.text(`Technicien: ${data.technicianName || 'Non assigné'}`);
    doc.moveDown();

    doc.fontSize(14).text('Client', { underline: true });
    doc.fontSize(11).text(`${data.clientName} - ${data.clientEmail}`);
    doc.text(`Téléphone: ${data.clientPhone}`);
    if (data.clientAddress) doc.text(`Adresse: ${data.clientAddress}`);
    doc.moveDown();

    doc.fontSize(14).text('Appareil', { underline: true });
    doc.fontSize(11).text(`Marque: ${data.deviceBrand || '—'}`);
    doc.text(`Modèle: ${data.deviceModel || data.deviceType}`);
    doc.text(`Type: ${data.deviceType}`);
    if (data.deviceSerial) {
      doc.text(`N° Série: ${data.deviceSerial}`);
    }
    doc.text(`Problème signalé: ${data.issueDescription}`);
    if (data.finalDiagnosis) {
      doc.text(`Diagnostic final: ${data.finalDiagnosis}`);
    }
    doc.moveDown();

    doc.fontSize(14).text('Planification', { underline: true });
    doc.fontSize(11).text(`Déposé le: ${new Date(data.depositDate).toLocaleString()}`);
    if (data.estimatedReturnDate) {
      doc.text(`Retour prévu: ${new Date(data.estimatedReturnDate).toLocaleString()}`);
    }
    doc.moveDown();

    if (data.usedParts?.length) {
      doc.fontSize(14).text('Pièces utilisées', { underline: true });
      data.usedParts.forEach(part => {
        doc.fontSize(11).text(`• ${part.name} (${part.quantity || 1} x ${part.unitCost || 0} €)`);
      });
      doc.moveDown();
    }

    doc.fontSize(14).text('Coûts', { underline: true });
    doc.fontSize(11).text(`Pièces: ${data.partsCost} €`);
    doc.text(`Main d'œuvre: ${data.laborCost} € (${data.laborDurationHours || 0} h)`);
    doc.text(`Total: ${data.totalCost} €`);
    if (data.workshopComment) {
      doc.moveDown();
      doc.fontSize(14).text('Commentaire atelier', { underline: true });
      doc.fontSize(11).text(data.workshopComment);
    }

    if (data.statusHistory?.length) {
      doc.moveDown();
      doc.fontSize(14).text('Historique', { underline: true });
      data.statusHistory.forEach(entry => {
        const entryLabel = STATUS_LABELS[entry.status] || entry.status;
        doc.fontSize(11).text(`• ${entryLabel} (${new Date(entry.date).toLocaleString()}) par ${entry.updatedBy}`);
      });
    }
  }

  doc.end();
}

// GET all tickets with optional filters
router.get('/', async (req, res) => {
  try {
    const { status, clientId, technicianId } = req.query;
    const filter = {};

    if (status) {
      if (!WORKFLOW_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid status filter' });
      }
      filter.status = status;
    }
    if (clientId) filter.clientId = clientId;
    if (technicianId) filter.assignedTechnician = technicianId;

    const tickets = await Ticket.find(filter)
      .populate(POPULATE_FIELDS)
      .sort({ createdAt: -1 });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Technician task list
router.get('/technician/:technicianId/tasks', async (req, res) => {
  try {
    const { technicianId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(technicianId)) {
      return res.status(400).json({ message: 'Invalid technician id' });
    }
    const tickets = await Ticket.find({
      assignedTechnician: technicianId,
      status: { $ne: 'RENDU' }
    })
      .populate(POPULATE_FIELDS)
      .sort({ updatedAt: -1 });
    res.json({ technicianId, count: tickets.length, tickets });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Generate PDF fiche
router.get('/:id/pdf', async (req, res) => {
  try {
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    streamTicketPdf(ticket, res, { type: 'ticket' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Generate PDF label
router.get('/:id/label', async (req, res) => {
  try {
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    streamTicketPdf(ticket, res, { type: 'label' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET single ticket by ID
router.get('/:id', async (req, res) => {
  try {
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    res.json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create new ticket
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    const performedBy = payload.updatedBy || 'System';

    if (payload.status && !WORKFLOW_STATUSES.includes(payload.status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    payload.notes = normalizeNotes(payload.notes);
    payload.usedParts = sanitizeUsedParts(payload.usedParts);
    if (payload.depositDate) payload.depositDate = parseDate(payload.depositDate);
    if (payload.estimatedReturnDate) payload.estimatedReturnDate = parseDate(payload.estimatedReturnDate);

    const ticket = new Ticket(payload);
    if (!ticket.statusHistory.length) {
      addStatusHistoryEntry(ticket, ticket.status, performedBy, 'Création du ticket');
    }
    recordActivity(ticket, 'CREATE', 'ticket', null, { status: ticket.status }, performedBy);

    const savedTicket = await ticket.save();
    const populated = await Ticket.findById(savedTicket._id).populate(POPULATE_FIELDS);
    res.status(201).json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT update ticket
router.put('/:id', async (req, res) => {
  try {
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const updates = { ...req.body };
    const performedBy = updates.updatedBy || 'System';

    if (updates.status && !WORKFLOW_STATUSES.includes(updates.status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    if (updates.status && updates.status !== ticket.status) {
      const previousStatus = ticket.status;
      addStatusHistoryEntry(ticket, updates.status, performedBy, updates.statusNote);
      recordActivity(ticket, 'STATUS_CHANGE', 'status', previousStatus, updates.status, performedBy);
      ticket.status = updates.status;
      if (previousStatus === 'RENDU' && ticket.status !== 'RENDU') {
        resetReadyNotification(ticket);
      }
    }

    if (updates.depositDate) {
      const date = parseDate(updates.depositDate);
      if (date) {
        recordActivity(ticket, 'FIELD_UPDATE', 'depositDate', ticket.depositDate, date, performedBy);
        ticket.depositDate = date;
      }
    }
    if (updates.estimatedReturnDate) {
      const date = parseDate(updates.estimatedReturnDate);
      if (date) {
        recordActivity(ticket, 'FIELD_UPDATE', 'estimatedReturnDate', ticket.estimatedReturnDate, date, performedBy);
        ticket.estimatedReturnDate = date;
      }
    }

    if (updates.usedParts) {
      const normalized = sanitizeUsedParts(updates.usedParts);
      recordActivity(ticket, 'FIELD_UPDATE', 'usedParts', ticket.usedParts, normalized, performedBy);
      ticket.usedParts = normalized;
    }

    if (updates.notes) {
      const normalized = normalizeNotes(updates.notes);
      recordActivity(ticket, 'FIELD_UPDATE', 'notes', ticket.notes, normalized, performedBy);
      ticket.notes = normalized;
    }

    const simpleFields = ['clientName', 'clientEmail', 'clientPhone', 'clientAddress', 'deviceBrand', 'deviceModel', 'deviceName', 'deviceType', 'deviceSerial', 'issueDescription', 'finalDiagnosis', 'laborDurationHours', 'laborCost', 'partsCost', 'workshopComment'];
    simpleFields.forEach(field => {
      if (updates[field] !== undefined && updates[field] !== ticket[field]) {
        recordActivity(ticket, 'FIELD_UPDATE', field, ticket[field], updates[field], performedBy);
        ticket[field] = updates[field];
      }
    });

    if (updates.serialNumber !== undefined && updates.serialNumber !== ticket.deviceSerial) {
      recordActivity(ticket, 'FIELD_UPDATE', 'deviceSerial', ticket.deviceSerial, updates.serialNumber, performedBy);
      ticket.deviceSerial = updates.serialNumber;
    }

    if (ticket.status === 'RENDU') {
      await maybeSendReadyNotification(ticket, performedBy);
    }

    const updatedTicket = await ticket.save();
    const populated = await Ticket.findById(updatedTicket._id).populate(POPULATE_FIELDS);
    res.json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PATCH status only
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, note, updatedBy } = req.body;
    if (!status || !WORKFLOW_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    if (ticket.status === status) {
      return res.json(ticket);
    }
    const previousStatus = ticket.status;
    addStatusHistoryEntry(ticket, status, updatedBy, note);
    recordActivity(ticket, 'STATUS_CHANGE', 'status', previousStatus, status, updatedBy || 'System');
    ticket.status = status;
    if (previousStatus === 'RENDU' && ticket.status !== 'RENDU') {
      resetReadyNotification(ticket);
    }
    if (ticket.status === 'RENDU') {
      await maybeSendReadyNotification(ticket, updatedBy);
    }
    const updatedTicket = await ticket.save();
    const populated = await Ticket.findById(updatedTicket._id).populate(POPULATE_FIELDS);
    res.json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Assign technician and notify
router.post('/:id/assign-technician', async (req, res) => {
  try {
    const { technicianId, technicianName, technicianEmail, updatedBy } = req.body;
    if (!technicianId) {
      return res.status(400).json({ message: 'technicianId is required' });
    }
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    recordActivity(ticket, 'TECH_ASSIGNMENT', 'assignedTechnician', ticket.assignedTechnician, technicianId, updatedBy || 'System');
    ticket.assignedTechnician = technicianId;
    ticket.technicianName = technicianName;
    ticket.technicianEmail = technicianEmail;
    addNotification(ticket, `Nouveau ticket assigné (${ticket.id})`, technicianId);

    const updatedTicket = await ticket.save();
    const populated = await Ticket.findById(updatedTicket._id).populate(POPULATE_FIELDS);
    res.json(populated);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE ticket
router.delete('/:id', async (req, res) => {
  try {
    const ticket = await findTicket(req.params.id);
    if (!ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    await Ticket.findByIdAndDelete(ticket._id);
    res.json({ message: 'Ticket deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

