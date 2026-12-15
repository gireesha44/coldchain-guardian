import { useState } from 'react';

const EMPTY_FORM = {
  shipmentId: '',
  medicineName: '',
  origin: '',
  destination: '',
  status: 'IN_TRANSIT',
  temperatureMin: '2',
  temperatureMax: '8',
  expectedDelivery: '',
};

function toDateTimeLocalValue(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function buildInitialForm(initialShipment) {
  if (!initialShipment) {
    return EMPTY_FORM;
  }
  return {
    shipmentId: initialShipment.shipmentId || '',
    medicineName: initialShipment.medicineName || '',
    origin: initialShipment.origin || '',
    destination: initialShipment.destination || '',
    status: initialShipment.status || 'CREATED',
    temperatureMin: String(initialShipment.temperatureMin ?? '2'),
    temperatureMax: String(initialShipment.temperatureMax ?? '8'),
    expectedDelivery: toDateTimeLocalValue(initialShipment.expectedDelivery),
  };
}

export function CreateShipmentModal({
  isOpen,
  initialShipment,
  onClose,
  onSubmit,
  submitting,
  apiError,
}) {
  const [form, setForm] = useState(() => buildInitialForm(initialShipment));
  const [validationError, setValidationError] = useState('');

  if (!isOpen) {
    return null;
  }

  const isEditing = Boolean(initialShipment?._id);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setValidationError('');

    const minTemp = Number(form.temperatureMin);
    const maxTemp = Number(form.temperatureMax);

    if (
      !form.shipmentId.trim() ||
      !form.medicineName.trim() ||
      !form.origin.trim() ||
      !form.destination.trim() ||
      !form.expectedDelivery
    ) {
      setValidationError('Please complete all required shipment fields.');
      return;
    }

    if (!Number.isFinite(minTemp) || !Number.isFinite(maxTemp)) {
      setValidationError('Minimum and maximum temperatures must be valid numbers.');
      return;
    }

    if (minTemp > maxTemp) {
      setValidationError('Minimum temperature cannot exceed maximum temperature.');
      return;
    }

    const ok = await onSubmit(
      {
        shipmentId: form.shipmentId.trim(),
        medicineName: form.medicineName.trim(),
        origin: form.origin.trim(),
        destination: form.destination.trim(),
        status: form.status,
        temperatureMin: minTemp,
        temperatureMax: maxTemp,
        expectedDelivery: new Date(form.expectedDelivery).toISOString(),
      },
      initialShipment?._id || null
    );

    if (ok) {
      setForm(EMPTY_FORM);
      onClose();
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-shipment-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="create-shipment-title">
            {isEditing ? `Edit Shipment · ${initialShipment.shipmentId}` : 'Create New Shipment'}
          </h2>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-grid">
            <label>
              <span>Shipment ID</span>
              <input
                type="text"
                placeholder="SHP-2045"
                value={form.shipmentId}
                onChange={(e) => updateField('shipmentId', e.target.value)}
              />
            </label>

            <label>
              <span>Medicine Name</span>
              <input
                type="text"
                placeholder="Insulin Glargine"
                value={form.medicineName}
                onChange={(e) => updateField('medicineName', e.target.value)}
              />
            </label>

            <label>
              <span>Origin</span>
              <input
                type="text"
                placeholder="Hyderabad"
                value={form.origin}
                onChange={(e) => updateField('origin', e.target.value)}
              />
            </label>

            <label>
              <span>Destination</span>
              <input
                type="text"
                placeholder="Bengaluru"
                value={form.destination}
                onChange={(e) => updateField('destination', e.target.value)}
              />
            </label>

            <label>
              <span>Min Temp (°C)</span>
              <input
                type="number"
                step="0.1"
                value={form.temperatureMin}
                onChange={(e) => updateField('temperatureMin', e.target.value)}
              />
            </label>

            <label>
              <span>Max Temp (°C)</span>
              <input
                type="number"
                step="0.1"
                value={form.temperatureMax}
                onChange={(e) => updateField('temperatureMax', e.target.value)}
              />
            </label>

            <label>
              <span>Status</span>
              <select
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
              >
                <option value="CREATED">Created</option>
                <option value="IN_TRANSIT">In Transit</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </label>

            <label>
              <span>Expected Delivery</span>
              <input
                type="datetime-local"
                value={form.expectedDelivery}
                onChange={(e) => updateField('expectedDelivery', e.target.value)}
              />
            </label>
          </div>

          {(validationError || apiError) && (
            <p className="inline-error" role="alert">
              {validationError || apiError}
            </p>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting
                ? isEditing
                  ? 'Saving...'
                  : 'Creating...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Shipment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
