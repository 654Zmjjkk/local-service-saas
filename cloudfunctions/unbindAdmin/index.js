const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 解除店长绑定：只删除自己的 openid 记录
 * 前端：call('unbindAdmin')
 *
 * 说明：只能删自己，删不了别人（where 里写死了 OPENID）
 */
exports.main = async () => {
  const { OPENID } = cloud.getWXContext()

  try {
    await db.collection('admins').where({ openid: OPENID }).remove()
  } catch (err) {
    // 集合不存在等情况，视为已解绑
  }

  return { code: 0, data: { unbound: true } }
}
