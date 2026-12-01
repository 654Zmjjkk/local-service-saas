const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 我的订单：只返回当前用户（openid）自己的订单
 * 前端：call('getOrders')  ->  [order...]
 */
exports.main = async () => {
  const { OPENID } = cloud.getWXContext()

  const res = await db
    .collection('orders')
    .where({ openid: OPENID })
    .orderBy('created_at', 'desc')
    .limit(50)
    .get()

  return { code: 0, data: res.data }
}
