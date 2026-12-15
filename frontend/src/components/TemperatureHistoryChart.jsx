import { useState } from 'react';
import {
  formatDateTime,
  formatShortTime,
  formatTemperature,
  getTemperatureStatus,
} from '../utils/temperature';

const SVG_WIDTH = 680;
const SVG_HEIGHT = 250;
const PADDING = { top: 20, right: 24, bottom: 38, left: 48 };

function buildChartGeometry(readings, temperatureMin, temperatureMax) {
  const chronological = [...readings].reverse();
  const temps = chronological.map((item) => item.temperature);
  const rawMin = Math.min(temperatureMin, ...temps);
  const rawMax = Math.max(temperatureMax, ...temps);
  const span = Math.max(rawMax - rawMin, 4);
  const yMin = Math.floor(rawMin - span * 0.15);
  const yMax = Math.ceil(rawMax + span * 0.15);

  const plotWidth = SVG_WIDTH - PADDING.left - PADDING.right;
  const plotHeight = SVG_HEIGHT - PADDING.top - PADDING.bottom;

  const toY = (temp) =>
    PADDING.top + ((yMax - temp) / (yMax - yMin || 1)) * plotHeight;

  const toX = (index, total) => {
    if (total <= 1) {
      return PADDING.left + plotWidth / 2;
    }
    return PADDING.left + (index / (total - 1)) * plotWidth;
  };

  const points = chronological.map((reading, index) => ({
    ...reading,
    x: toX(index, chronological.length),
    y: toY(reading.temperature),
  }));

  const polylinePoints = points.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const safeTopY = toY(temperatureMax);
  const safeBottomY = toY(temperatureMin);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    const val = yMin + (yMax - yMin) * ratio;
    return {
      value: Number(val.toFixed(1)),
      y: toY(val),
    };
  });

  return {
    points,
    polylinePoints,
    safeTopY,
    safeBottomY,
    yTicks,
    plotWidth,
  };
}

