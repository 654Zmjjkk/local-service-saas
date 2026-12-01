const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 登录：换取 openid，首次登录写入 users
 * 前端：call('login')  ->  { openid }
 */
exports.main = async (event, context) => {
  const { OPENID } = cloud.getWXContext()
  const users = db.collection('users')

  const found = await users.where({ openid: OPENID }).limit(1).get()
  if (found.data.length === 0) {
    await users.add({
      data: {
        openid: OPENID,
        nickname: '',
        avatar: '',
        created_at: db.serverDate()
      }
    })
  }

  return { code: 0, data: { openid: OPENID } }
}
