import { getTemperatureStatus } from '../utils/temperature';

export function SummaryCards({ shipments, alerts, loading }) {
  const totalShipments = shipments.length;
  const inTransitCount = shipments.filter(
    (shipment) => shipment.status === 'IN_TRANSIT'
  ).length;
  const unsafeShipmentsCount = shipments.filter(
    (shipment) => getTemperatureStatus(shipment).isUnsafe
  ).length;

  const openAlertsCount = alerts.filter((alert) => alert.status === 'OPEN').length;
  const acknowledgedAlertsCount = alerts.filter(
    (alert) => alert.status === 'ACKNOWLEDGED'
  ).length;
  const activeAlertsCount = openAlertsCount + acknowledgedAlertsCount;

  const cards = [
    {
      id: 'total-shipments',
      label: 'Total Shipments',
      value: loading ? '—' : totalShipments,
      detail: 'Tracked pharmaceutical lots',
      tone: 'neutral',
    },
    {
      id: 'in-transit',
      label: 'In Transit',
      value: loading ? '—' : inTransitCount,
      detail: 'Active cold-chain corridors',
      tone: 'info',
    },
    {
      id: 'active-alerts',
      label: 'Active Alerts',
      value: loading ? '—' : activeAlertsCount,
      detail: loading
        ? 'Loading alert queue'
        : `${openAlertsCount} open · ${acknowledgedAlertsCount} acknowledged`,
      tone: activeAlertsCount > 0 ? 'warning' : 'safe',
    },
    {
      id: 'unsafe-shipments',
      label: 'Unsafe Shipments',
      value: loading ? '—' : unsafeShipmentsCount,
      detail:
        unsafeShipmentsCount > 0
          ? 'Outside permitted thermal bounds'
          : 'All readings within range',
      tone: unsafeShipmentsCount > 0 ? 'danger' : 'safe',
    },
  ];

  return (
    <section className="kpi-grid" aria-label="Cold-chain summary metrics">
      {cards.map((card) => (
        <article key={card.id} className={`kpi-card kpi-${card.tone}`}>
          <span className="kpi-label">{card.label}</span>
          <strong className="kpi-value">{card.value}</strong>
          <span className="kpi-detail">{card.detail}</span>
        </article>
      ))}
    </section>
  );
}
