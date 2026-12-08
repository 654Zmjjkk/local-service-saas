const { call } = require('../../utils/cloud')
const config = require('../../config')

const ROLE_TEXT = {
  customer: '客户',
  carrier: '接单打手',
  admin: '店长'
}

const MENUS = {
  customer: [
    { label: '申请成为打手', type: 'page', url: '/pages/carrier/carrier' },
    { label: '我的订单', type: 'tab', url: '/pages/orders/orders' },
    { label: '联系店长', type: 'contact' }
  ],
  carrier: [
    { label: '接单台', type: 'page', url: '/pages/carrier/carrier' },
    { label: '我的订单', type: 'tab', url: '/pages/orders/orders' },
    { label: '联系店长', type: 'contact' }
  ],
  admin: [
    { label: '经营看板', type: 'page', url: '/pages/admin/admin' },
    { label: '我的订单', type: 'tab', url: '/pages/orders/orders' }
  ]
}

Page({
  data: {
    role: 'customer',
    roleText: '客户',
    menus: MENUS.customer,
    openid: '',
    carrier: null,
    loading: true
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const self = this
    return call('getMe')
      .then(function (me) {
        const role = me.role || 'customer'
        self.setData({
          role: role,
          roleText: ROLE_TEXT[role],
          menus: MENUS[role],
          openid: me.openid,
          carrier: me.carrier,
          loading: false
        })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
        self.setData({ loading: false })
      })
  },

  onMenu(e) {
    const index = Number(e.currentTarget.dataset.index)
    const item = this.data.menus[index]
    if (!item) {
      return
    }
    if (item.type === 'tab') {
      wx.switchTab({ url: item.url })
    } else if (item.type === 'page') {
      wx.navigateTo({ url: item.url })
    } else if (item.type === 'contact') {
      this.copyWechat()
    }
  },

  copyWechat() {
    wx.setClipboardData({
      data: config.SHOP_WECHAT,
      success: function () {
        wx.showToast({ title: '微信号已复制', icon: 'none' })
      }
    })
  },

  goBindAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' })
  }
})
