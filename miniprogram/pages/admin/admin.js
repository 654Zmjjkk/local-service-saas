const { call } = require('../../utils/cloud')

Page({
  data: {
    authorized: false,
    isAdmin: false,
    code: '',
    period: 'week',
    items: [],
    orderCount: 0,
    totalAmount: 0,
    settlements: [],
    packets: [],
    carriers: []
  },

  onLoad() {
    this.bootstrap()
  },

  /**
   * 进入页面先问服务端"我是谁"
   * - 已是店长且有缓存口令 → 直接进后台
   * - 已是店长但没口令     → 要求解锁（只为调用管理接口）
   * - 还不是店长           → 展示绑定表单（输入管理码后写入 admins）
   */
  bootstrap() {
    const self = this
    return call('getMe')
      .then(function (me) {
        const isAdmin = me.role === 'admin'
        const saved = wx.getStorageSync('admin_code')
        self.setData({ isAdmin: isAdmin })
        if (isAdmin && saved) {
          self.setData({ authorized: true, code: saved })
          self.loadAll()
        }
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
      })
  },

  onCodeInput(e) {
    this.setData({ code: e.detail.value })
  },

  onAuth() {
    const self = this
    const code = (this.data.code || '').trim()
    if (!code) {
      wx.showToast({ title: '请输入管理码', icon: 'none' })
      return
    }

    wx.showLoading({ title: '验证中' })

    if (this.data.isAdmin) {
      // 已绑定：只校验口令能否调用管理接口
      call('settlement', { code: code, action: 'stats', period: this.data.period })
        .then(function () {
          wx.hideLoading()
          wx.setStorageSync('admin_code', code)
          self.setData({ authorized: true })
          self.loadAll()
        })
        .catch(function (err) {
          wx.hideLoading()
          wx.showToast({ title: err.message || '管理码不正确', icon: 'none' })
        })
      return
    }

    // 未绑定：校验口令 + 把当前 openid 登记为店长
    call('bindAdmin', { code: code })
      .then(function () {
        wx.hideLoading()
        wx.setStorageSync('admin_code', code)
        self.setData({ authorized: true, isAdmin: true })
        wx.showToast({ title: '已绑定为店长' })
        self.loadAll()
      })
      .catch(function (err) {
        wx.hideLoading()
        wx.showToast({ title: err.message || '绑定失败', icon: 'none' })
      })
  },

  loadAll() {
    this.loadStats()
    this.loadPackets()
    this.loadCarriers()
  },

  switchPeriod(e) {
    this.setData({ period: e.currentTarget.dataset.period })
    this.loadStats()
  },

  loadStats() {
    const self = this
    return call('settlement', {
      code: this.data.code,
      action: 'stats',
      period: this.data.period
    })
      .then(function (d) {
        wx.setStorageSync('admin_code', self.data.code)
        self.setData({
          items: d.items || [],
          orderCount: d.orderCount || 0,
          totalAmount: d.totalAmount || 0,
          settlements: d.settlements || []
        })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '加载失败', icon: 'none' })
      })
  },

  loadPackets() {
    const self = this
    return call('packetAdmin', { code: this.data.code, action: 'list' })
      .then(function (list) {
        self.setData({ packets: list || [] })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '商品加载失败', icon: 'none' })
      })
  },

  loadCarriers() {
    const self = this
    return call('carrierAdmin', { code: this.data.code, action: 'list' })
      .then(function (list) {
        self.setData({ carriers: list || [] })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '打手加载失败', icon: 'none' })
      })
  },

  onApprove(e) {
    const self = this
    const id = e.currentTarget.dataset.id
    call('carrierAdmin', { code: this.data.code, action: 'approve', carrierId: id })
      .then(function () {
        wx.showToast({ title: '已通过' })
        self.loadCarriers()
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '操作失败', icon: 'none' })
      })
  },

  onReject(e) {
    const self = this
    const id = e.currentTarget.dataset.id
    call('carrierAdmin', { code: this.data.code, action: 'reject', carrierId: id })
      .then(function () {
        wx.showToast({ title: '已拒绝' })
        self.loadCarriers()
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '操作失败', icon: 'none' })
      })
  },

  onSetRate(e) {
    const self = this
    const id = e.currentTarget.dataset.id
    const current = Number(e.currentTarget.dataset.rate || 0)
    wx.showModal({
      title: '设置分成比例（%）',
      editable: true,
      placeholderText: '0 - 100',
      content: String(current),
      success: function (res) {
        if (!res.confirm) {
          return
        }
        const rate = parseFloat(res.content)
        if (isNaN(rate) || rate < 0 || rate > 100) {
          wx.showToast({ title: '比例需在 0-100 之间', icon: 'none' })
          return
        }
        call('carrierAdmin', {
          code: self.data.code,
          action: 'setRate',
          carrierId: id,
          rate: rate
        })
          .then(function () {
            wx.showToast({ title: '已更新' })
            self.loadCarriers()
          })
          .catch(function (err) {
            wx.showToast({ title: err.message || '更新失败', icon: 'none' })
          })
      }
    })
  },

  updatePacket(packetId, patch) {
    const self = this
    return call(
      'packetAdmin',
      Object.assign({ code: this.data.code, action: 'update', packetId: packetId }, patch)
    ).then(function () {
      return self.loadPackets()
    })
  },

  onChangePrice(e) {
    const id = e.currentTarget.dataset.id
    const current = Number(e.currentTarget.dataset.price || 0) / 100
    const self = this
    wx.showModal({
      title: '修改价格（元）',
      editable: true,
      placeholderText: '例如 58',
      content: String(current),
      success: function (res) {
        if (!res.confirm) {
          return
        }
        const yuan = parseFloat(res.content)
        if (!(yuan > 0)) {
          wx.showToast({ title: '价格不合法', icon: 'none' })
          return
        }
        self
          .updatePacket(id, { price: Math.round(yuan * 100) })
          .then(function () {
            wx.showToast({ title: '已更新' })
          })
          .catch(function (err) {
            wx.showToast({ title: err.message || '更新失败', icon: 'none' })
          })
      }
    })
  },

  onChangeOrigin(e) {
    const id = e.currentTarget.dataset.id
    const current = Number(e.currentTarget.dataset.origin || 0) / 100
    const self = this
    wx.showModal({
      title: '设置原价（元）',
      editable: true,
      placeholderText: '填 0 表示不显示划线价',
      content: String(current),
      success: function (res) {
        if (!res.confirm) {
          return
        }
        const yuan = parseFloat(res.content)
        if (isNaN(yuan) || yuan < 0) {
          wx.showToast({ title: '请输入合法金额', icon: 'none' })
          return
        }
        self
          .updatePacket(id, { original_price: Math.round(yuan * 100) })
          .then(function () {
            wx.showToast({ title: '原价已更新' })
          })
          .catch(function (err) {
            wx.showToast({ title: err.message || '更新失败', icon: 'none' })
          })
      }
    })
  },

  onTogglePlatform(e) {
    const id = e.currentTarget.dataset.id
    const current = e.currentTarget.dataset.platform || '端游'
    const next = current === '端游' ? '手游' : '端游'
    this.updatePacket(id, { platform: next })
      .then(function () {
        wx.showToast({ title: '已改为' + next })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '操作失败', icon: 'none' })
      })
  },

  onToggle(e) {
    const id = e.currentTarget.dataset.id
    const status = Number(e.currentTarget.dataset.status) === 1 ? 0 : 1
    this.updatePacket(id, { status: status })
      .then(function () {
        wx.showToast({ title: status === 1 ? '已上架' : '已下架' })
      })
      .catch(function (err) {
        wx.showToast({ title: err.message || '操作失败', icon: 'none' })
      })
  },

  onChangeCover(e) {
    const id = e.currentTarget.dataset.id
    const self = this
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sizeType: ['compressed'],
      success: function (res) {
        wx.showLoading({ title: '上传中' })
        wx.cloud.uploadFile({
          cloudPath: 'covers/' + Date.now() + '_' + id + '.jpg',
          filePath: res.tempFiles[0].tempFilePath,
          success: function (up) {
            self
              .updatePacket(id, { cover: up.fileID })
              .then(function () {
                wx.hideLoading()
                wx.showToast({ title: '封面已更新' })
              })
              .catch(function (err) {
                wx.hideLoading()
                wx.showToast({ title: err.message || '更新失败', icon: 'none' })
              })
          },
          fail: function () {
            wx.hideLoading()
            wx.showToast({ title: '上传失败', icon: 'none' })
          }
        })
      }
    })
  },

  onGenerate() {
    const self = this
    wx.showLoading({ title: '生成中' })
    call('settlement', {
      action: 'generate',
      code: this.data.code,
      period: this.data.period
    })
      .then(function () {
        wx.hideLoading()
        wx.showToast({ title: '结算单已生成' })
        self.loadStats()
      })
      .catch(function (err) {
        wx.hideLoading()
        wx.showToast({ title: err.message || '生成失败', icon: 'none' })
      })
  }
})
