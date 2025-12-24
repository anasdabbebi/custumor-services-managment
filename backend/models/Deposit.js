const mongoose = require('mongoose');

const depositSchema = new mongoose.Schema({
  id: {
    type: String,
    unique: true
  },
  ticketId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Ticket',
    required: true
  },
  clientName: {
    type: String,
    required: true,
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
  depositDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  status: {
    type: String,
    required: true,
    enum: ['Pending', 'In Progress', 'Completed'],
    default: 'Pending'
  }
}, {
  timestamps: true
});

// Generate custom ID before saving
// Generate custom ID before saving
depositSchema.pre('save', async function() {
  if (this.isNew && !this.id) {
    const count = await mongoose.model('Deposit').countDocuments();
    this.id = `DEP-${String(count + 1).padStart(3, '0')}`;
  }
});



module.exports = mongoose.model('Deposit', depositSchema);

