// Invoice Download Helper: fetch order or single-item PDF blob from API and trigger download

import axiosInstance from '@/api/axiosInstance';

const sanitizeToken = (value = '') =>
  String(value || '')
    .trim()
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);

export const downloadOrderInvoice = async (
  orderId,
  orderNumber,
  itemId = null,
  itemLabel = ''
) => {
  const endpoint = itemId
    ? `/user/orders/${orderId}/items/${itemId}/invoice`
    : `/user/orders/${orderId}/invoice`;

  const response = await axiosInstance.get(endpoint, {
    responseType: 'blob',
  });

  const itemToken = itemId ? sanitizeToken(itemLabel) || 'ITEM' : '';
  const filename = itemId
    ? `Mobifys-Invoice-${orderNumber}-${itemToken}.pdf`
    : `Mobifys-Invoice-${orderNumber}.pdf`;

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
