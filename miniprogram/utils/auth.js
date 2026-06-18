const { request } = require('./request');

function isLoggedIn() {
  return !!wx.getStorageSync('token');
}

async function loginDev(profile = {}) {
  const code = `dev_${Date.now()}`;
  const result = await request({ url: '/api/auth/wechat-login', method: 'POST', auth: false, data: { code, ...profile } });
  wx.setStorageSync('token', result.token);
  wx.setStorageSync('user', result.user);
  getApp().globalData.token = result.token;
  getApp().globalData.user = result.user;
  return result;
}

function requireLogin(redirect) {
  if (isLoggedIn()) return true;
  wx.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent(redirect || '')}` });
  return false;
}

module.exports = { isLoggedIn, loginDev, requireLogin };
