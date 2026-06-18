const { request } = require('../../utils/request');
Page({ data: { doc: null }, async onLoad(options) { this.setData({ doc: await request({ url: `/api/agreement/${options.type || 'about'}`, auth: false }) }); } });
