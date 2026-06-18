const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { user: null },
  onShow() { if (requireLogin('/pages/mine/mine')) this.load(); },
  async load() { this.setData({ user: await request({ url: '/api/users/me' }) }); },
  go(e) { const url = e.currentTarget.dataset.url; if (url) wx.navigateTo({ url }); },
  async logout() {
    try { await request({ url: '/api/auth/logout', method: 'POST' }); } catch (e) {}
    wx.removeStorageSync('token');
    wx.removeStorageSync('user');
    wx.removeStorageSync('currentPet');
    wx.showToast({ title: '已退出' });
    wx.navigateTo({ url: '/pages/login/login' });
  }
});
