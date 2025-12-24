const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  label: {
    type: String,
    trim: true
  },
  type: {
    type: String,
    trim: true
  },
  brand: {
    type: String,
    trim: true
  },
  model: {
    type: String,
    trim: true
  },
  serialNumber: {
    type: String,
    trim: true
  },
  notes: {
    type: String,
    trim: true
  },
  lastServiceDate: {
    type: Date
  }
}, { _id: false });

const clientSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  clientType: {
    type: String,
    enum: ['INDIVIDUAL', 'COMPANY'],
    default: 'INDIVIDUAL'
  },
  companyName: {
    type: String,
    trim: true
  },
  contactName: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  secondaryPhone: {
    type: String,
    trim: true
  },
  address: {
    type: String,
    required: true,
    trim: true
  },
  notes: {
    type: String,
    trim: true
  },
  devices: {
    type: [deviceSchema],
    default: []
  },
  ticketCount: {
    type: Number,
    default: 0
  },
  lastTicketDate: {
    type: Date
  }
}, {
  timestamps: true
});

// Generate custom ID before saving
clientSchema.pre('save', async function() {
  if (this.isNew && !this.id) {
    const count = await mongoose.model('Client').countDocuments();
    this.id = `CLI-${String(count + 1).padStart(3, '0')}`;
  }
});


module.exports = mongoose.model('Client', clientSchema);

