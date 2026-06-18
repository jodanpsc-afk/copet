const fs = require('fs');
const path = require('path');

function loadDotEnv(filePath = path.join(process.cwd(), '.env')) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index < 0) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadDotEnv();

const root = process.cwd();
const appEnv = process.env.APP_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';

if (appEnv !== 'development' && jwtSecret === 'dev-secret-change-me') {
  throw new Error('非 development 环境必须配置 JWT_SECRET，不能使用默认开发密钥');
}

module.exports = {
  env: appEnv,
  host: process.env.APP_HOST || '127.0.0.1',
  port: Number(process.env.APP_PORT || 3000),
  dataDir: path.resolve(root, process.env.DATA_DIR || './data'),
  uploadDir: path.resolve(root, process.env.UPLOAD_DIR || './uploads'),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || `http://127.0.0.1:${process.env.APP_PORT || 3000}`,
  jwtSecret,
  ai: {
    apiKey: process.env.AI_API_KEY || '',
    baseUrl: process.env.AI_BASE_URL || '',
    model: process.env.AI_MODEL || 'claude-opus-4-8',
  },
};
