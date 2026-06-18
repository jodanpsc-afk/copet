const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');
const { chooseAndUpload } = require('../../utils/media');

Page({
  data: { pet: null, records: [], form: { mood: '治愈', content: '', visibility: 'private', media_ids: [] }, moods: ['开心','治愈','感动','平静','难过','焦虑','其他'], submitting: false },
  onLoad() { this.pet = wx.getStorageSync('currentPet') || null; this.setData({ pet: this.pet }); },
  onShow() { if (requireLogin('/pages/companionship/companionship')) this.load(); },
  async load() { const pet = this.data.pet; if (!pet) return; const records = await request({ url: `/api/companionship-records?pet_id=${pet.id}` }); this.setData({ records }); },
  input(e) { this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value }); },
  pickMood(e) { this.setData({ 'form.mood': this.data.moods[e.detail.value] }); },
  toggleVisibility() { this.setData({ 'form.visibility': this.data.form.visibility === 'public' ? 'private' : 'public' }); },
  async upload() { const media = await chooseAndUpload({ bizType: 'companionship', visibility: this.data.form.visibility }); this.setData({ 'form.media_ids': [...this.data.form.media_ids, ...media.map((m) => m.id)] }); },
  async submit() {
    if (!this.data.pet) return wx.showToast({ title: '请先选择宠物', icon: 'none' });
    this.setData({ submitting: true });
    try { await request({ url: '/api/companionship-records', method: 'POST', data: { ...this.data.form, pet_id: this.data.pet.id } }); wx.showToast({ title: '已记录' }); this.setData({ form: { mood: '治愈', content: '', visibility: 'private', media_ids: [] } }); this.load(); }
    finally { this.setData({ submitting: false }); }
  },
  async remove(e) { await request({ url: `/api/companionship-records/${e.currentTarget.dataset.id}`, method: 'DELETE' }); this.load(); }
});
