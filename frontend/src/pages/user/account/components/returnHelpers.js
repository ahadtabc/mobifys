// Return Helpers: 7-day return window eligibility checks

export const RETURN_WINDOW_DAYS = 7;

export const getReturnEligibility = (order) => {
  if (!order) return { isDelivered: false, isWithinWindow: false, deadline: null };
  const isDelivered = String(order.status || '').trim() === 'Delivered';
  const refDate = order.deliveredAt || order.updatedAt || order.createdAt;
  if (!refDate) return { isDelivered, isWithinWindow: true, deadline: null };
  const deadline = new Date(
    new Date(refDate).getTime() + RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000
  );
  return {
    isDelivered,
    isWithinWindow: Date.now() <= deadline.getTime(),
    deadline,
  };
};
