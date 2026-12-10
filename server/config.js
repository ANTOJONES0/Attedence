import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');

function resolveAuthSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  const generated = crypto.randomBytes(32).toString('hex');
  process.env.AUTH_SECRET = generated;
  return generated;
}

function resolveMysqlConfig() {
  const urlString = (
    process.env.MYSQL_URL ||
    process.env.MYSQL_PUBLIC_URL ||
    process.env.DATABASE_URL ||
    ''
  ).trim();
  if (urlString) {
    try {
      const parsed = new URL(urlString);
      if (parsed.protocol.startsWith('mysql')) {
        return {
          host: parsed.hostname || '127.0.0.1',
          port: Number(parsed.port || 3306),
          user: decodeURIComponent(parsed.username || 'root'),
          password: decodeURIComponent(parsed.password || ''),
          database: parsed.pathname.replace(/^\//, '') || 'railway',
          ssl: process.env.MYSQL_SSL === 'true',
        };
      }
    } catch {
      // Fall back to individual env variables
    }
  }

  const rawHost = (
    process.env.MYSQLHOST ||
    process.env.MYSQL_HOST ||
    process.env.DB_HOST ||
    '127.0.0.1'
  ).trim();
  return {
    host: rawHost,
    port: Number(process.env.MYSQLPORT || process.env.MYSQL_PORT || process.env.DB_PORT || 3306),
    user: (
      process.env.MYSQLUSER ||
      process.env.MYSQL_USER ||
      process.env.DB_USER ||
      'root'
    ).trim(),
    password:
      process.env.MYSQLPASSWORD ??
      process.env.MYSQL_PASSWORD ??
      process.env.DB_PASSWORD ??
      '',
    database: (
      process.env.MYSQLDATABASE ||
      process.env.MYSQL_DATABASE ||
      process.env.DB_NAME ||
      'attendance'
    ).trim(),
    ssl: process.env.MYSQL_SSL === 'true',
  };
}

export const config = {
  port: Number(process.env.PORT || 3001),
  currencySymbol: process.env.CURRENCY_SYMBOL || '₹',
  authSecret: resolveAuthSecret(),
  mysql: resolveMysqlConfig(),
};

export function updateMysqlConfig({ host, port, user, password, database, currencySymbol }) {
  if (host) config.mysql.host = String(host).trim();
  if (port) config.mysql.port = Number(port) || 3306;
  if (user) config.mysql.user = String(user).trim();
  if (password !== undefined) config.mysql.password = String(password);
  if (database) config.mysql.database = String(database).trim();
  if (currencySymbol) config.currencySymbol = String(currencySymbol).trim();

  const lines = [
    `PORT=${config.port}`,
    '',
    '# MySQL connection settings (matching your MySQL Workbench connection)',
    `MYSQL_HOST=${config.mysql.host}`,
    `MYSQL_PORT=${config.mysql.port}`,
    `MYSQL_USER=${config.mysql.user}`,
    `MYSQL_PASSWORD=${JSON.stringify(config.mysql.password)}`,
    `MYSQL_DATABASE=${config.mysql.database}`,
    '',
    `CURRENCY_SYMBOL=${JSON.stringify(config.currencySymbol)}`,
    `AUTH_SECRET=${config.authSecret}`,
    '',
  ];
  try {
    fs.writeFileSync(envPath, lines.join('\n'), 'utf8');
  } catch {
    // Ignore write failures in read-only cloud containers
  }
}
