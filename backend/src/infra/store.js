const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const config = require('../config/env');

const COLLECTIONS = [
  'users', 'sessions', 'pets', 'petMembers', 'media', 'diaries', 'healthRecords', 'feedingRecords',
  'reminders', 'todoTasks', 'aiSessions', 'aiMessages', 'eventLogs', 'feedbacks',
  'companionshipRecords', 'anniversaries', 'suggestions', 'communityPosts', 'comments', 'interactions',
  'reports', 'messages', 'adminUsers', 'adminAuditLogs', 'moderationBans', 'inviteTokens',
  'userIdentities', 'notificationSettings', 'annualReports', 'services', 'serviceFavorites',
  'serviceReviews', 'merchantApplications', 'memberships', 'membershipPlans', 'orders', 'rightUsages', 'follows'
];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

class JsonStore {
  constructor(dataDir = config.dataDir) {
    this.dataDir = dataDir;
    ensureDir(dataDir);
    for (const name of COLLECTIONS) this.ensureCollection(name);
  }

  file(name) {
    return path.join(this.dataDir, `${name}.json`);
  }

  ensureCollection(name) {
    const file = this.file(name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, '[]\n');
  }

  read(name) {
    this.ensureCollection(name);
    const text = fs.readFileSync(this.file(name), 'utf8');
    try {
      return JSON.parse(text || '[]');
    } catch (error) {
      throw new Error(`Data collection ${name} is invalid JSON: ${error.message}`);
    }
  }

  write(name, rows) {
    this.ensureCollection(name);
    fs.writeFileSync(this.file(name), JSON.stringify(rows, null, 2) + '\n');
  }

  all(name) {
    return this.read(name).filter((row) => !row.deleted_at);
  }

  find(name, predicate) {
    return this.all(name).find(predicate) || null;
  }

  filter(name, predicate) {
    return this.all(name).filter(predicate);
  }

  get(name, id) {
    return this.find(name, (row) => row.id === id);
  }

  insert(name, data) {
    const now = new Date().toISOString();
    const rows = this.read(name);
    const row = { ...data, id: data.id || randomUUID(), created_at: data.created_at || now, updated_at: data.updated_at || now };
    rows.push(row);
    this.write(name, rows);
    return row;
  }

  update(name, id, patch) {
    const rows = this.read(name);
    const index = rows.findIndex((row) => row.id === id && !row.deleted_at);
    if (index === -1) return null;
    rows[index] = { ...rows[index], ...patch, updated_at: new Date().toISOString() };
    this.write(name, rows);
    return rows[index];
  }

  softDelete(name, id) {
    return this.update(name, id, { deleted_at: new Date().toISOString() });
  }

  clear() {
    for (const name of COLLECTIONS) this.write(name, []);
  }
}

module.exports = new JsonStore();
module.exports.JsonStore = JsonStore;
module.exports.COLLECTIONS = COLLECTIONS;
