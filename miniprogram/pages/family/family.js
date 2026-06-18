const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { pet: null, members: [], invite: null },
  onLoad() { this.setData({ pet: wx.getStorageSync('currentPet') || null }); },
  onShow() { if (requireLogin('/pages/family/family')) this.load(); },
  async load() { const pet = this.data.pet; if (!pet) return; const members = await request({ url: `/api/pets/${pet.id}/members` }); this.setData({ members }); },
  async createInvite() { const pet = this.data.pet; const invite = await request({ url: `/api/pets/${pet.id}/invites`, method: 'POST' }); this.setData({ invite }); wx.showToast({ title: '邀请已生成' }); },
  async remove(e) { const pet = this.data.pet; await request({ url: `/api/pets/${pet.id}/members/${e.currentTarget.dataset.id}`, method: 'DELETE' }); this.load(); }
});
