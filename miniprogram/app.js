const config = require('./config')

App({
  globalData: {
    mock: config.MOCK,
    openid: '',
    packets: [],   // 首页加载的套餐缓存
    orders: [],    // 订单列表缓存
    initPromise: null
  },

  onLaunch() {
    if (config.MOCK) {
      console.warn('[MOCK 模式] 数据来自本地假数据；改为 config.MOCK = false 后走云开发')
      return
    }

    if (!wx.cloud) {
      console.error('当前基础库过低，请使用 2.2.3 以上版本以使用云开发能力')
      return
    }

    wx.cloud.init({
      env: config.CLOUD_ENV_ID,
      traceUser: true
    })

    // 首次启动自动初始化云数据库（建集合 + 导入示例套餐）
    // 页面会等待这个 Promise 完成后再发请求，避免集合还没建好就查询
    this.globalData.initPromise = this.ensureDatabase()
  },

  ensureDatabase() {
    // v3：本次升级新增了 platform（端游/手游）字段，需要再跑一次初始化做数据补齐
    if (wx.getStorageSync('db_ready_v3')) {
      return Promise.resolve()
    }
    return wx.cloud
      .callFunction({ name: 'initDb' })
      .then(function (res) {
        const result = (res && res.result) || {}
        if (result.code === 0) {
          wx.setStorageSync('db_ready_v3', true)
          console.log('[initDb] 数据库初始化完成', result.data)
        } else {
          console.warn('[initDb] 初始化返回异常', result)
        }
      })
      .catch(function (err) {
        // 不阻塞启动：可能集合已存在，或云函数尚未部署
        console.warn('[initDb] 初始化失败，继续尝试正常流程', err)
      })
  }
})
