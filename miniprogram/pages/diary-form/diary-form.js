const { request } = require('../../utils/request');
const { chooseAndUpload } = require('../../utils/media');

Page({
  data: { pet: null, content: '', mood: '被治愈', visibility: 'private', media: [], uploadText: '添加图片/视频', saving: false },
  async onLoad(options) {
    const petId = options.pet_id;
    let pet = wx.getStorageSync('currentPet');
    if (petId) {
      const detail = await request({ url: `/api/pets/${petId}` });
      pet = detail.pet;
    }
    this.setData({ pet: pet || null, content: wx.getStorageSync('diaryDraft') || '' });
  },
  onInput(e) { this.setData({ content: e.detail.value }); wx.setStorageSync('diaryDraft', e.detail.value); },
  toggleVisibility() { this.setData({ visibility: this.data.visibility === 'private' ? 'public' : 'private' }); },
  async chooseMedia() {
    this.setData({ uploadText: '上传中...' });
    try {
      const media = await chooseAndUpload({ count: 3, mediaType: ['image', 'video'], bizType: 'diary', visibility: this.data.visibility });
      this.setData({ media: [...this.data.media, ...media], uploadText: `已上传 ${this.data.media.length + media.length} 个` });
    } catch (e) {
      this.setData({ uploadText: '上传失败，点我重试' });
    }
  },
  saveDraft() { wx.setStorageSync('diaryDraft', this.data.content); wx.showToast({ title: '已保存草稿' }); },
  async submit() {
    if (!this.data.pet?.id) return wx.showToast({ title: '请先创建宠物档案', icon: 'none' });
    if (!this.data.content) return wx.showToast({ title: '请填写文字记录', icon: 'none' });
    this.setData({ saving: true });
    try {
      await request({ url: '/api/diaries', method: 'POST', data: { pet_ids: [this.data.pet.id], content: this.data.content, mood: this.data.mood, visibility: this.data.visibility, type: '日常记录', topic_tags: ['日常记录'], media_ids: this.data.media.map((m) => m.id) } });
      wx.removeStorageSync('diaryDraft');
      wx.showToast({ title: '发布成功' });
      wx.switchTab({ url: '/pages/record/record' });
    } finally { this.setData({ saving: false }); }
  }
});
