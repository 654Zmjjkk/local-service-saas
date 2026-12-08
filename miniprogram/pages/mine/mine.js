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
  },

  onUnbindAdmin() {
    const self = this
    wx.showModal({
      title: '解除店长绑定',
      content: '解除后需要重新输入管理码才能进入后台',
      success: function (res) {
        if (!res.confirm) {
          return
        }
        wx.showLoading({ title: '处理中' })
        call('unbindAdmin')
          .then(function () {
            wx.hideLoading()
            wx.removeStorageSync('admin_code')
            wx.showToast({ title: '已解除' })
            self.refresh()
          })
          .catch(function (err) {
            wx.hideLoading()
            wx.showToast({ title: err.message || '操作失败', icon: 'none' })
          })
      }
    })
  },

  onQuitCarrier() {
    const self = this
    wx.showModal({
      title: '退出接单',
      content: '退出后不能再接单，重新接单需要再次申请并通过审核',
      success: function (res) {
        if (!res.confirm) {
          return
        }
        wx.showLoading({ title: '处理中' })
        call('quitCarrier')
          .then(function () {
            wx.hideLoading()
            wx.showToast({ title: '已退出接单' })
            self.refresh()
          })
          .catch(function (err) {
            wx.hideLoading()
            wx.showToast({ title: err.message || '操作失败', icon: 'none' })
          })
      }
    })
  }
})
