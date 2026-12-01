const { call } = require('../../utils/cloud')

Page({
  data: {
    order: null,
    loading: true
  },

  orderId: '',

  onLoad(options) {
    this.orderId = options.id
    const cached = (getApp().globalData.orders || []).filter(function (o) {
      return o._id === options.id
    })[0]
    if (cached) {
      this.setData({ order: cached, loading: false })
    }
    this.refresh()
  },

  refresh() {
    const self = this
    return call('getOrders')
      .then(function (orders) {
        getApp().globalData.orders = orders
        const order = orders.filter(function (o) {
          return o._id === self.orderId
        })[0] || null
        self.setData({ order: order, loading: false })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
        self.setData({ loading: false })
      })
  },

  onConfirm() {
    const self = this
    wx.showModal({
      title: '确认完成',
      content: '确认这次服务已经完成？',
      success: function (res) {
        if (!res.confirm) {
          return
        }
        wx.showLoading({ title: '提交中' })
        call('confirmOrder', { orderId: self.orderId })
          .then(function () {
            wx.hideLoading()
            wx.showToast({ title: '已确认完成' })
            self.refresh()
          })
          .catch(function (err) {
            wx.hideLoading()
            wx.showToast({ title: err.message || '确认失败', icon: 'none' })
          })
      }
    })
  }
})
