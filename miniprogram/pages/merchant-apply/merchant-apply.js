const { request } = require('../../utils/request');
Page({ data: { form: { service_type: '宠物服务', name: '', contact: '', description: '' } }, input(e) { this.setData({ [`form.${e.currentTarget.dataset.field}`]: e.detail.value }); }, async submit() { await request({ url: '/api/merchant-applications', method: 'POST', data: this.data.form }); wx.showToast({ title: '已提交' }); } });
