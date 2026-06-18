const { URL } = require('url');
const { fail, json } = require('./response');
const { parseBody, getBearer } = require('./request');
const { verifyToken } = require('./token');
const store = require('./store');

function compile(path) {
  const keys = [];
  const pattern = path
    .split('/')
    .map((part) => {
      if (part.startsWith(':')) {
        keys.push(part.slice(1));
        return '([^/]+)';
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${pattern}$`), keys };
}

class Router {
  constructor() {
    this.routes = [];
  }

  add(method, path, handler, options = {}) {
    const compiled = compile(path);
    this.routes.push({ method, path, handler, options, ...compiled });
  }

  get(path, handler, options) { this.add('GET', path, handler, options); }
  post(path, handler, options) { this.add('POST', path, handler, options); }
  put(path, handler, options) { this.add('PUT', path, handler, options); }
  patch(path, handler, options) { this.add('PATCH', path, handler, options); }
  delete(path, handler, options) { this.add('DELETE', path, handler, options); }

  async handle(req, res) {
    if (req.method === 'OPTIONS') {
      return json(res, 204, null);
    }

    const parsedUrl = new URL(req.url, 'http://localhost');
    const route = this.routes.find((item) => item.method === req.method && item.regex.test(parsedUrl.pathname));
    if (!route) return json(res, 404, { success: false, error: { code: 'ROUTE_NOT_FOUND', message: '接口不存在' } });

    try {
      const match = route.regex.exec(parsedUrl.pathname);
      const params = {};
      route.keys.forEach((key, index) => { params[key] = decodeURIComponent(match[index + 1]); });

      const token = getBearer(req);
      const payload = verifyToken(token);
      const currentUser = payload?.user_id ? store.get('users', payload.user_id) : null;
      const activeSession = token && currentUser ? store.find('sessions', (row) => row.user_id === currentUser.id && row.token === token && row.status === 'active') : null;
      if (route.options.auth !== false && (!currentUser || !activeSession)) {
        return json(res, 401, { success: false, error: { code: 'UNAUTHORIZED', message: '请先登录后再继续' } });
      }

      const ctx = {
        req,
        res,
        method: req.method,
        path: parsedUrl.pathname,
        params,
        query: Object.fromEntries(parsedUrl.searchParams.entries()),
        body: await parseBody(req),
        user: currentUser,
      };

      return await route.handler(ctx);
    } catch (error) {
      return fail(res, error);
    }
  }
}

module.exports = Router;
