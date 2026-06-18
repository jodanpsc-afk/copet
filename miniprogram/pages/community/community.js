const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { channels: ['晒宠日常','新手求助','健康护理','宠物饮食','好物分享','同城宠友','治愈故事'], channel: '', posts: [] },
  onShow() { if (requireLogin('/pages/community/community')) this.load(); },
  async load() { const url = this.data.channel ? `/api/community/posts?channel=${encodeURIComponent(this.data.channel)}` : '/api/community/posts'; const posts = await request({ url }); this.setData({ posts }); },
  setChannel(e) { this.setData({ channel: e.currentTarget.dataset.channel }); this.load(); },
  goPost() { wx.navigateTo({ url: '/pages/community-post/community-post' }); },
  goDetail(e) { wx.navigateTo({ url: `/pages/community-detail/community-detail?post_id=${e.currentTarget.dataset.id}` }); }
});
