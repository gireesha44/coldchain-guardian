
import mongoose from 'mongoose';

const shipmentSchema = new mongoose.Schema(
  {
    shipmentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    medicineName: {
      type: String,
      required: true,
      trim: true,
    },

    origin: {
      type: String,
      required: true,
      trim: true,
    },

    destination: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ['CREATED', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
      default: 'CREATED',
    },

    temperatureMin: {
      type: Number,
      required: true,
    },

    temperatureMax: {
      type: Number,
      required: true,
    },

    currentTemperature: {
      type: Number,
      default: null,
    },

    expectedDelivery: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

const Shipment = mongoose.model('Shipment', shipmentSchema);

export default Shipment;
