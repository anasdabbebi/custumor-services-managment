const express = require('express');
const router = express.Router();
const Deposit = require('../models/Deposit');

// GET all deposits
router.get('/', async (req, res) => {
  try {
    const { status, ticketId } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (ticketId) filter.ticketId = ticketId;
    
    const deposits = await Deposit.find(filter)
      .populate('ticketId', 'id deviceName deviceType')
      .sort({ createdAt: -1 });
    res.json(deposits);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET single deposit by ID
router.get('/:id', async (req, res) => {
  try {
    // Try to find by custom id first, then by MongoDB _id
    let deposit = await Deposit.findOne({ id: req.params.id })
      .populate('ticketId');
    if (!deposit) {
      deposit = await Deposit.findById(req.params.id)
        .populate('ticketId');
    }
    if (!deposit) {
      return res.status(404).json({ message: 'Deposit not found' });
    }
    res.json(deposit);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create new deposit
router.post('/', async (req, res) => {
  try {
    const deposit = new Deposit(req.body);
    const savedDeposit = await deposit.save();
    res.status(201).json(savedDeposit);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT update deposit
router.put('/:id', async (req, res) => {
  try {
    // Try to find by custom id first, then by MongoDB _id
    let deposit = await Deposit.findOne({ id: req.params.id });
    if (!deposit) {
      deposit = await Deposit.findById(req.params.id);
    }
    if (!deposit) {
      return res.status(404).json({ message: 'Deposit not found' });
    }
    Object.assign(deposit, req.body);
    const updatedDeposit = await deposit.save();
    res.json(updatedDeposit);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE deposit
router.delete('/:id', async (req, res) => {
  try {
    // Try to find by custom id first, then by MongoDB _id
    let deposit = await Deposit.findOne({ id: req.params.id });
    if (!deposit) {
      deposit = await Deposit.findById(req.params.id);
    }
    if (!deposit) {
      return res.status(404).json({ message: 'Deposit not found' });
    }
    await Deposit.findByIdAndDelete(deposit._id);
    res.json({ message: 'Deposit deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

