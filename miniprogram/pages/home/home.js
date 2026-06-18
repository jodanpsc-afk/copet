const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { loading: true, home: null },
  onShow() { if (requireLogin('/pages/home/home')) this.load(); },
  async load() {
    this.setData({ loading: true });
    try {
      const home = await request({ url: '/api/home' });
      if (home.current_pet) wx.setStorageSync('currentPet', home.current_pet);
      this.setData({ home });
    } finally { this.setData({ loading: false }); }
  },
  goPetForm() { wx.navigateTo({ url: '/pages/pet-form/pet-form' }); },
  goPetDetail() { const id = this.data.home?.current_pet?.id; if (id) wx.navigateTo({ url: `/pages/pet-detail/pet-detail?pet_id=${id}` }); },
  goDiary() { wx.navigateTo({ url: '/pages/diary-form/diary-form' }); },
  goReminder() { wx.navigateTo({ url: '/pages/reminder-form/reminder-form' }); },
  goAI() { wx.switchTab({ url: '/pages/assistant/assistant' }); },
  goHealth() { wx.navigateTo({ url: '/pages/health/health' }); },
  goCompanionship() { wx.navigateTo({ url: '/pages/companionship/companionship' }); },
  goAnniversary() { wx.navigateTo({ url: '/pages/anniversary/anniversary' }); },
  goMessages() { wx.navigateTo({ url: '/pages/messages/messages' }); },
  goSuggestions() { wx.navigateTo({ url: '/pages/suggestions/suggestions' }); },
  async completeTodo(e) {
    const id = e.currentTarget.dataset.id;
    await request({ url: `/api/todos/${id}/complete`, method: 'POST' });
    wx.showToast({ title: '已完成' });
    this.load();
  }
});
