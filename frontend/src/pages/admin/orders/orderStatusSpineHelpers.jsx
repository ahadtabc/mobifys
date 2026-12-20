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

export const STEP_KEY_TO_STATUS = {
  confirmed: 'Pending',
  packed: 'Packed',
  shipped: 'Shipped',
  ofd: 'Out for Delivery',
  delivered: 'Delivered',
};

export const NEXT_STATUS_MAP = {
  Pending: 'Packed',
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
