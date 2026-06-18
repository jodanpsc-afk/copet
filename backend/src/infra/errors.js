class AppError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function assert(condition, status, code, message, details) {
  if (!condition) throw new AppError(status, code, message, details);
}

function notFound(message = 'Resource not found') {
  throw new AppError(404, 'NOT_FOUND', message);
}

module.exports = { AppError, assert, notFound };
