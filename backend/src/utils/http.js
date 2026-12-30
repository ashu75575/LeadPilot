const { ObjectId } = require('mongodb');

function createHttpError(status, message, errors = []) {
  const err = new Error(message);
  err.status = status;
  err.errors = errors;
  return err;
}

function parseObjectId(value, fieldName = 'id') {
  if (typeof value !== 'string' || !ObjectId.isValid(value)) {
    throw createHttpError(400, `Invalid ${fieldName}`, [
      { field: fieldName, message: `Invalid ${fieldName} format` },
    ]);
  }
  return new ObjectId(value);
}

const MAX_SEARCH_LENGTH = 120;

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function validateSearchParam(rawValue, errors, field = 'search', maxLength = MAX_SEARCH_LENGTH) {
  const value = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (value.length > maxLength) {
    errors.push({
      field,
      message: `${field} must be ${maxLength} characters or fewer`,
    });
    return '';
  }
  return value;
}

function normalizeMobile(rawMobile) {
  if (typeof rawMobile !== 'string') {
    return '';
  }
  const digits = rawMobile.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

module.exports = {
  MAX_SEARCH_LENGTH,
  createHttpError,
  parseObjectId,
  escapeRegex,
  validateSearchParam,
  normalizeMobile,
};
