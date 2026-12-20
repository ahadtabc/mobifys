// catalogMessages.js: extracted from constants/messages.js

export const CATEGORY_MESSAGES = Object.freeze({
  CREATED: 'Category created successfully',
  UPDATED: 'Category updated successfully',
  DELETED: 'Category deleted successfully',
  NOT_FOUND: 'Category not found',
  SLUG_EXISTS: 'A category with this URL slug already exists',
  NAME_EXISTS: 'A category with this name already exists',
  UNBLOCK_BEFORE_STATUS: 'Unblock this category before changing its active status',
  statusToggled: (name, isListed) =>
    isListed ? `${name} is now Active` : `${name} is now Inactive`,
  blockToggled: (name, isBlocked) =>
    isBlocked ? `${name} has been blocked` : `${name} has been unblocked`,
});

export const BRAND_MESSAGES = Object.freeze({
  CREATED: 'Brand created successfully',
  UPDATED: 'Brand updated successfully',
  DELETED: 'Brand deleted successfully',
  NOT_FOUND: 'Brand not found',
  SLUG_EXISTS: 'A brand with this URL slug already exists',
  NAME_EXISTS: 'A brand with this name already exists',
  UNBLOCK_BEFORE_STATUS: 'Unblock this brand before changing its active status',
  statusToggled: (name, isListed) =>
    isListed ? `${name} is now Active` : `${name} is now Inactive`,
  blockToggled: (name, isBlocked) =>
    isBlocked ? `${name} has been blocked` : `${name} has been unblocked`,
});

export const PRODUCT_MESSAGES = Object.freeze({
  CREATED: 'Product added to catalog',
  UPDATED: 'Product updated successfully',
  DELETED: 'Product deleted from catalog',
  NOT_FOUND: 'Product not found',
  CATEGORY_NOT_FOUND: 'Selected category does not exist',
  MIN_IMAGES_REQUIRED: 'Please upload at least 3 cropped product images',
  SALE_EXCEEDS_MRP: 'Sale price cannot exceed Regular price (MRP)',
  UNAVAILABLE: 'This product is currently unavailable or unlisted',
  REVIEW_SUBMITTED: 'Review submitted',
  RATING_RANGE: 'Please select a rating between 1 and 5 stars',
  invalidPayload: (fieldLabel) => `Invalid ${fieldLabel} payload`,
  statusToggled: (name, isListed) =>
    isListed ? `${name} is now Active` : `${name} moved to Draft / Unlisted`,
});

export const REVIEW_MESSAGES = Object.freeze({
  NOT_FOUND: 'Review not found',
  DELETED: 'Review deleted successfully',
  DELIVERED_ONLY:
    'You can review this product only after it has been delivered to you',
});
