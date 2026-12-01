const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 用户确认服务完成：待确认 -> 已完成
 * 只能确认「属于自己」且状态为「待确认」的订单
 * 前端：call('confirmOrder', { orderId })
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const orderId = event.orderId

  if (!orderId) {
    return { code: 400, message: '缺少订单 id' }
  }

  const res = await db
    .collection('orders')
    .where({ _id: orderId, openid: OPENID, status: '待确认' })
    .update({ data: { status: '已完成', finished_at: db.serverDate() } })

  if (!res.stats || res.stats.updated === 0) {
    return { code: 409, message: '订单状态不允许确认，请刷新' }
  }

  return { code: 0, data: { status: '已完成' } }
}
