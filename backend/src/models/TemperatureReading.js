import mongoose from 'mongoose';

const temperatureReadingSchema = new mongoose.Schema(
  {
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: [true, 'Shipment reference is required'],
      index: true,
    },

    temperature: {
      type: Number,
      required: [true, 'Temperature value is required'],
      validate: {
        validator: Number.isFinite,
        message: 'Temperature must be a finite number',
      },
    },

    recordedAt: {
      type: Date,
      required: [true, 'recordedAt timestamp is required'],
      default: Date.now,
    },

    sensorId: {
      type: String,
      required: [true, 'sensorId is required'],
      trim: true,
      maxlength: [100, 'sensorId cannot exceed 100 characters'],
    },

    isUnsafe: {
      type: Boolean,
      required: true,
      default: false,
    },

    alertStatus: {
      type: String,
      enum: ['NORMAL', 'EXCURSION_LOW', 'EXCURSION_HIGH'],
      required: true,
      default: 'NORMAL',
    },
  },
  { timestamps: true }
);

// Speeds up chronological reading history lookups per shipment
temperatureReadingSchema.index({ shipment: 1, recordedAt: -1 });

const TemperatureReading = mongoose.model(
  'TemperatureReading',
  temperatureReadingSchema
);

export default TemperatureReading;
