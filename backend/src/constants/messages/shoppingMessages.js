// shoppingMessages.js: extracted from constants/messages.js

export const COUPON_MESSAGES = Object.freeze({
  DELETED: 'Coupon deleted',
  NOT_FOUND: 'Coupon not found',
  CODE_REQUIRED: 'Please enter a coupon code',
  INVALID_OR_INACTIVE: 'Invalid or inactive coupon code',
  EXPIRED: 'This coupon has expired',
  ADD_ITEMS_FIRST: 'Add available items to your cart before applying a coupon',
  NOT_APPLICABLE: 'This coupon is not applicable to the items in your cart',
  CATEGORIES_NOT_FOUND: 'One or more selected categories do not exist',
  PRODUCTS_NOT_FOUND: 'One or more selected products do not exist',
  INVALID_CODE_FORMAT: 'Coupon code must be 3–24 alphanumeric characters',
  INVALID_TITLE_LENGTH: 'Coupon title must be between 2 and 80 characters',
  DISCOUNT_POSITIVE: 'Discount value must be greater than 0',
  PERCENTAGE_MAX: 'Percentage discount cannot exceed 90%',
  MIN_ORDER_NEGATIVE: 'Minimum order amount cannot be negative',
  MAX_DISCOUNT_NEGATIVE: 'Max discount amount cannot be negative',
  INVALID_EXPIRATION: 'Invalid expiration date',
  created: (code) => `Coupon ${code} created`,
  updated: (code) => `Coupon ${code} updated`,
  applied: (code) => `Coupon ${code} applied!`,
  alreadyExists: (code) => `Coupon code ${code} already exists`,
  minOrderRequired: (minAmount, code) =>
    `Minimum order of ₹${Number(minAmount).toLocaleString('en-IN')} required for ${code}`,
  statusToggled: (code, isActive) =>
    isActive ? `${code} is now Active` : `${code} is now Paused`,
});

export const DEAL_MESSAGES = Object.freeze({
  CREATED: 'Deal of the Day created successfully',
  UPDATED: 'Deal of the Day updated successfully',
  DELETED: 'Deal deleted successfully',
  ACTIVATED: 'Deal activated',
  PAUSED: 'Deal paused',
  NOT_FOUND: 'Deal not found',
  INVALID_PRODUCT: 'Please select a valid product',
  PRODUCT_NOT_FOUND: 'Selected product was not found',
  VARIANT_NOT_FOUND: 'Selected product variant was not found',
  PRICE_POSITIVE: 'Deal price must be a valid positive number',
  END_DATE_REQUIRED: 'Please provide a valid countdown end date and time',
  START_DATE_REQUIRED: 'Please provide a valid start date and time',
  END_AFTER_START: 'Countdown end time must be after the start time',
  priceExceedsMrp: (regularPrice) => `Deal price cannot exceed MRP (₹${regularPrice})`,
});

export const CART_MESSAGES = Object.freeze({
  ADDED: 'Added to cart',
  REMOVED: 'Removed from cart',
  VERIFIED: 'Cart verified for checkout',
  NOT_FOUND: 'Cart not found',
  ITEM_NOT_FOUND: 'Item not found in cart',
  OUT_OF_STOCK: 'This product is currently out of stock',
  OUT_OF_STOCK_REMOVE: 'This product is out of stock. Please remove it to proceed.',
  UNAVAILABLE_REMOVE:
    'This product is no longer available. Please remove it from your cart.',
  MIN_QUANTITY: 'Quantity cannot be less than 1',
  EMPTY: 'Your cart is empty',
  NO_ITEMS_SELECTED: 'Please select at least one item to proceed to checkout',
  UNAVAILABLE_CHECKOUT:
    'Some items in your cart are out of stock, unavailable, or exceed stock limits. Please update your cart before checkout.',
  maxAddLimit: (maxLimit) => `You can add up to ${maxLimit} unit(s) of this product`,
  onlyInStock: (stock) => `Only ${stock} unit(s) available in stock`,
  maxPerOrder: (maxLimit) => `Maximum ${maxLimit} units allowed per order`,
});

export const WISHLIST_MESSAGES = Object.freeze({
  ADDED: 'Added to wishlist',
  REMOVED: 'Removed from wishlist',
  INVALID_PRODUCT_ID: 'Invalid product id',
});

export const ORDER_MESSAGES = Object.freeze({
  PLACED: 'Order placed successfully',
  NOT_FOUND: 'Order not found',
  ITEM_NOT_FOUND: 'Order item not found',
  ADDRESS_NOT_FOUND: 'Selected delivery address was not found',
  UNSUPPORTED_PAYMENT: 'Unsupported payment method',
  CANNOT_CANCEL: 'This order can no longer be cancelled',
  ITEM_ALREADY_CANCELLED: 'This item is already cancelled',
  CANCELLED: 'Order cancelled successfully',
  ITEM_CANCELLED: 'Item cancelled successfully',
  RETURN_ONLY_DELIVERED: 'Only delivered orders can be returned',
  RETURN_WINDOW_EXPIRED: 'The 7-day return window for this order has expired',
  RETURN_REASON_REQUIRED: 'Please provide a reason for returning the order',
  RETURN_REASON_TOO_SHORT: 'Please describe the return reason in at least 5 characters',
  RETURN_REASON_TOO_LONG: 'Return reason cannot exceed 500 characters',
  RETURN_ALREADY_REQUESTED: 'A return has already been submitted for this order',
  ITEM_RETURN_ALREADY_REQUESTED: 'A return has already been submitted for this item',
  ITEM_NOT_RETURNABLE: 'Only active delivered items can be returned',
  RETURNED: 'Return request submitted successfully',
  RETURN_APPROVED: 'Return request approved successfully',
  RETURN_REJECTED: 'Return request declined',
  RETURN_COMPLETED: 'Return completed, stock restored, and refund processed',
  INVALID_RETURN_ACTION: 'Invalid return action',
  RETURN_CANNOT_UPDATE: 'This return request cannot be updated in its current state',
  INVALID_STATUS: 'Invalid order status',
  INVALID_STATUS_TRANSITION: 'This order status cannot be updated further',
  STATUS_UPDATED: 'Order status updated successfully',
  insufficientStock: (productName) =>
    `Insufficient stock for ${productName}. Please review your cart.`,
});

export const INVENTORY_MESSAGES = Object.freeze({
  PRODUCT_NOT_FOUND: 'Product not found',
  VARIANT_NOT_FOUND: 'Variant not found',
  INVALID_STOCK: 'Stock must be a non-negative whole number',
  STOCK_UPDATED: 'Inventory stock updated successfully',
  VARIANT_UPDATED: 'Product variant updated successfully',
  VARIANT_DUPLICATE: 'Another variant with this color and tier already exists',
  VARIANT_OPTION_REQUIRED: 'Provide at least a color finish or variant tier',
});
