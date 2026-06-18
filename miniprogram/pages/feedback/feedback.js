const { request } = require('../../utils/request');

Page({
  data: { content: '', contact: '', saving: false },
  onInput(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },
  async submit() {
    if (!this.data.content) return wx.showToast({ title: '请填写反馈内容', icon: 'none' });
    this.setData({ saving: true });
    try { await request({ url: '/api/feedbacks', method: 'POST', data: { type: 'inner_test', content: this.data.content, contact: this.data.contact } }); wx.showToast({ title: '提交成功' }); wx.navigateBack(); }
    finally { this.setData({ saving: false }); }
  }
});
