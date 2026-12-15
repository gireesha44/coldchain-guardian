import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: [true, 'Shipment reference is required'],
      index: true,
    },

    temperatureReading: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TemperatureReading',
      required: [true, 'Temperature reading reference is required'],
    },

    alertType: {
      type: String,
      enum: ['HIGH_TEMPERATURE', 'LOW_TEMPERATURE'],
      required: [true, 'alertType is required'],
    },

    severity: {
      type: String,
      enum: ['WARNING', 'CRITICAL'],
      required: [true, 'severity is required'],
    },

    message: {
      type: String,
      required: [true, 'Alert message is required'],
      trim: true,
    },

    observedTemperature: {
      type: Number,
      required: [true, 'observedTemperature is required'],
      validate: {
        validator: Number.isFinite,
        message: 'observedTemperature must be a finite number',
      },
    },

    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'],
      required: true,
      default: 'OPEN',
      index: true,
    },

    acknowledgedAt: {
      type: Date,
      default: null,
    },

    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate OPEN alerts for the same shipment and alert type at the DB level
alertSchema.index(
  { shipment: 1, alertType: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'OPEN' },
  }
);

const Alert = mongoose.model('Alert', alertSchema);

export default Alert;
