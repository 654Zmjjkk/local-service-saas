// 统一的数据调用层
// MOCK 模式：走本地假数据 utils/mock.js（测试号、未注册 AppID 时可用）
// 云模式  ：走云函数 wx.cloud.callFunction，约定返回 { code: 0, data, message }
const config = require('../config')
const mock = require('./mock')

function call(name, data) {
  const payload = data || {}

  if (config.MOCK) {
    const fn = mock[name]
    if (!fn) {
      return Promise.reject(new Error('mock 未实现：' + name))
    }
    return Promise.resolve()
      .then(function () { return fn(payload) })
      .catch(function (err) { throw err })
  }

  return wx.cloud
    .callFunction({ name: name, data: payload })
    .then(function (res) {
      const result = (res && res.result) || {}
      if (result.code !== 0) {
        throw new Error(result.message || ('云函数 ' + name + ' 返回异常'))
      }
      return result.data
    })
    .catch(function (err) {
      if (err && err.errMsg) {
        throw new Error(err.errMsg)
      }
      throw err
    })
}

module.exports = { call: call }
