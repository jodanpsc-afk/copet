const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');
const { chooseAndUpload } = require('../../utils/media');

Page({
  data: { pet: null, channels: ['晒宠日常','新手求助','健康护理','宠物饮食','好物分享','同城宠友','治愈故事'], channel: '晒宠日常', content: '', media: [], submitting: false },
  onLoad() { this.setData({ pet: wx.getStorageSync('currentPet') || null }); },
  onShow() { requireLogin('/pages/community-post/community-post'); },
  input(e) { this.setData({ content: e.detail.value }); },
  pickChannel(e) { this.setData({ channel: this.data.channels[e.detail.value] }); },
  async upload() { const files = await chooseAndUpload({ count: 3, mediaType: ['image'], bizType: 'community_post', visibility: 'public' }); this.setData({ media: [...this.data.media, ...files] }); },
  async submit() { const pet = this.data.pet; if (!this.data.content) return wx.showToast({ title: '请填写内容', icon: 'none' }); this.setData({ submitting: true }); try { await request({ url: '/api/community/posts', method: 'POST', data: { pet_ids: pet ? [pet.id] : [], channel: this.data.channel, content: this.data.content, media_ids: this.data.media.map((m) => m.id) } }); wx.showToast({ title: '已发布' }); wx.navigateBack(); } finally { this.setData({ submitting: false }); } }
});
