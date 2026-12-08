const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 申请加入抢单池
 * 新申请一律 status = 0（待审核），必须店长通过后才能抢单
 * 前端：call('bindCarrier', { nickname }) -> { carrierId, nickname, status }
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const nickname = String(event.nickname || '').trim()

  if (!nickname) {
    return { code: 400, message: '请先填写昵称' }
  }
  if (nickname.length > 12) {
    return { code: 400, message: '昵称不要超过 12 个字' }
  }

  const col = db.collection('carriers')
  const found = await col.where({ openid: OPENID }).limit(1).get()

  if (found.data.length > 0) {
    const carrier = found.data[0]
    // 已申请过：只允许改昵称，状态不变（避免被拒绝的人靠改名绕过审核）
    // 例外：主动退出过的（status=3）重新申请时，回到「待审核」
    const patch = { nickname: nickname }
    let nextStatus = Number(carrier.status)
    if (nextStatus === 3) {
      patch.status = 0
      nextStatus = 0
    }
    await col.doc(carrier._id).update({ data: patch })
    return {
      code: 0,
      data: { carrierId: carrier._id, nickname: nickname, status: nextStatus }
    }
  }

  const add = await col.add({
    data: {
      openid: OPENID,
      nickname: nickname,
      shop_id: 'demo-shop',
      commission_rate: 60,
      status: 0, // 0 待审核 / 1 已通过 / 2 已拒绝
      created_at: db.serverDate()
    }
  })

  return {
    code: 0,
    data: { carrierId: add._id, nickname: nickname, status: 0 }
  }
}
