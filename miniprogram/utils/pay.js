// 支付统一入口
// 现在处于【模拟模式】：不下单真实支付，直接返回成功，方便在没有商户号时跑通流程
// 客户主体 + 商户号就绪后，把 MOCK 改为 false，并实现下面的真实分支
const MOCK = true

function pay(order) {
  if (MOCK) {
    return Promise.resolve({ success: true, mock: true })
  }

  // 真实支付流程（待接入）：
  // 1. 云函数 createPayment 用商户号统一下单，返回 payment 参数
  // 2. wx.requestPayment(payment)
  // 3. 支付结果由云函数 payNotify 回调处理，前端只做跳转
  return Promise.reject(new Error('真实支付尚未接入'))
}

module.exports = { pay: pay, MOCK: MOCK }
