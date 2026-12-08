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
 * 店长绑定：校验管理码，把当前 openid 写入 admins 表
 * 绑定之后 getMe 就会返回 role = 'admin'，不需要每次再输口令
 *
 * 前端：call('bindAdmin', { code })
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()

  if (String(event.code || '') !== ADMIN_CODE) {
    return { code: 401, message: '管理码不正确' }
  }

  await ensureCollection('admins')

  const found = await db.collection('admins').where({ openid: OPENID }).limit(1).get()
  if (found.data.length === 0) {
    await db.collection('admins').add({
      data: { openid: OPENID, created_at: db.serverDate() }
    })
  }

  return { code: 0, data: { isAdmin: true } }
}
