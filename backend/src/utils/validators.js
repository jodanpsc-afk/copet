const { AppError } = require('../infra/errors');

function required(value, field, label = field) {
  if (value === undefined || value === null || value === '') throw new AppError(400, 'VALIDATION_ERROR', `${label}不能为空`, { field });
  return value;
}

function oneOf(value, allowed, field) {
  if (value === undefined || value === null || value === '') return value;
  if (!allowed.includes(value)) throw new AppError(400, 'VALIDATION_ERROR', `${field}不在允许范围内`, { field, allowed });
  return value;
}

function nonNegativeNumber(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new AppError(400, 'VALIDATION_ERROR', `${field}必须为非负数字`, { field });
  return number;
}

function validDate(value, field, { allowFuture = true } = {}) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new AppError(400, 'VALIDATION_ERROR', `${field}不是有效日期`, { field });
  if (!allowFuture && date > new Date()) throw new AppError(400, 'VALIDATION_ERROR', `${field}不能是未来日期`, { field });
  return date.toISOString().slice(0, 10);
}

function sanitizeText(value, max = 5000) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

function maskPhone(phone) {
  if (!phone) return '';
  const str = String(phone);
  if (str.length < 7) return '****';
  return `${str.slice(0, 3)}****${str.slice(-4)}`;
}

module.exports = { required, oneOf, nonNegativeNumber, validDate, sanitizeText, maskPhone };