export function TemperatureHistoryChart({
  shipment,
  readings,
  loading,
  error,
  canOperate,
  onSubmitReading,
  submittingReading,
  submitError,
  lastSubmitFeedback,
}) {
  const [selectedReadingId, setSelectedReadingId] = useState(null);
  const [temperatureInput, setTemperatureInput] = useState('');
  const [sensorIdInput, setSensorIdInput] = useState('SIM-SENSOR-01');
  const [formValidationError, setFormValidationError] = useState('');

  const tempStatus = getTemperatureStatus(shipment);

  const activePoint =
    readings.find((item) => item._id === selectedReadingId) || readings[0] || null;

  async function handleSimulateSubmit(event) {
    event.preventDefault();
    setFormValidationError('');

    const parsedTemp = Number(temperatureInput);
    if (temperatureInput.trim() === '' || !Number.isFinite(parsedTemp)) {
      setFormValidationError('Enter a valid numeric temperature (e.g. 4.8 or 11.2).');
      return;
    }

    if (!sensorIdInput.trim()) {
      setFormValidationError('Enter a simulated sensor ID.');
      return;
    }

    const ok = await onSubmitReading(shipment._id, {
      temperature: parsedTemp,
      sensorId: sensorIdInput.trim(),
    });

    if (ok) {
      setTemperatureInput('');
      setSelectedReadingId(null);
    }
  }

  if (!shipment) {
    return (
      <section className="panel" aria-labelledby="chart-heading">
        <div className="panel-header">
          <div>
            <h2 id="chart-heading">Temperature History</h2>
            <p className="panel-subtitle">
              Select a shipment from the table to inspect readings and thermal bounds.
            </p>
          </div>
        </div>
        <div className="state-box state-empty">
          No shipment selected.
        </div>
      </section>
    );
  }

  const geometry =
    readings.length > 0
      ? buildChartGeometry(readings, shipment.temperatureMin, shipment.temperatureMax)
      : null;

  return (
    <section className="panel" aria-labelledby="chart-heading">
      <div className="panel-header chart-header">
        <div>
          <div className="chart-title-row">
            <h2 id="chart-heading">
              Temperature History · <span className="mono-id">{shipment.shipmentId}</span>
            </h2>
            <span className={`temp-badge temp-${tempStatus.key}`}>
              {tempStatus.label}
            </span>
          </div>
          <p className="panel-subtitle">
            {shipment.medicineName} ({shipment.origin} → {shipment.destination}) ·
            Allowed range: <strong>{shipment.temperatureMin}°C to {shipment.temperatureMax}°C</strong>
          </p>
        </div>
        <span className="sim-tag" title="Readings are submitted via API rather than live IoT hardware">
          Simulated / API Sensor Feed
        </span>
      </div>

      {loading && (
        <div className="state-box">Loading temperature history...</div>
      )}

      {!loading && error && (
        <div className="state-box state-error" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && readings.length === 0 && (
        <div className="state-box state-empty">
          <p>
            No temperature readings recorded yet for <strong>{shipment.shipmentId}</strong>.
            {canOperate ? ' Submit a simulated reading below to start monitoring.' : ''}
          </p>
        </div>
      )}

      {!loading && !error && geometry && (
        <div className="chart-wrapper">
          <svg
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="temp-svg"
            role="img"
            aria-label={`Temperature readings chart for ${shipment.shipmentId}`}
          >
            {/* Shaded permitted temperature zone */}
            <rect
              x={PADDING.left}
              y={geometry.safeTopY}
              width={geometry.plotWidth}
              height={Math.max(geometry.safeBottomY - geometry.safeTopY, 2)}
              fill="rgba(16, 185, 129, 0.12)"
            />

            {/* Horizontal grid lines & labels */}
            {geometry.yTicks.map((tick) => (
              <g key={tick.value}>
                <line
                  x1={PADDING.left}
                  y1={tick.y}
                  x2={SVG_WIDTH - PADDING.right}
                  y2={tick.y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text
                  x={PADDING.left - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="svg-axis-text"
                >
                  {tick.value}°
                </text>
              </g>
            ))}

            {/* Max & Min threshold lines */}
            <line
              x1={PADDING.left}
              y1={geometry.safeTopY}
              x2={SVG_WIDTH - PADDING.right}
              y2={geometry.safeTopY}
              stroke="#059669"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text
              x={SVG_WIDTH - PADDING.right}
              y={geometry.safeTopY - 5}
              textAnchor="end"
              className="svg-bound-text"
            >
              Max {shipment.temperatureMax}°C
            </text>

            <line
              x1={PADDING.left}
              y1={geometry.safeBottomY}
              x2={SVG_WIDTH - PADDING.right}
              y2={geometry.safeBottomY}
              stroke="#059669"
              strokeDasharray="5 4"
              strokeWidth="1.5"
            />
            <text
              x={SVG_WIDTH - PADDING.right}
              y={geometry.safeBottomY + 13}
              textAnchor="end"
              className="svg-bound-text"
            >
              Min {shipment.temperatureMin}°C
            </text>

            {/* Temperature trend line */}
            {geometry.points.length > 1 && (
              <polyline
                fill="none"
                stroke="#0284c7"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={geometry.polylinePoints}
              />
            )}

            {/* Data points */}
            {geometry.points.map((pt, index) => {
              const isActive = activePoint?._id === pt._id;
              const pointColor = pt.isUnsafe ? '#dc2626' : '#059669';
              const showTimeLabel =
                index === 0 ||
                index === geometry.points.length - 1 ||
                geometry.points.length <= 6;

              return (
                <g key={pt._id}>
                  {pt.isUnsafe && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 9 : 7}
                      fill="rgba(220, 38, 38, 0.18)"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isActive ? 5.5 : 4.2}
                    fill={pointColor}
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    className="svg-point"
                    onClick={() => setSelectedReadingId(pt._id)}
                    onMouseEnter={() => setSelectedReadingId(pt._id)}
                  />
                  {showTimeLabel && (
                    <text
                      x={pt.x}
                      y={SVG_HEIGHT - 12}
                      textAnchor="middle"
                      className="svg-axis-text"
                    >
                      {formatShortTime(pt.recordedAt)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>

          {activePoint && (
            <div className="reading-readout">
              <div>
                <span className="readout-label">Selected Reading</span>
                <strong>{formatTemperature(activePoint.temperature)}</strong>
              </div>
              <div>
                <span className="readout-label">Status</span>
                <span
                  className={`temp-badge ${
                    activePoint.isUnsafe ? 'temp-high' : 'temp-safe'
                  }`}
                >
                  {activePoint.alertStatus}
                </span>
              </div>
              <div>
                <span className="readout-label">Simulated Sensor</span>
                <span className="mono-id">{activePoint.sensorId}</span>
              </div>
              <div>
                <span className="readout-label">Recorded At</span>
                <span>{formatDateTime(activePoint.recordedAt)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Simulated API reading submission bar (OPERATOR / ADMIN only) */}
      {canOperate ? (
        <form className="simulate-form" onSubmit={handleSimulateSubmit}>
          <div className="simulate-header">
            <strong>Submit Simulated Reading (API)</strong>
            <span className="cell-meta">
              Posts to <code>POST /api/shipments/:id/readings</code> and evaluates alerts
            </span>
          </div>

          <div className="simulate-fields">
            <label className="field-inline">
              <span>Temperature (°C)</span>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 5.2"
                value={temperatureInput}
                onChange={(event) => setTemperatureInput(event.target.value)}
              />
            </label>

            <label className="field-inline">
              <span>Sensor ID (Simulated)</span>
              <input
                type="text"
                placeholder="SIM-SENSOR-01"
                value={sensorIdInput}
                onChange={(event) => setSensorIdInput(event.target.value)}
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submittingReading}
            >
              {submittingReading ? 'Recording...' : 'Record Reading'}
            </button>
          </div>

          {(formValidationError || submitError) && (
            <p className="inline-error" role="alert">
              {formValidationError || submitError}
            </p>
          )}

          {lastSubmitFeedback && (
            <p
              className={`inline-feedback ${
                lastSubmitFeedback.isUnsafe ? 'feedback-unsafe' : 'feedback-safe'
              }`}
            >
              {lastSubmitFeedback.message}
            </p>
          )}
        </form>
      ) : (
        <div className="simulate-form">
          <p className="cell-meta">
            Read-only VIEWER access: submitting simulated sensor readings requires
            OPERATOR or ADMIN permissions.
          </p>
        </div>
      )}
    </section>
  );
}
