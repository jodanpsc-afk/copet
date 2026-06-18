const { request } = require('../../utils/request');
const { requireLogin } = require('../../utils/auth');

Page({
  data: { pet: null, range: 'month', trend: null, ranges: ['week','month','year'] },
  onLoad() { this.setData({ pet: wx.getStorageSync('currentPet') || null }); },
  onShow() { if (requireLogin('/pages/health-trend/health-trend')) this.load(); },
  async load() { const pet = this.data.pet; if (!pet) return; const trend = await request({ url: `/api/health-trends?pet_id=${pet.id}&range=${this.data.range}` }); const max = Math.max(...(trend.weight_points || []).map((p) => p.weight), 1); trend.weight_points = (trend.weight_points || []).map((p) => ({ ...p, height: Math.max(12, Math.round((p.weight / max) * 160)) })); this.setData({ trend }); },
  setRange(e) { this.setData({ range: e.currentTarget.dataset.range }); this.load(); }
});
