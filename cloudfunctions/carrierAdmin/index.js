const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 管理码：优先读云函数环境变量 ADMIN_CODE（推荐），未配置时回退到演示口令
const ADMIN_CODE = process.env.ADMIN_CODE || '888888'

/**
 * 店长端打手管理
 * action: list | approve | reject | setRate
 * 状态：0 待审核 / 1 已通过 / 2 已拒绝
 */
exports.main = async (event) => {
  if (String(event.code || '') !== ADMIN_CODE) {
    return { code: 401, message: '管理码不正确' }
  }

  const action = event.action || 'list'
  const col = db.collection('carriers')

  if (action === 'list') {
    const res = await col.orderBy('created_at', 'desc').limit(100).get()
    return { code: 0, data: res.data }
  }

  if (action === 'approve' || action === 'reject') {
    if (!event.carrierId) {
      return { code: 400, message: '缺少 carrierId' }
    }
    const status = action === 'approve' ? 1 : 2
    await col.doc(event.carrierId).update({
      data: { status: status, reviewed_at: db.serverDate() }
    })
    return { code: 0, data: { status: status } }
  }

  if (action === 'setRate') {
    if (!event.carrierId) {
      return { code: 400, message: '缺少 carrierId' }
    }
    const rate = Number(event.rate)
    if (!(rate >= 0 && rate <= 100)) {
      return { code: 400, message: '分成比例需在 0 到 100 之间' }
    }
    await col.doc(event.carrierId).update({ data: { commission_rate: rate } })
    return { code: 0, data: { rate: rate } }
  }

  return { code: 400, message: '未知操作' }
}
