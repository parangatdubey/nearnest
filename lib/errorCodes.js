const ErrorCodes = {
  OCCUPANCY_CONFLICT: 'OCCUPANCY_CONFLICT', // Multiple active occupancies
  NO_ACTIVE_OCCUPANCY: 'NO_ACTIVE_OCCUPANCY', // No active occupancy found
  INVALID_UNIT: 'INVALID_UNIT', // Unit does not match occupancy
  UNAUTHORIZED_PARENT: 'UNAUTHORIZED_PARENT', // Parent not linked to child
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
};

module.exports = ErrorCodes;
