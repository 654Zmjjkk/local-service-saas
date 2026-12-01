const { call } = require('../../utils/cloud')
const config = require('../../config')

Page({
  data: {
    packets: [],
    platforms: [],
    categories: [],
    platform: '',
    category: '',
    loading: true,
    openid: '',
    shopName: config.SHOP_NAME,
    notice: config.NOTICE
  },

  onLoad() {
    this.bootstrap()
  },

  bootstrap() {
    const self = this
    const app = getApp()
    wx.showLoading({ title: '加载中' })
    return Promise.resolve(app.globalData.initPromise)
      .then(function () {
        return call('login')
      })
      .then(function (me) {
        getApp().globalData.openid = me.openid
        self.setData({ openid: me.openid })
        return call('getPackets', { platform: '', category: '' })
      })
      .then(function (d) {
        getApp().globalData.packets = d.list
        self.setData({
          packets: d.list,
          platforms: d.platforms || [],
          categories: d.categories || [],
          platform: '',
          category: '',
          loading: false
        })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
        self.setData({ loading: false })
      })
      .then(function () {
        wx.hideLoading()
      })
  },

  reload(platform, category) {
    const self = this
    return call('getPackets', { platform: platform, category: category })
      .then(function (d) {
        getApp().globalData.packets = d.list
        self.setData({
          packets: d.list,
          platforms: d.platforms || [],
          categories: d.categories || [],
          platform: platform,
          category: category
        })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
      })
  },

  switchPlatform(e) {
    const platform = e.currentTarget.dataset.p || ''
    if (platform === this.data.platform) {
      return
    }
    // 切换平台时分类重置为「全部」，避免出现空列表
    this.reload(platform, '')
  },

  switchCat(e) {
    const category = e.currentTarget.dataset.c || ''
    if (category === this.data.category) {
      return
    }
    this.reload(this.data.platform, category)
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/detail/detail?id=' + id })
  },

  goAdmin() {
    wx.navigateTo({ url: '/pages/admin/admin' })
  }
})
