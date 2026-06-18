const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { messages: [], type: '' },
  onShow() { if (requireLogin('/pages/messages/messages')) this.load(); },
  async load() { const url = this.data.type ? `/api/messages?type=${this.data.type}` : '/api/messages'; this.setData({ messages: await request({ url }) }); },
  async read(e) { await request({ url: `/api/messages/${e.currentTarget.dataset.id}/read`, method: 'POST' }); this.load(); },
  async readAll() { await request({ url: '/api/messages/read-all', method: 'POST' }); this.load(); }
});
