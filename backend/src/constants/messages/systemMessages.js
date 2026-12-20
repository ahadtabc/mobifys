// systemMessages.js: extracted from constants/messages.js

export const SYSTEM_MESSAGES = Object.freeze({
  API_RUNNING: 'Mobifys API is running',
  INTERNAL_SERVER_ERROR: 'Internal Server Error',
  FILE_SIZE_LIMIT: 'Uploaded file must be under 5 MB',
  routeNotFound: (url) => `Route Not Found - ${url}`,
  invalidCast: (path, value) => `Invalid ${path}: ${value}`,
  duplicateField: (field) => `${field} already exists`,
});
