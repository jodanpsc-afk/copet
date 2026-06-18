const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { token: '', result: null },
  onLoad(options) { this.setData({ token: options.token || '' }); },
  onShow() { requireLogin(`/pages/invite-accept/invite-accept?token=${this.data.token}`); },
  async accept() { const result = await request({ url: `/api/family/invites/${this.data.token}/accept`, method: 'POST' }); wx.setStorageSync('currentPet', result.pet); this.setData({ result }); wx.showToast({ title: '已加入' }); }
});
