const mongoose = require('mongoose');

const WORKFLOW_STATUSES = ['DEPOSE', 'EN_COURS', 'TERMINE', 'RENDU', 'IRREPARABLE', 'PIECE_INTRUVABLE'];

const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    required: true,
    enum: WORKFLOW_STATUSES
  },
  date: {
    type: Date,
    default: Date.now
  },
  updatedBy: {
    type: String,
    required: true
  },
  note: {
    type: String,
    trim: true
  }
}, { _id: false });

const usedPartSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  partNumber: {
    type: String,
    trim: true
  },
  quantity: {
    type: Number,
    default: 1,
    min: 0
  },
  unitCost: {
    type: Number,
    default: 0,
    min: 0
  }
}, { _id: false });

const notificationSchema = new mongoose.Schema({
  message: {
    type: String,
    required: true,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  createdFor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  read: {
    type: Boolean,
    default: false
  }
}, { _id: false });

const activityEntrySchema = new mongoose.Schema({
  action: {
    type: String,
    required: true
  },
  field: {
    type: String,
    trim: true
  },
  oldValue: mongoose.Schema.Types.Mixed,
  newValue: mongoose.Schema.Types.Mixed,
  performedBy: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, { _id: false });

const ticketSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  clientName: {
    type: String,
    required: true,
    trim: true
  },
  clientEmail: {
    type: String,
    required: true,
    trim: true
  },
  clientPhone: {
    type: String,
    required: true,
    trim: true
  },
  clientAddress: {
    type: String,
    trim: true
  },
  deviceBrand: {
    type: String,
    trim: true
  },
  deviceModel: {
    type: String,
    trim: true
  },
  deviceName: {
    type: String,
    required: true,
    trim: true
  },
  deviceType: {
    type: String,
    required: true,
    trim: true
  },
  deviceSerial: {
    type: String,
    trim: true,
    alias: 'serialNumber'
  },
  issueDescription: {
    type: String,
    required: true,
    trim: true
  },
  finalDiagnosis: {
    type: String,
    trim: true
  },
  status: {
    type: String,
    required: true,
    enum: WORKFLOW_STATUSES,
    default: 'DEPOSE'
  },
  estimatedReturnDate: {
    type: Date,
    required: true
  },
  depositDate: {
    type: Date,
    required: true
  },
  usedParts: {
    type: [usedPartSchema],
    default: []
  },
  laborDurationHours: {
    type: Number,
    default: 0,
    min: 0
  },
  partsCost: {
    type: Number,
    default: 0,
    min: 0
  },
  laborCost: {
    type: Number,
    default: 0,
    min: 0
  },
  totalCost: {
    type: Number,
    default: 0,
    min: 0
  },
  workshopComment: {
    type: String,
    trim: true
  },
  notes: [{
    type: String,
    trim: true
  }],
  assignedTechnician: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  technicianName: {
    type: String,
    trim: true
  },
  technicianEmail: {
    type: String,
    trim: true
  },
  statusHistory: {
    type: [statusHistorySchema],
    default: []
  },
  activityLog: {
    type: [activityEntrySchema],
    default: []
  },
  notifications: {
    type: [notificationSchema],
    default: []
  },
  readyNotificationSentAt: {
    type: Date
  },
  readyNotificationStatus: {
    type: String,
    enum: ['PENDING', 'SENT', 'FAILED'],
    default: 'PENDING'
  },
  readyNotificationChannel: {
    type: String,
    default: 'EMAIL'
  },
  readyNotificationError: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

function recalculateTotals(ticket) {
  const partsTotal = (ticket.usedParts || []).reduce((sum, part) => {
    const quantity = part.quantity || 0;
    const unitCost = part.unitCost || 0;
    return sum + quantity * unitCost;
  }, 0);
  ticket.partsCost = partsTotal || ticket.partsCost || 0;
  const laborCost = Number(ticket.laborCost) || 0;
  ticket.totalCost = Number(((ticket.partsCost || 0) + laborCost).toFixed(2));
}

ticketSchema.pre('save', async function() {
  if (this.isNew && !this.id) {
    const count = await mongoose.model('Ticket').countDocuments();
    this.id = `TKT-${String(count + 1).padStart(8, '0')}`;
  }
  recalculateTotals(this);
});

module.exports = mongoose.model('Ticket', ticketSchema);
module.exports.WORKFLOW_STATUSES = WORKFLOW_STATUSES;

