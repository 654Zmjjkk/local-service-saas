const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

async function ensureCollection(name) {
  try {
    await db.createCollection(name)
  } catch (err) {
    // 已存在，忽略
  }
}

/**
 * 识别当前用户的角色
 * 前端：call('getMe') -> { role, isAdmin, carrier, approved, openid }
 *
 * role:
 *   admin    店长（openid 在 admins 表里）
 *   carrier  审核通过的打手
 *   customer 其他所有人
 *
 * 注意：角色只在服务端判定，前端拿到后只用于"显示哪些入口"，
 * 真正的权限校验仍然在每个业务云函数内部做。
 */
exports.main = async () => {
  const { OPENID } = cloud.getWXContext()

  await ensureCollection('admins')

  let isAdmin = false
  try {
    const adminRes = await db.collection('admins').where({ openid: OPENID }).limit(1).get()
    isAdmin = adminRes.data.length > 0
  } catch (err) {
    isAdmin = false
  }

  const carrierRes = await db.collection('carriers').where({ openid: OPENID }).limit(1).get()
  const carrier = carrierRes.data[0] || null
  const approved = !!carrier && Number(carrier.status) === 1

  let role = 'customer'
  if (isAdmin) {
    role = 'admin'
  } else if (approved) {
    role = 'carrier'
  }

  return {
    code: 0,
    data: { role: role, isAdmin: isAdmin, carrier: carrier, approved: approved, openid: OPENID }
  }
}
