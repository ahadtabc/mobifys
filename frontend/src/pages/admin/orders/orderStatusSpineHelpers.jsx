// Shared constants and step icon helper for Admin Order Status & Product Status vertical spines

import {
  Check,
  Clock,
  MapPin,
  Package,
  PackageCheck,
  RotateCcw,
  Truck,
  XCircle,
} from 'lucide-react';

export const FULFILLMENT_STATUS_ORDER = [
  'Pending',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

const normalizeAdminFulfillmentStep = (rawStatus) => {
  const clean = String(rawStatus || '').trim();
  if (clean === 'Placed' || clean === 'Confirmed') return 'Pending';
  return clean;
};

export const isForwardStatusTransition = (currentStatus, targetStatus) => {
  const currentIdx = FULFILLMENT_STATUS_ORDER.indexOf(
    normalizeAdminFulfillmentStep(currentStatus)
  );
  const targetIdx = FULFILLMENT_STATUS_ORDER.indexOf(
    normalizeAdminFulfillmentStep(targetStatus)
  );
  if (currentIdx === -1 || targetIdx === -1) return false;
  return targetIdx > currentIdx;
};

export const STEP_KEY_TO_STATUS = {
  confirmed: 'Pending',
  packed: 'Packed',
  shipped: 'Shipped',
  ofd: 'Out for Delivery',
  delivered: 'Delivered',
};

export const NEXT_STATUS_MAP = {
  Pending: 'Packed',
  Placed: 'Packed',
  Confirmed: 'Packed',
  Packed: 'Shipped',
  Shipped: 'Out for Delivery',
  'Out for Delivery': 'Delivered',
};

export const renderStepIcon = (step, size = 12) => {
  if (step.state === 'cancelled') return <XCircle size={size} />;
  if (step.state === 'returned') return <RotateCcw size={size} />;
  if (step.state === 'done') return <Check size={size} strokeWidth={2.7} />;
  if (step.key === 'packed') return <Package size={size} />;
  if (step.key === 'shipped') return <Truck size={size} />;
  if (step.key === 'ofd') return <MapPin size={size} />;
  if (step.key === 'delivered') return <PackageCheck size={size} />;
  return <Clock size={size} />;
};
