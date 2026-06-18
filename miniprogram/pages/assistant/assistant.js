const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { pet: null, input: '', messages: [], sending: false, quick: ['不吃饭怎么办', '什么时候驱虫', '能不能吃葡萄'] },
  async onShow() {
    if (!requireLogin('/pages/assistant/assistant')) return;
    const petId = wx.getStorageSync('pendingAiPetId');
    if (petId) {
      wx.removeStorageSync('pendingAiPetId');
      const detail = await request({ url: `/api/pets/${petId}` });
      this.setData({ pet: detail.pet });
    } else {
      this.setData({ pet: wx.getStorageSync('currentPet') });
    }
  },
  onInput(e) { this.setData({ input: e.detail.value }); },
  useQuick(e) { this.setData({ input: e.currentTarget.dataset.q }); this.send(); },
  async send() {
    const question = this.data.input.trim();
    if (!question) return;
    const messages = [...this.data.messages, { role: 'user', content: question }];
    this.setData({ messages, input: '', sending: true });
    try {
      const res = await request({ url: '/api/ai/chat', method: 'POST', data: { pet_id: this.data.pet?.id, question } });
      this.setData({ messages: [...messages, { role: 'assistant', content: res.answer }] });
    } finally { this.setData({ sending: false }); }
  }
});
