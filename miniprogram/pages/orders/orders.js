const { call } = require('../../utils/cloud')

Page({
  data: {
    orders: [],
    loading: true
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const self = this
    return call('getOrders')
      .then(function (orders) {
        getApp().globalData.orders = orders
        self.setData({ orders: orders, loading: false })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
        self.setData({ loading: false })
      })
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/orderDetail/orderDetail?id=' + e.currentTarget.dataset.id })
  }
})
