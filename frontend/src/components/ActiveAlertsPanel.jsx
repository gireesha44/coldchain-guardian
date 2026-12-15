import { formatDateTime } from '../utils/temperature';

export function ActiveAlertsPanel({
  alerts,
  loading,
  error,
  busyAlertId,
  canOperate,
  onAcknowledge,
  onResolve,
  onSelectShipment,
  onRetry,
}) {
  const activeAlerts = alerts.filter(
    (alert) => alert.status === 'OPEN' || alert.status === 'ACKNOWLEDGED'
  );

  return (
    <aside className="panel alerts-panel" aria-labelledby="alerts-heading">
      <div className="panel-header">
        <div>
          <h2 id="alerts-heading">Active Alerts</h2>
          <p className="panel-subtitle">
            Excursions requiring cold-chain review ({activeAlerts.length})
            {!canOperate ? ' · Read-only' : ''}
          </p>
        </div>
      </div>

      {loading && <div className="state-box">Loading active alerts...</div>}

      {!loading && error && (
        <div className="state-box state-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && activeAlerts.length === 0 && (
        <div className="state-box state-empty">
          <p>No active alerts. All monitored shipments are within safe bounds.</p>
        </div>
      )}

      {!loading && !error && activeAlerts.length > 0 && (
        <ul className="alerts-list">
          {activeAlerts.map((alert) => {
            const shipmentObj = alert.shipment;
            const shipmentLabel = shipmentObj?.shipmentId || 'Unknown Shipment';
            const medicineLabel = shipmentObj?.medicineName || '';
            const isBusy = busyAlertId === alert._id;

            return (
              <li
                key={alert._id}
                className={`alert-card alert-${alert.severity.toLowerCase()}`}
              >
                <div className="alert-top-row">
                  <div className="alert-badges">
                    <span
                      className={`severity-badge severity-${alert.severity.toLowerCase()}`}
                    >
                      {alert.severity}
                    </span>
                    <span
                      className={`alert-status-pill alert-status-${alert.status.toLowerCase()}`}
                    >
                      {alert.status}
                    </span>
                  </div>
                  <time className="alert-time" dateTime={alert.updatedAt || alert.createdAt}>
                    {formatDateTime(alert.updatedAt || alert.createdAt)}
                  </time>
                </div>

                <p className="alert-message">{alert.message}</p>

                <div className="alert-meta-row">
                  {shipmentObj?._id ? (
                    <button
                      type="button"
                      className="link-button"
                      onClick={() => onSelectShipment(shipmentObj._id)}
                    >
                      {shipmentLabel}
                      {medicineLabel ? ` · ${medicineLabel}` : ''}
                    </button>
                  ) : (
                    <span>{shipmentLabel}</span>
                  )}
                </div>

                {canOperate && (
                  <div className="alert-actions">
                    {alert.status === 'OPEN' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={isBusy}
                        onClick={() => onAcknowledge(alert._id)}
                      >
                        {isBusy ? 'Updating...' : 'Acknowledge'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-dark btn-sm"
                      disabled={isBusy}
                      onClick={() => onResolve(alert._id)}
                    >
                      {isBusy ? 'Updating...' : 'Resolve'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
