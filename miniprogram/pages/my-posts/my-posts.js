const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');
Page({ data: { posts: [] }, onShow() { if (requireLogin('/pages/my-posts/my-posts')) this.load(); }, async load() { this.setData({ posts: await request({ url: '/api/users/me/posts' }) }); }, go(e) { wx.navigateTo({ url: `/pages/community-detail/community-detail?post_id=${e.currentTarget.dataset.id}` }); } });
