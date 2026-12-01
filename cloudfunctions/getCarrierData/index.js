const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 接单台数据
 * 未通过审核的打手拿不到订单池，也看不到任务
 * 前端：call('getCarrierData') -> { carrier, approved, pool, tasks }
 */
exports.main = async () => {
  const { OPENID } = cloud.getWXContext()

  const meRes = await db.collection('carriers').where({ openid: OPENID }).limit(1).get()
  const carrier = meRes.data[0] || null
  const approved = !!carrier && Number(carrier.status) === 1

  let pool = []
  let tasks = []

  if (approved) {
    const poolRes = await db
      .collection('orders')
      .where({ status: '待派单' })
      .orderBy('created_at', 'asc')
      .limit(50)
      .get()
    pool = poolRes.data

    const taskRes = await db
      .collection('orders')
      .where({ carrier_openid: OPENID })
      .orderBy('created_at', 'desc')
      .limit(50)
      .get()
    tasks = taskRes.data
  }

  return {
    code: 0,
    data: {
      carrier: carrier,
      approved: approved,
      pool: pool,
      tasks: tasks
    }
  }
}
