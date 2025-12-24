const express = require('express');
const router = express.Router();
const User = require('../models/User');

const ROLE_PERMISSIONS = {
  ADMIN: [
    'manage_users',
    'view_dashboard',
    'view_statistics',
    'view_urgent_tickets',
    'configure_system'
  ],
  RSC: [
    'manage_clients',
    'manage_tickets',
    'create_tickets',
    'view_tickets',
    'update_ticket_status',
    'manage_deposits',
    'create_deposits',
    'view_dashboard',
    'view_urgent_tickets'
  ],
  RESP: [
    'manage_clients',
    'manage_tickets',
    'create_tickets',
    'view_tickets',
    'update_ticket_status',
    'manage_deposits',
    'create_deposits',
    'manage_invoices',
    'view_revenue',
    'view_dashboard',
    'view_statistics',
    'view_urgent_tickets'
  ],
  TECH: [
    'view_tickets',
    'update_ticket_status',
    'view_dashboard',
    'view_urgent_tickets'
  ]
};

const normalizeRole = (role = 'RSC') => role.toString().trim().toUpperCase();

const resolvePermissions = (role, permissions = []) => {
  const allowed = ROLE_PERMISSIONS[role] || [];
  const allowedSet = new Set(allowed);
  if (!allowedSet.size) {
    return [];
  }
  if (!Array.isArray(permissions) || !permissions.length) {
    return [...allowed];
  }
  return permissions.filter(permission => allowedSet.has(permission));
};

const sanitizeUser = (user) => {
  if (!user) return null;
  const plain = user.toObject ? user.toObject() : user;
  const { _id, password, __v, ...rest } = plain;
  const sanitized = {
    ...rest,
    id: _id ? _id.toString() : rest.id,
    _id: _id || rest._id || rest.id
  };
  sanitized.role = normalizeRole(sanitized.role);
  sanitized.permissions = resolvePermissions(sanitized.role, sanitized.permissions);
  return sanitized;
};

// GET all users
router.get('/', async (req, res) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users.map(sanitizeUser));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET single user by ID
router.get('/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(sanitizeUser(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST create new user
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    payload.role = normalizeRole(payload.role);
    payload.username = (payload.username || payload.email?.split('@')[0] || '')
      .toString()
      .trim()
      .toLowerCase();
    payload.permissions = resolvePermissions(payload.role, payload.permissions);

    const user = new User(payload);
    const savedUser = await user.save();
    res.status(201).json(sanitizeUser(savedUser));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// POST login
router.post('/login', async (req, res) => {
  try {
    const { identifier, username, email, password } = req.body;
    const loginIdentifier = identifier || username || email;
    if (!loginIdentifier || !password) {
      return res.status(400).json({ message: 'Identifier and password are required' });
    }

    const normalizedIdentifier = loginIdentifier.toString().trim().toLowerCase();
    const user = await User.findOne({
      $or: [
        { email: normalizedIdentifier },
        { username: normalizedIdentifier }
      ]
    });

    if (!user || user.password !== password) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    res.json(sanitizeUser(user));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT update user
router.put('/:id', async (req, res) => {
  try {
    const updates = { ...req.body };
    if (updates.username) {
      updates.username = updates.username.toString().trim().toLowerCase();
    }
    if (updates.role) {
      updates.role = normalizeRole(updates.role);
      if (!updates.permissions) {
        updates.permissions = resolvePermissions(updates.role);
      }
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(sanitizeUser(user));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE user
router.delete('/:id', async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

