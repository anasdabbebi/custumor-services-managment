const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Client = require('../models/Client');
const Ticket = require('../models/Ticket');

const findClientByIdentifier = async (identifier) => {
  let client = await Client.findOne({ id: identifier });
  if (!client && mongoose.Types.ObjectId.isValid(identifier)) {
    client = await Client.findById(identifier);
  }
  return client;
};

const sanitizeDevices = (devices = []) => {
  if (!Array.isArray(devices)) {
    return [];
  }

  return devices
    .filter(device => device && Object.values(device).some(Boolean))
    .map(device => ({
      label: device.label?.trim(),
      type: device.type?.trim(),
      brand: device.brand?.trim(),
      model: device.model?.trim(),
      serialNumber: device.serialNumber?.trim(),
      notes: device.notes?.trim(),
      lastServiceDate: device.lastServiceDate || undefined
    }));
};

/* ----------------------------------
   GET ALL CLIENTS
---------------------------------- */
router.get('/', async (req, res) => {
  try {
    const clients = await Client.find().sort({ createdAt: -1 });
    res.json(clients);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/* ----------------------------------
   ADVANCED SEARCH
---------------------------------- */
router.get('/search/advanced', async (req, res) => {
  try {
    const {
      term,
      clientType,
      phone,
      device,
      serialNumber,
      status
    } = req.query;

    const filters = [];

    if (term) {
      const regex = new RegExp(term, 'i');
      filters.push({
        $or: [
          { name: regex },
          { email: regex },
          { companyName: regex },
          { contactName: regex },
          { address: regex }
        ]
      });
    }

    if (clientType) {
      filters.push({ clientType });
    }

    if (phone) {
      const regex = new RegExp(phone, 'i');
      filters.push({ $or: [{ phone: regex }, { secondaryPhone: regex }] });
    }

    if (device) {
      const regex = new RegExp(device, 'i');
      filters.push({ 'devices.type': regex });
    }

    if (serialNumber) {
      const regex = new RegExp(serialNumber, 'i');
      filters.push({ 'devices.serialNumber': regex });
    }

    if (status || device || serialNumber) {
      const ticketQuery = {};
      if (device) {
        ticketQuery.deviceType = new RegExp(device, 'i');
      }
      if (serialNumber) {
        ticketQuery.deviceSerial = new RegExp(serialNumber, 'i');
      }
      if (status) {
        ticketQuery.status = status;
      }

      if (Object.keys(ticketQuery).length > 0) {
        const ticketClientIds = await Ticket.distinct('clientId', ticketQuery);
        if (ticketClientIds.length === 0) {
          return res.json([]);
        }
        filters.push({ _id: { $in: ticketClientIds } });
      }
    }

    const query = filters.length ? { $and: filters } : {};
    const clients = await Client.find(query).sort({ createdAt: -1 });
    res.json(clients);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

/* ----------------------------------
   CLIENT DETAILS + HISTORY
---------------------------------- */
router.get('/:id/details', async (req, res) => {
  try {
    const client = await findClientByIdentifier(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    const history = await Ticket.find({ clientId: client._id }).sort({ createdAt: -1 });
    const activeTickets = history.filter(ticket => !['Completed', 'Irreparable'].includes(ticket.status));
    const formattedHistory = history.map(ticket => ({
      id: ticket.id,
      status: ticket.status,
      deviceName: ticket.deviceName,
      deviceType: ticket.deviceType,
      deviceSerial: ticket.deviceSerial,
      issueDescription: ticket.issueDescription,
      depositDate: ticket.depositDate,
      estimatedReturnDate: ticket.estimatedReturnDate,
      lastUpdate: ticket.updatedAt,
      laborDurationHours: ticket.laborDurationHours || 0,
      laborCost: ticket.laborCost || 0,
      partsCost: ticket.partsCost || 0,
      totalCost: ticket.totalCost || 0
    }));

    const totalLaborHours = history.reduce((sum, ticket) => sum + (ticket.laborDurationHours || 0), 0);
    const totalLaborCost = history.reduce((sum, ticket) => sum + (ticket.laborCost || 0), 0);
    const totalPartsCost = history.reduce((sum, ticket) => sum + (ticket.partsCost || 0), 0);
    const totalRevenue = history.reduce((sum, ticket) => sum + (ticket.totalCost || 0), 0);

    const metrics = {
      totalTickets: history.length,
      activeTickets: activeTickets.length,
      lastTicketDate: history[0]?.createdAt || null,
      totalLaborHours: Number(totalLaborHours.toFixed(1)),
      totalLaborCost: Number(totalLaborCost.toFixed(2)),
      totalPartsCost: Number(totalPartsCost.toFixed(2)),
      totalRevenue: Number(totalRevenue.toFixed(2))
    };

    res.json({
      success: true,
      data: client,
      history: formattedHistory,
      metrics
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


/* ----------------------------------
   GET CLIENT BY ID
---------------------------------- */
router.get('/:id', async (req, res) => {
  try {
    const client = await findClientByIdentifier(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    res.json(client);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});


/* ----------------------------------
   CREATE NEW CLIENT
---------------------------------- */
router.post('/', async (req, res) => {
  try {
    console.log('📩 Received client body:', req.body);

    // Validate required fields
    const requiredFields = ['name', 'email', 'phone', 'address', 'clientType'];
    const missingFields = requiredFields.filter(
      field => !req.body[field] || req.body[field].toString().trim() === ''
    );

    if (req.body.clientType === 'COMPANY' && !req.body.companyName) {
      missingFields.push('companyName');
    }

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields',
        missingFields
      });
    }

    // Check duplicate email
    const normalizedEmail = req.body.email.toLowerCase().trim();
    const existingEmail = await Client.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: 'Email already exists'
      });
    }

    const payload = {
      name: req.body.name.trim(),
      email: normalizedEmail,
      phone: req.body.phone.trim(),
      secondaryPhone: req.body.secondaryPhone?.trim() || undefined,
      address: req.body.address.trim(),
      clientType: req.body.clientType,
      companyName: req.body.clientType === 'COMPANY' ? req.body.companyName?.trim() : undefined,
      contactName: req.body.contactName?.trim() || req.body.name.trim(),
      notes: req.body.notes?.trim(),
      devices: sanitizeDevices(req.body.devices)
    };

    const client = new Client(payload);
    const savedClient = await client.save();

    console.log('✅ Client saved:', savedClient.id);

    return res.status(201).json({
      success: true,
      message: 'Client created successfully',
      data: savedClient
    });
  } catch (error) {
    console.error('❌ Error creating client:', error);

    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate field',
        duplicateField: Object.keys(error.keyPattern)[0]
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create client',
      error: error.message
    });
  }
});


/* ----------------------------------
   UPDATE CLIENT
---------------------------------- */
router.put('/:id', async (req, res) => {
  try {
    const client = await findClientByIdentifier(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    if (req.body.email && req.body.email.toLowerCase().trim() !== client.email) {
      const normalizedEmail = req.body.email.toLowerCase().trim();
      const existingEmail = await Client.findOne({ email: normalizedEmail, _id: { $ne: client._id } });
      if (existingEmail) {
        return res.status(400).json({ success: false, message: 'Email already exists' });
      }
      client.email = normalizedEmail;
    }

    const fieldsToTrim = ['name', 'address', 'contactName', 'companyName', 'notes'];
    fieldsToTrim.forEach(field => {
      if (typeof req.body[field] !== 'undefined') {
        client[field] = req.body[field]?.trim() || undefined;
      }
    });

    if (req.body.phone) {
      client.phone = req.body.phone.trim();
    }

    if (typeof req.body.secondaryPhone !== 'undefined') {
      client.secondaryPhone = req.body.secondaryPhone?.trim() || undefined;
    }

    if (req.body.clientType) {
      client.clientType = req.body.clientType;
      if (req.body.clientType !== 'COMPANY') {
        client.companyName = undefined;
      } else if (req.body.companyName) {
        client.companyName = req.body.companyName.trim();
      }
    }

    if (req.body.devices) {
      client.devices = sanitizeDevices(req.body.devices);
    }

    const updatedClient = await client.save();

    res.json({
      success: true,
      message: 'Client updated',
      data: updatedClient
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});


/* ----------------------------------
   DELETE CLIENT
---------------------------------- */
router.delete('/:id', async (req, res) => {
  try {
    const client = await findClientByIdentifier(req.params.id);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client not found' });
    }

    await Client.findByIdAndDelete(client._id);

    res.json({ success: true, message: 'Client deleted successfully' });

  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
