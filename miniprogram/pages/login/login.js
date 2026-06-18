const { loginDev } = require('../../utils/auth');

Page({
  data: { loading: false, redirect: '' },
  onLoad(options) { this.setData({ redirect: decodeURIComponent(options.redirect || '') }); },
  async handleLogin() {
    this.setData({ loading: true });
    try {
      await loginDev({ nickname: '小周', avatar: '/images/copet-user-a.svg' });
      wx.showToast({ title: '登录成功' });
      if (this.data.redirect) wx.redirectTo({ url: this.data.redirect });
      else wx.switchTab({ url: '/pages/home/home' });
    } finally {
      this.setData({ loading: false });
    }
  },
  goPetForm() { wx.navigateTo({ url: '/pages/pet-form/pet-form' }); },
  openAgreement(e) { wx.navigateTo({ url: `/pages/agreement/agreement?type=${e.currentTarget.dataset.type}` }); }
});
