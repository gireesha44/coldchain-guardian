/**
 * Evaluates a shipment's current temperature against its allowed [min, max] range.
 */
export function getTemperatureStatus(shipment) {
  if (
    !shipment ||
    shipment.currentTemperature === null ||
    shipment.currentTemperature === undefined
  ) {
    return {
      key: 'pending',
      label: 'No Reading',
      isUnsafe: false,
    };
  }

  if (shipment.currentTemperature < shipment.temperatureMin) {
    return {
      key: 'low',
      label: 'Low',
      isUnsafe: true,
    };
  }

  if (shipment.currentTemperature > shipment.temperatureMax) {
    return {
      key: 'high',
      label: 'High',
      isUnsafe: true,
    };
  }

  return {
    key: 'safe',
    label: 'Safe',
    isUnsafe: false,
  };
}

export function formatTemperature(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  return `${Number(value).toFixed(1)} °C`;
}

export function formatShipmentLifecycle(status) {
  switch (status) {
    case 'CREATED':
      return 'Created';
    case 'IN_TRANSIT':
      return 'In Transit';
    case 'DELIVERED':
      return 'Delivered';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return status || 'Unknown';
  }
}

export function formatDateTime(isoValue) {
  if (!isoValue) return '—';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortTime(isoValue) {
  if (!isoValue) return '';
  const date = new Date(isoValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}
