const { call } = require('../../utils/cloud')
const { pay } = require('../../utils/pay')
const config = require('../../config')

Page({
  data: {
    packet: null,
    submitting: false,
    shopWechat: config.SHOP_WECHAT
  },

  onLoad(options) {
    const id = options.id
    const list = getApp().globalData.packets || []
    const packet = list.filter(function (p) { return p._id === id })[0] || null
    this.setData({ packet: packet })
  },

  onSubmit() {
    const packet = this.data.packet
    if (!packet || this.data.submitting) {
      return
    }
    const self = this
    this.setData({ submitting: true })
    wx.showLoading({ title: '下单中' })

    call('createOrder', { packetId: packet._id, mockPay: true })
      .then(function (order) {
        return pay(order).then(function (res) {
          return { order: order, res: res }
        })
      })
      .then(function (ctx) {
        wx.hideLoading()
        if (ctx.res && ctx.res.mock) {
          wx.showToast({ title: '已下单（模拟支付）', icon: 'none' })
        }
        setTimeout(function () {
          wx.redirectTo({ url: '/pages/orderDetail/orderDetail?id=' + ctx.order.orderId })
        }, 800)
      })
      .catch(function (err) {
        wx.hideLoading()
        wx.showToast({ title: err.message || '下单失败', icon: 'none' })
        self.setData({ submitting: false })
      })
  },

  onContact() {
    const wechat = config.SHOP_WECHAT
    wx.setClipboardData({
      data: wechat,
      success: function () {
        wx.showModal({
          title: '已复制店长微信',
          content: wechat + '\n加好友时说明「来自小程序」，方便店长优先安排',
          showCancel: false
        })
      }
    })
  }
})
