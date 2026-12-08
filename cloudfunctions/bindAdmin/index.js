const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 管理码：优先读云函数环境变量 ADMIN_CODE（推荐），未配置时回退到演示口令
const ADMIN_CODE = process.env.ADMIN_CODE || '888888'

async function ensureCollection(name) {
  try {
    await db.createCollection(name)
  } catch (err) {
    // 已存在，忽略
  }
}

/**
 * 店长绑定（一次性引导通道）
 *
 * 规则（按顺序）：
 * 1. 已经是店长           → 直接返回成功（幂等，不重复写入）
 * 2. admins 表已有其他人   → 拒绝：口令通道永久关闭，只能由现有店长后台添加
 * 3. admins 表为空 + 口令对 → 登记为第一个店长（created_by = bootstrap）
 * 4. 口令错              → 拒绝
 *
 * 这样「口令泄露」的风险窗口只剩首次部署那一次。
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()

  await ensureCollection('admins')

  // ① 我已经是店长：幂等返回，避免重复绑定报错
  const me = await db.collection('admins').where({ openid: OPENID }).limit(1).get()
  if (me.data.length > 0) {
    return { code: 0, data: { isAdmin: true, already: true } }
  }

  // ② 已经有店长：口令通道关闭
  const total = await db.collection('admins').count()
  if (total.total > 0) {
    return { code: 403, message: '已有店长，请联系现有店长在后台添加' }
  }

  // ③ 校验口令
  if (String(event.code || '') !== ADMIN_CODE) {
    return { code: 401, message: '管理码不正确' }
  }

  // ④ 登记第一个店长
  await db.collection('admins').add({
    data: {
      openid: OPENID,
      created_by: 'bootstrap',
      created_at: db.serverDate()
    }
  })

  return { code: 0, data: { isAdmin: true, firstAdmin: true } }
}
