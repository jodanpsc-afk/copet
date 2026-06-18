App({
  globalData: {
    token: '',
    user: null,
    currentPet: null
  },
  onLaunch() {
    this.globalData.token = wx.getStorageSync('token') || '';
    this.globalData.user = wx.getStorageSync('user') || null;
    this.globalData.currentPet = wx.getStorageSync('currentPet') || null;
  }
});
