const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 下单
 * 前端：call('createOrder', { packetId, mockPay })  ->  { orderId, orderNo }
 *
 * 注意：
 * 1. 金额一律以服务端读到的套餐价格为准，不信任前端传值
 * 2. 套餐信息写入 packet_snapshot 快照，套餐后续改价不影响历史订单
 * 3. mockPay 仅为未接入支付时跑通用，上线前必须删除该分支
 */
exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  const packetId = event.packetId

  if (!packetId) {
    return { code: 400, message: '缺少套餐 id' }
  }

  const packetRes = await db.collection('packets').doc(packetId).get().catch(() => null)
  const packet = packetRes && packetRes.data
  if (!packet) {
    return { code: 404, message: '套餐不存在' }
  }
  // 已下架的商品不允许下单（否则从前端仍可下单成功）
  if (Number(packet.status) !== 1) {
    return { code: 400, message: '该商品已下架' }
  }

  const mockPay = !!event.mockPay
  const orderNo = 'O' + Date.now() + Math.floor(Math.random() * 900 + 100)

  const add = await db.collection('orders').add({
    data: {
      order_no: orderNo,
      shop_id: packet.shop_id || '',
      openid: OPENID,
      packet_id: packetId,
      packet_snapshot: {
        title: packet.title,
        price: packet.price,
        duration_min: packet.duration_min
      },
      amount: packet.price,
      status: mockPay ? '待派单' : '待支付',
      pay_status: mockPay ? 1 : 0,
      carrier_id: '',
      created_at: db.serverDate()
    }
  })

  return { code: 0, data: { orderId: add._id, orderNo: orderNo } }
}
