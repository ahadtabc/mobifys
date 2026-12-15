// Messages: centralized response, error, and validation strings

export const AUTH_MESSAGES = Object.freeze({
  NOT_AUTHORIZED: 'Not authorized, please log in',
  USER_ACCOUNT_NOT_FOUND: 'User account not found',
  SESSION_EXPIRED: 'Session expired, please log in again',
  PASSWORD_RECENTLY_CHANGED: 'Password recently changed, please log in again',
  ADMIN_ACCESS_REQUIRED: 'Admin access required',
  ACCOUNT_BLOCKED: 'Your account has been blocked. Contact Mobifys support.',
  ACCOUNT_BLOCKED_BY_ADMIN: 'Your account has been blocked by Admin. Contact support.',
  GOOGLE_ACCOUNT_BLOCKED: 'Your account has been blocked',
  GOOGLE_USE_ADMIN_PORTAL: 'Use the admin portal to sign in',
  GOOGLE_SIGNIN_ACCOUNT: 'This account uses Google Sign-In. Please sign in with Google.',
  GOOGLE_SIGNUP_BLOCKED:
    'This email is already registered with Google.Please sign in with Google instead.',
  GOOGLE_FORGOT_PASSWORD:
    'This account uses Google Sign-In. Password reset is not available',
  INVALID_CREDENTIALS: 'Invalid email or password',
  INVALID_ADMIN_CREDENTIALS: 'Invalid admin credentials',
  ADMIN_ACCOUNT_DISABLED: 'This admin account is disabled',
  ADMIN_NOT_FOUND: 'Administrator not found',
  ADMIN_ACCOUNT_NOT_FOUND: 'Administrator account not found',
  ADMIN_CURRENT_PASSWORD_INCORRECT: 'Current admin password is incorrect',
  ADMIN_SIGNED_IN: 'Signed in to Admin Console',
  ADMIN_OTP_VERIFIED: 'Admin OTP verified. You may now set a new password.',
  ADMIN_PASSWORD_UPDATED: 'Admin password updated successfully',
  ADMIN_SESSION_REFRESHED: 'Admin session refreshed',
  ADMIN_LOGGED_OUT: 'Logged out from Admin Console',
  VERIFY_EMAIL_BEFORE_LOGIN: 'Please verify your email via OTP before signing in.',
  EMAIL_ALREADY_REGISTERED: 'Email is already registered',
  ACCOUNT_NOT_FOUND: 'Account not found',
  ACCOUNT_NOT_FOUND_EMAIL: 'No account found with this email',
  VERIFY_OTP_BEFORE_RESET: 'Please verify your OTP before resetting your password',
  OTP_NOT_FOUND_OR_USED: 'OTP not found or already used. Please request a new code.',
  OTP_EXPIRED: 'OTP has expired. Please click Resend OTP.',
  OTP_TOO_MANY_ATTEMPTS: 'Too many failed attempts. Please request a new OTP.',
  OTP_INVALID: 'Invalid OTP code. Please try again.',
  OTP_RESENT: 'A new 6-digit OTP has been sent to your email',
  OTP_VERIFIED_RESET: 'OTP verified. You can now set a new password.',
  PASSWORD_RESET_SUCCESS: 'Password reset successful! You can now sign in.',
  SIGNED_OUT: 'Signed out successfully',
  SESSION_REFRESHED: 'Session refreshed',
  ACCOUNT_VERIFIED: 'Account verified successfully!',
  REFRESH_TOKEN_MISSING: 'Refresh token missing',
  REFRESH_TOKEN_INVALID: 'Invalid or expired refresh token',
  REFRESH_SESSION_REVOKED: 'Session revoked, please log in again',
  REFRESH_SESSION_SECURITY: 'Session invalidated for security, please log in again',
  REFRESH_TOKEN_EXPIRED: 'Refresh token expired, please log in again',
  REFRESH_SESSION_INVALIDATED: 'Session invalidated, please log in again',
  REFRESH_PASSWORD_CHANGED: 'Password was changed, please log in again',
  EMAIL_AND_PASSWORD_REQUIRED: 'Email and password are required',
  WORK_EMAIL_REQUIRED: 'Work email address is required',
  EMAIL_AND_6_DIGIT_OTP_REQUIRED: 'Email and 6-digit OTP are required',
  EMAIL_AND_OTP_REQUIRED: 'Email and OTP are required',
  EMAIL_AND_OTP_PURPOSE_REQUIRED: 'Email and OTP purpose are required',
  EMAIL_ADDRESS_REQUIRED: 'Email address is required',
  ALL_FIELDS_REQUIRED: 'All fields are required',
  welcomeBack: (name) => `Welcome back, ${name}!`,
  verificationOtpSent: (email) => `Verification OTP sent to ${email}`,
  passwordResetOtpSent: (email) => `Password reset OTP sent to ${email}`,
});

