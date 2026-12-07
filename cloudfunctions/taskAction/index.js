const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 状态流转规则：只允许按顺序推进
const RULES = {
  accept: { from: '待派单', to: '已接单' },
  start: { from: '已接单', to: '服务中' },
  finish: { from: '服务中', to: '待确认' }
}

/**
 * 抢单 / 开始服务 / 完成服务
 * 前端：call('taskAction', { action: 'accept'|'start'|'finish', orderId })
 *
 * 关键设计：抢单用「带条件的原子更新」
 *   where({ _id, status: '待派单' }).update(...)
 * 数据库只会让其中一个请求成功，其余 updated === 0
 * —— 这就是防并发抢单的核心，不需要加锁
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const action = event.action
  const orderId = event.orderId

  const rule = RULES[action]
  if (!rule) {
    return { code: 400, message: '不支持的操作' }
  }
  if (!orderId) {
    return { code: 400, message: '缺少订单 id' }
  }

  const meRes = await db.collection('carriers').where({ openid: OPENID }).limit(1).get()
  const carrier = meRes.data[0]
  if (!carrier) {
    return { code: 403, message: '请先申请加入抢单池' }
  }
  if (Number(carrier.status) !== 1) {
    return { code: 403, message: '你的打手申请还没通过审核' }
  }

  const where = { _id: orderId, status: rule.from }
  const data = { status: rule.to }

  if (action === 'accept') {
    // 抢单：记录接单人
    where.status = '待派单'
    // 不允许抢自己下的单（放进 where 条件里，保证判断与更新是原子的）
    where.openid = _.neq(OPENID)
    data.carrier_id = carrier._id
    data.carrier_openid = OPENID
    data.carrier_name = carrier.nickname
    data.assigned_at = db.serverDate()
  } else {
    // start / finish：只有接单本人能推进自己的单
    // （放进 where 条件里，判断与更新才是原子的）
    where.carrier_openid = OPENID
    if (action === 'finish') {
      data.served_at = db.serverDate()
    }
  }

  const res = await db.collection('orders').where(where).update({ data })

  if (!res.stats || res.stats.updated === 0) {
    return {
      code: 409,
      message: action === 'accept' ? '手慢了，这单已被别人抢走' : '订单状态已变化，请刷新'
    }
  }

  return { code: 0, data: { status: rule.to } }
}
