const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { postId: '', post: null, comments: [], comment: '' },
  onLoad(options) { this.setData({ postId: options.post_id || '' }); },
  onShow() { if (requireLogin('/pages/community-detail/community-detail')) this.load(); },
  async load() { const post = await request({ url: `/api/community/posts/${this.data.postId}` }); const comments = await request({ url: `/api/community/posts/${this.data.postId}/comments` }); this.setData({ post, comments }); },
  input(e) { this.setData({ comment: e.detail.value }); },
  async like() { await request({ url: `/api/community/posts/${this.data.postId}/like`, method: 'POST' }); this.load(); },
  async favorite() { await request({ url: `/api/community/posts/${this.data.postId}/favorite`, method: 'POST' }); this.load(); },
  async comment() { if (!this.data.comment) return; await request({ url: `/api/community/posts/${this.data.postId}/comments`, method: 'POST', data: { content: this.data.comment } }); this.setData({ comment: '' }); this.load(); },
  async report() { await request({ url: '/api/community/reports', method: 'POST', data: { target_type: 'post', target_id: this.data.postId, reason: '用户举报' } }); wx.showToast({ title: '已举报' }); }
});
