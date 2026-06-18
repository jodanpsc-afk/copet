const { AppError } = require('./errors');

function json(res, status, data, headers = {}) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Request-Id',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    ...headers,
  });
  res.end(payload);
}

function ok(res, data = null, meta = undefined) {
  json(res, 200, { success: true, data, ...(meta ? { meta } : {}) });
}

function created(res, data = null) {
  json(res, 201, { success: true, data });
}

function fail(res, error) {
  if (error instanceof AppError) {
    return json(res, error.status, { success: false, error: { code: error.code, message: error.message, details: error.details } });
  }
  console.error(error);
  return json(res, 500, { success: false, error: { code: 'INTERNAL_ERROR', message: '服务器暂时开小差了，请稍后重试' } });
}

module.exports = { json, ok, created, fail };
