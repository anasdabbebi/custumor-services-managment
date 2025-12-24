const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true,
    trim: true
  },
  quantity: {
    type: Number,
    required: true,
    default: 1,
    min: 0
  },
  unitPrice: {
    type: Number,
    required: true,
    min: 0
  },
  total: {
    type: Number,
    required: true,
    min: 0
  }
}, { _id: false });

const invoiceSchema = new mongoose.Schema({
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
  clientEmail: {
    type: String,
    trim: true
  },
  clientPhone: {
    type: String,
    trim: true
  },
  clientAddress: {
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
    trim: true
  },
  currency: {
    type: String,
    required: true,
    default: 'TND'
  },
  invoiceDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  dueDate: {
    type: Date,
    required: true,
    default: () => {
      const base = new Date();
      base.setDate(base.getDate() + 15);
      return base;
    }
  },
  items: [invoiceItemSchema],
  subtotal: {
    type: Number,
    required: true,
    default: 0
  },
  vatRate: {
    type: Number,
    required: true,
    min: 0,
    default: () => Number(process.env.DEFAULT_VAT_RATE ?? 0.19)
  },
  tax: {
    type: Number,
    required: true,
    default: 0
  },
  total: {
    type: Number,
    required: true,
    default: 0
  },
  status: {
    type: String,
    enum: ['DRAFT', 'ISSUED', 'PAID'],
    required: true,
    default: 'DRAFT'
  },
  paymentStatus: {
    type: String,
    required: true,
    enum: ['Paid', 'Pending'],
    default: 'Pending'
  },
  paidDate: {
    type: Date
  },
  emailedAt: {
    type: Date
  },
  emailedTo: {
    type: String,
    trim: true
  }
}, {
  timestamps: true
});

// Generate custom ID before saving
invoiceSchema.pre('save', async function() {
  if (this.isNew && !this.id) {
    const count = await mongoose.model('Invoice').countDocuments();
    this.id = `INV-${String(count + 1).padStart(8, '0')}`;
  }
 
});

// Normalize items / totals before saving
invoiceSchema.pre('save', function(next) {
  if (Array.isArray(this.items)) {
    this.items = this.items.map(item => {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      return {
        ...item,
        quantity,
        unitPrice,
        total: Number((quantity * unitPrice).toFixed(3))
      };
    });
  }

  const subtotal = Array.isArray(this.items)
    ? this.items.reduce((sum, item) => sum + (item.total || 0), 0)
    : 0;
  this.subtotal = Number(subtotal.toFixed(3));
  const vatRate = typeof this.vatRate === 'number' ? this.vatRate : Number(process.env.DEFAULT_VAT_RATE ?? 0.19);
  this.vatRate = vatRate;
  this.tax = Number((this.subtotal * vatRate).toFixed(3));
  this.total = Number((this.subtotal + this.tax).toFixed(3));
  this.paymentStatus = this.status === 'PAID' ? 'Paid' : 'Pending';
  if (this.status !== 'PAID') {
    this.paidDate = undefined;
  } else if (!this.paidDate) {
    this.paidDate = new Date();
  }
  next();
});

module.exports = mongoose.model('Invoice', invoiceSchema);