export const USER_MESSAGES = Object.freeze({
  NOT_FOUND: 'User not found',
  PROFILE_UPDATED: 'Profile updated successfully',
  ADMIN_PROFILE_UPDATED: 'Admin profile updated successfully',
  PASSWORD_CHANGED: 'Password changed successfully',
  ALL_PASSWORD_FIELDS_REQUIRED: 'All password fields are required',
  NEW_PASSWORD_FIELDS_REQUIRED: 'New password fields are required',
  CURRENT_EMAIL_REQUIRED: 'Current registered email address is required',
  CURRENT_EMAIL_AND_OTP_REQUIRED: 'Current email and 6-digit OTP are required',
  NEW_EMAIL_REQUIRED: 'New email address is required',
  NEW_EMAIL_AND_OTP_REQUIRED: 'New email and OTP are required',
  GOOGLE_MANAGED: 'Email and password are managed by Google for Google Sign-In accounts',
  VERIFY_CURRENT_EMAIL_FIRST: 'Please verify your current registered email with OTP first',
  CURRENT_EMAIL_MISMATCH: 'Entered email does not match your current registered email',
  DIFFERENT_EMAIL_REQUIRED: 'Please enter a different email address',
  EMAIL_IN_USE: 'This email is already in use',
  CURRENT_PASSWORD_REQUIRED: 'Current password is required',
  CURRENT_PASSWORD_INCORRECT: 'Current password is incorrect',
  CURRENT_EMAIL_VERIFIED:
    'Current email verified! You can now enter your new email address.',
  EMAIL_UPDATED_VERIFIED: 'Email address updated and verified!',
  blockToggled: (name, isBlocked) =>
    isBlocked ? `${name} has been blocked` : `${name} has been unblocked`,
});

export const ADDRESS_MESSAGES = Object.freeze({
  ADDED: 'Address added successfully',
  UPDATED: 'Address updated successfully',
  DELETED: 'Address deleted successfully',
  NOT_FOUND: 'Address not found',
  PIN_SERVICE_UNAVAILABLE:
    'PIN code lookup service is unavailable right now. Please enter city and state manually.',
  PIN_SERVICE_UNREACHABLE:
    'Unable to reach PIN code lookup service. Please enter city and state manually.',
  PIN_RECORDS_NOT_FOUND: 'No postal records found for this PIN code',
});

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
});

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
  RETURN_REASON_REQUIRED: 'Please provide a reason for returning the order',
  RETURN_ALREADY_REQUESTED: 'A return has already been submitted for this order',
  RETURNED: 'Return request submitted successfully',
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
});

