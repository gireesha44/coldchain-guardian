import { useState } from 'react';
import {
  formatDateTime,
  formatShipmentLifecycle,
  formatTemperature,
  getTemperatureStatus,
} from '../utils/temperature';

export function ShipmentTable({
  shipments,
  selectedShipmentId,
  onSelectShipment,
  onOpenCreateModal,
  onEditShipment,
  onDeleteShipment,
  deletingShipmentId,
  canOperate,
  isAdmin,
  loading,
  error,
  onRetry,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const normalizedQuery = searchTerm.trim().toLowerCase();

  const filteredShipments = shipments.filter((shipment) => {
    if (filterMode === 'IN_TRANSIT' && shipment.status !== 'IN_TRANSIT') {
      return false;
    }
    if (filterMode === 'UNSAFE' && !getTemperatureStatus(shipment).isUnsafe) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return [
      shipment.shipmentId,
      shipment.medicineName,
      shipment.origin,
      shipment.destination,
    ]
      .filter(Boolean)
      .some((field) => field.toLowerCase().includes(normalizedQuery));
  });

  const showActionsColumn = canOperate || isAdmin;

  return (
    <section className="panel" aria-labelledby="shipments-heading">
      <div className="panel-header">
        <div>
          <h2 id="shipments-heading">Monitored Shipments</h2>
          <p className="panel-subtitle">
            {canOperate
              ? 'Select any shipment row to inspect its temperature history or manage records.'
              : 'Read-only monitoring view. Select any shipment row to inspect its temperature history.'}
          </p>
        </div>
        {canOperate && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={onOpenCreateModal}
          >
            + New Shipment
          </button>
        )}
      </div>

      <div className="table-toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search ID, medicine, origin, or destination..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          aria-label="Search shipments"
        />

        <div className="filter-group" role="group" aria-label="Filter shipments">
          {[
            { id: 'ALL', label: 'All' },
            { id: 'IN_TRANSIT', label: 'In Transit' },
            { id: 'UNSAFE', label: 'Unsafe' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              className={`filter-pill ${
                filterMode === option.id ? 'filter-pill-active' : ''
              }`}
              onClick={() => setFilterMode(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="state-box">Loading shipments from backend...</div>
      )}

      {!loading && error && (
        <div className="state-box state-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && shipments.length === 0 && (
        <div className="state-box state-empty">
          <p>No shipments found in the database yet.</p>
          {canOperate && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={onOpenCreateModal}
            >
              Create First Shipment
            </button>
          )}
        </div>
      )}

      {!loading && !error && shipments.length > 0 && filteredShipments.length === 0 && (
        <div className="state-box state-empty">
          <p>No shipments match your current search or filter.</p>
        </div>
      )}

      {!loading && !error && filteredShipments.length > 0 && (
        <div className="table-scroll">
          <table className="shipment-table">
            <thead>
              <tr>
                <th>Shipment ID</th>
                <th>Medicine</th>
                <th>Origin</th>
                <th>Destination</th>
                <th>Current Temp</th>
                <th>Temp Status</th>
                <th>Status</th>
                {showActionsColumn && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredShipments.map((shipment) => {
                const tempStatus = getTemperatureStatus(shipment);
                const isSelected = shipment._id === selectedShipmentId;
                const isConfirmingDelete = confirmDeleteId === shipment._id;
                const isDeleting = deletingShipmentId === shipment._id;

                return (
                  <tr
                    key={shipment._id}
                    className={isSelected ? 'row-selected' : ''}
                    onClick={() => onSelectShipment(shipment._id)}
                  >
                    <td>
                      <button
                        type="button"
                        className="row-select-btn"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectShipment(shipment._id);
                        }}
                      >
                        <span className="mono-id">{shipment.shipmentId}</span>
                      </button>
                      <span className="cell-meta">
                        ETA {formatDateTime(shipment.expectedDelivery)}
                      </span>
                    </td>
                    <td>
                      <span className="cell-strong">{shipment.medicineName}</span>
                      <span className="cell-meta">
                        Allowed {shipment.temperatureMin}°C to {shipment.temperatureMax}°C
                      </span>
                    </td>
                    <td>{shipment.origin}</td>
                    <td>{shipment.destination}</td>
                    <td className="mono-temp">
                      {formatTemperature(shipment.currentTemperature)}
                    </td>
                    <td>
                      <span className={`temp-badge temp-${tempStatus.key}`}>
                        {tempStatus.label}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`lifecycle-badge lifecycle-${shipment.status.toLowerCase()}`}
                      >
                        {formatShipmentLifecycle(shipment.status)}
                      </span>
                    </td>
                    {showActionsColumn && (
                      <td onClick={(event) => event.stopPropagation()}>
                        <div className="table-row-actions">
                          {canOperate && (
                            <button
                              type="button"
                              className="btn btn-outline-dark btn-sm"
                              onClick={() => onEditShipment(shipment)}
                            >
                              Edit
                            </button>
                          )}
                          {isAdmin && !isConfirmingDelete && (
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(shipment._id)}
                            >
                              Delete
                            </button>
                          )}
                          {isAdmin && isConfirmingDelete && (
                            <>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={isDeleting}
                                onClick={async () => {
                                  await onDeleteShipment(shipment._id);
                                  setConfirmDeleteId(null);
                                }}
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
