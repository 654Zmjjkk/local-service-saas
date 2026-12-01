const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 管理码：优先读云函数环境变量 ADMIN_CODE（推荐），未配置时回退到演示口令
const ADMIN_CODE = process.env.ADMIN_CODE || '888888'

function isAdmin(code) {
  return String(code || '') === ADMIN_CODE
}

/**
 * 计算周期区间（按北京时间，云函数默认 UTC，所以要手动 +8）
 * period: 'week' | 'month'
 */
function periodRange(period) {
  const TZ = 8 * 3600 * 1000
  const now = new Date(Date.now() + TZ)
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const d = now.getUTCDate()

  let startUTC
  let endUTC
  if (period === 'month') {
    startUTC = Date.UTC(y, m, 1) - TZ
    endUTC = Date.UTC(y, m + 1, 1) - TZ
  } else {
    const weekday = now.getUTCDay() || 7 // 周日 = 7，按周一开始
    startUTC = Date.UTC(y, m, d - (weekday - 1)) - TZ
    endUTC = startUTC + 7 * 24 * 3600 * 1000
  }
  return { start: new Date(startUTC), end: new Date(endUTC) }
}

/**
 * 集合不存在时自动创建（已存在会抛错，直接忽略）
 */
async function ensureCollection(name) {
  try {
    await db.createCollection(name)
  } catch (err) {
    // 已存在，忽略
  }
}

/**
 * 聚合本期已完成订单，按接单人分组
 */
async function aggregate(start, end) {
  const ordersRes = await db
    .collection('orders')
    .where({
      status: '已完成',
      created_at: _.gte(start).and(_.lt(end))
    })
    .limit(1000)
    .get()

  const orders = ordersRes.data

  const carriersRes = await db.collection('carriers').limit(200).get()
  const rateMap = {}
  carriersRes.data.forEach(function (c) {
    rateMap[c._id] = c.commission_rate || 0
  })

  const map = {}
  let totalAmount = 0

  orders.forEach(function (o) {
    totalAmount += o.amount
    const key = o.carrier_id || 'unknown'
    if (!map[key]) {
      map[key] = {
        carrier_id: key,
        carrier_name: o.carrier_name || '未记录',
        order_count: 0,
        amount: 0,
        rate: rateMap[key] || 0
      }
    }
    map[key].order_count += 1
    map[key].amount += o.amount
  })

  const items = Object.keys(map).map(function (k) {
    const i = map[k]
    return {
      carrier_id: i.carrier_id,
      carrier_name: i.carrier_name,
      order_count: i.order_count,
      amount: i.amount,
      rate: i.rate,
      payable: Math.round((i.amount * i.rate) / 100)
    }
  })

  items.sort(function (a, b) {
    return b.amount - a.amount
  })

  return { items: items, orderCount: orders.length, totalAmount: totalAmount }
}

/**
 * 历史结算单：集合缺失时返回空，不让整个接口挂掉
 */
async function listSettlements(limit) {
  try {
    const res = await db
      .collection('settlements')
      .orderBy('created_at', 'desc')
      .limit(limit || 20)
      .get()
    return res.data
  } catch (err) {
    return []
  }
}

/**
 * 店长端接口
 * action: stats（本期统计 + 历史结算单）| generate（生成本期结算单）| list
 */
exports.main = async (event) => {
  try {
    if (!isAdmin(event.code)) {
      return { code: 401, message: '管理码不正确' }
    }

    const action = event.action

    if (action === 'stats' || action === 'generate') {
      // 结算表是本模块后加的，旧环境里可能不存在，按需创建
      await ensureCollection('settlements')
    }

    if (action === 'stats') {
      const r = periodRange(event.period || 'week')
      const agg = await aggregate(r.start, r.end)
      const settlements = await listSettlements(20)
      return {
        code: 0,
        data: {
          items: agg.items,
          orderCount: agg.orderCount,
          totalAmount: agg.totalAmount,
          periodStart: r.start,
          periodEnd: r.end,
          settlements: settlements
        }
      }
    }

    if (action === 'generate') {
      const period = event.period || 'week'
      const r = periodRange(period)
      const agg = await aggregate(r.start, r.end)

      if (agg.orderCount === 0) {
        return { code: 400, message: '本期没有已完成订单' }
      }

      const doc = {
        shop_id: 'demo-shop',
        period: period,
        period_start: r.start,
        period_end: r.end,
        order_count: agg.orderCount,
        total_amount: agg.totalAmount,
        items: agg.items,
        status: '待确认',
        created_at: db.serverDate()
      }

      await db.collection('settlements').add({ data: doc })
      return { code: 0, data: doc }
    }

    if (action === 'list') {
      const list = await listSettlements(50)
      return { code: 0, data: list }
    }

    return { code: 400, message: '未知操作' }
  } catch (err) {
    // 把真实错误信息返回给前端，避免只看到一个 -504002
    return {
      code: 500,
      message: '云函数执行出错：' + (err && (err.message || err.errMsg) ? (err.message || err.errMsg) : String(err))
    }
  }
}
