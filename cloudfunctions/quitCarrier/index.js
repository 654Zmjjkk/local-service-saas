const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/**
 * 退出接单（放弃打手身份）
 * 前端：call('quitCarrier')
 *
 * 规则：
 * 1. 还有「已接单 / 服务中」的订单时不允许退出（否则订单没人能收尾）
 * 2. 退出后 status = 3，历史订单保留（carrier_name 等字段已快照在订单里）
 * 3. 想重新接单时，重新申请即可（bindCarrier 会把 status 3 重置为 0 待审核）
 */
exports.main = async () => {
  const { OPENID } = cloud.getWXContext()

  const found = await db.collection('carriers').where({ openid: OPENID }).limit(1).get()
  if (found.data.length === 0) {
    return { code: 400, message: '你还没有加入抢单池' }
  }

  const busy = await db
    .collection('orders')
    .where({
      carrier_openid: OPENID,
      status: _.in(['已接单', '服务中'])
    })
    .count()

  if (busy.total > 0) {
    return { code: 400, message: '你还有 ' + busy.total + ' 个进行中的订单，处理完才能退出' }
  }

  await db.collection('carriers').doc(found.data[0]._id).update({
    data: { status: 3, quit_at: db.serverDate() }
  })

  return { code: 0, data: { status: 3 } }
}
