const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');
const { chooseAndUpload } = require('../../utils/media');

Page({
  data: { name: '', type: '猫', gender: '未知', breed: '', birth_date: '', home_date: '', weight: '', avatar: '', types: ['猫','狗','兔','仓鼠','鸟','异宠','其他'], genders: ['公','母','未知'], saving: false },
  onLoad() { requireLogin('/pages/pet-form/pet-form'); },
  onInput(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },
  onType(e) { this.setData({ type: this.data.types[e.detail.value] }); },
  onGender(e) { this.setData({ gender: this.data.genders[e.detail.value] }); },
  onDate(e) { this.setData({ [e.currentTarget.dataset.field]: e.detail.value }); },
  async chooseAvatar() {
    try {
      const media = await chooseAndUpload({ count: 1, mediaType: ['image'], bizType: 'pet_avatar', visibility: 'private' });
      if (media[0]) this.setData({ avatar: media[0].url });
    } catch (e) {}
  },
  async submit() {
    if (!this.data.name) return wx.showToast({ title: '请填写宠物昵称', icon: 'none' });
    this.setData({ saving: true });
    try {
      const pet = await request({ url: '/api/pets', method: 'POST', data: this.data });
      wx.setStorageSync('currentPet', pet);
      wx.showToast({ title: '创建成功' });
      wx.switchTab({ url: '/pages/home/home' });
    } finally { this.setData({ saving: false }); }
  }
});
