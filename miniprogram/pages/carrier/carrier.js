const { call } = require('../../utils/cloud')

Page({
  data: {
    carrier: null,
    approved: false,
    pool: [],
    tasks: [],
    nickname: '',
    loading: true
  },

  onShow() {
    this.refresh()
  },

  refresh() {
    const self = this
    return call('getCarrierData')
      .then(function (d) {
        self.setData({
          carrier: d.carrier,
          approved: !!d.approved,
          pool: d.pool || [],
          tasks: d.tasks || [],
          loading: false
        })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
        self.setData({ loading: false })
      })
  },

  onNickInput(e) {
    this.setData({ nickname: e.detail.value })
  },

  onJoin() {
    const self = this
    const nickname = (self.data.nickname || '').trim()
    if (!nickname) {
      wx.showToast({ title: '先起个名字', icon: 'none' })
      return
    }
    wx.showLoading({ title: '提交中' })
    call('bindCarrier', { nickname: nickname })
      .then(function (res) {
        wx.hideLoading()
        if (res.status === 1) {
          wx.showToast({ title: '已加入抢单池' })
        } else {
          wx.showToast({ title: '已提交，等待店长审核', icon: 'none' })
        }
        self.refresh()
      })
      .catch(function (err) {
        wx.hideLoading()
        wx.showToast({ title: err.message || '提交失败', icon: 'none' })
      })
  },

  onAction(e) {
    const self = this
    const action = e.currentTarget.dataset.action
    const id = e.currentTarget.dataset.id
    wx.showLoading({ title: '处理中' })
    call('taskAction', { action: action, orderId: id })
      .then(function () {
        wx.hideLoading()
        self.refresh()
      })
      .catch(function (err) {
        wx.hideLoading()
        wx.showToast({ title: err.message || '操作失败', icon: 'none' })
      })
  },

  goDetail(e) {
    wx.navigateTo({ url: '/pages/orderDetail/orderDetail?id=' + e.currentTarget.dataset.id })
  }
})
