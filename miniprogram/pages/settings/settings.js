const { request } = require('../../utils/request');

Page({
  data: { user: null },
  async onShow() { this.setData({ user: await request({ url: '/api/users/me' }) }); },
  async toggle(e) {
    const key = e.currentTarget.dataset.key;
    const privacy = { ...(this.data.user.privacy || {}) };
    privacy[key] = !privacy[key];
    const user = await request({ url: '/api/users/me/privacy', method: 'PUT', data: privacy });
    this.setData({ user });
  },
  open(e) { wx.navigateTo({ url: `/pages/agreement/agreement?type=${e.currentTarget.dataset.type}` }); }
});