export const VALIDATION_MESSAGES = Object.freeze({
  REQUIRED_FIELDS: 'All required fields must be filled',
  FULL_NAME_REQUIRED: 'Full name is required',
  FULL_NAME_INVALID:
    'Full name may only contain letters, spaces, dots, hyphens, or apostrophes',
  EMAIL_REQUIRED: 'Email address is required',
  EMAIL_INVALID: 'Please enter a valid email address',
  PHONE_REQUIRED: 'Mobile number is required',
  PHONE_INVALID: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9',
  PASSWORDS_MISMATCH: 'Passwords do not match',
  PASSWORD_SPACES: 'Password cannot contain spaces',
  PASSWORD_CASE: 'Password must include both uppercase and lowercase letters',
  PASSWORD_NUMBER: 'Password must include at least one number',
  PASSWORD_SYMBOL: 'Password must include at least one special character',
  CITY_REQUIRED: 'Town / City is required',
  CITY_INVALID:
    'Town / City may only contain letters, spaces, dots, hyphens, or apostrophes',
  STATE_REQUIRED: 'State is required',
  STATE_INVALID: 'Please select a valid Indian state or union territory',
  PIN_REQUIRED: 'PIN code is required',
  PIN_INVALID: 'Enter a valid 6-digit Indian PIN code (cannot start with 0)',
  ADDRESS_LABEL_INVALID: 'Address label must be Home, Work, or Other',
  CATEGORY_NAME_REQUIRED: 'Category name is required',
  CATEGORY_SLUG_REQUIRED: 'Valid category slug is required',
  PRODUCT_NAME_LENGTH: 'Product name must be between 2 and 120 characters',
  PRODUCT_NAME_CHARS: 'Product name cannot contain special characters',
  SKU_INVALID: 'SKU can only contain letters, numbers, and hyphens',
  BRAND_INVALID: 'Brand cannot contain special characters',
  CATEGORY_REQUIRED: 'Category is required',
  REGULAR_PRICE_POSITIVE: 'Regular price (MRP) must be greater than 0',
  SALE_PRICE_POSITIVE: 'Sale price must be greater than 0',
  STOCK_WHOLE_NUMBER: 'Stock must be a non-negative whole number',
  MAX_ORDER_QTY_RANGE: 'Max order quantity must be between 1 and 20',
  fullNameMin: (min) => `Full name must be at least ${min} characters`,
  fullNameMax: (max) => `Full name must not exceed ${max} characters`,
  passwordMin: (min) => `Password must be at least ${min} characters`,
  passwordMax: (max) => `Password must not exceed ${max} characters`,
  invalidObjectId: (label) => `Invalid ${label} ID`,
  fieldRequired: (label) => `${label} is required`,
  fieldMin: (label, min) => `${label} must be at least ${min} characters`,
  fieldMax: (label, max) => `${label} must not exceed ${max} characters`,
  fieldInvalidChars: (label) => `${label} contains invalid characters`,
  cityMin: (min) => `Town / City must be at least ${min} characters`,
  cityMax: (max) => `Town / City must not exceed ${max} characters`,
  categoryNameRange: (min, max) =>
    `Category name must be between ${min} and ${max} characters`,
  categoryDescMax: (max) => `Description must not exceed ${max} characters`,
  variantColorChars: (color) => `Color "${color}" cannot contain special characters`,
  variantTierChars: (tier) => `Tier "${tier}" cannot contain special characters`,
  variantSkuInvalid: (sku) =>
    `Variant SKU "${sku}" can only contain letters, numbers, and hyphens`,
  variantMrpPositive: (label) => `Variant "${label}" MRP must be greater than 0`,
  variantSalePositive: (label) =>
    `Variant "${label}" selling price must be greater than 0`,
  variantSaleExceedsMrp: (label) =>
    `Variant "${label}" selling price cannot exceed MRP`,
  variantStockWholeNumber: (label) =>
    `Variant "${label}" stock must be a non-negative whole number`,
  variantMaxOrderQtyRange: (label) =>
    `Variant "${label}" max order quantity must be between 1 and 20`,
});

export const SYSTEM_MESSAGES = Object.freeze({
  API_RUNNING: 'Mobifys API is running',
  INTERNAL_SERVER_ERROR: 'Internal Server Error',
  FILE_SIZE_LIMIT: 'Uploaded file must be under 2 MB',
  routeNotFound: (url) => `Route Not Found - ${url}`,
  invalidCast: (path, value) => `Invalid ${path}: ${value}`,
  duplicateField: (field) => `${field} already exists`,
});