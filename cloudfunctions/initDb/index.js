const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const COLLECTIONS = ['users', 'packets', 'orders', 'carriers', 'settlements']

// 示例套餐：与 seed/packets.jsonl 保持一致
const SEED_PACKETS = [
  { shop_id: 'demo-shop', platform: '端游', category: '小时单', cover: '', title: '端游陪练 30 分钟', desc: '单人预约，30 分钟（示例数据）', price: 3000, original_price: 4980, duration_min: 30, mode: '标准', difficulty: '普通', sort: 1, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '小时单', cover: '', title: '端游陪练 60 分钟', desc: '单人预约，60 分钟（示例数据）', price: 5800, original_price: 9980, duration_min: 60, mode: '标准', difficulty: '普通', sort: 2, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '组队', cover: '', title: '端游组队 60 分钟', desc: '双人组队，60 分钟（示例数据）', price: 8800, original_price: 12800, duration_min: 60, mode: '组队', difficulty: '普通', sort: 3, status: 1 },
  { shop_id: 'demo-shop', platform: '手游', category: '爆款', cover: '', title: '手游陪练 120 分钟', desc: '单人预约，120 分钟（示例数据）', price: 10800, original_price: 16800, duration_min: 120, mode: '标准', difficulty: '进阶', sort: 4, status: 1 },
  { shop_id: 'demo-shop', platform: '手游', category: '爆款', cover: '', title: '手游组队 120 分钟', desc: '双人组队，120 分钟（示例数据）', price: 16800, original_price: 22800, duration_min: 120, mode: '组队', difficulty: '进阶', sort: 5, status: 1 }
]

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms) })
}

/**
 * 一次性初始化云数据库：
 * 1. 建 4 个集合（已存在则忽略）
 * 2. packets 为空时写入示例套餐
 *
 * 幂等：重复调用不会产生重复数据
 */
exports.main = async () => {
  const created = []

  for (const name of COLLECTIONS) {
    try {
      await db.createCollection(name)
      created.push(name)
    } catch (err) {
      // 集合已存在（错误码 -501001 等）属于正常情况，忽略
    }
  }

  // 新建集合需要一点时间生效，避免紧接着 add 失败
  if (created.length > 0) {
    await sleep(1500)
  }

  let seeded = false
  try {
    const countRes = await db.collection('packets').count()
    if (countRes.total === 0) {
      for (const item of SEED_PACKETS) {
        await db.collection('packets').add({ data: item })
      }
      seeded = true
    } else {
      // 数据迁移：早期版本的商品没有 platform / category / cover 字段，这里补齐
      const all = await db.collection('packets').limit(100).get()
      for (const p of all.data) {
        const patch = {}
        if (!p.platform) {
          const sort = Number(p.sort) || 0
          patch.platform = sort >= 4 ? '手游' : '端游'
        }
        if (!p.category) {
          const sort = Number(p.sort) || 0
          let category = '小时单'
          if (sort === 3) {
            category = '组队'
          } else if (sort >= 4) {
            category = '爆款'
          }
          patch.category = category
        }
        if (p.cover === undefined) {
          patch.cover = ''
        }
        if (Object.keys(patch).length > 0) {
          await db.collection('packets').doc(p._id).update({ data: patch })
        }
      }
    }
  } catch (err) {
    return { code: 500, message: '初始化 packets 失败：' + (err.message || err.errMsg || err) }
  }

  return {
    code: 0,
    data: {
      created: created,
      seeded: seeded,
      ready: COLLECTIONS
    }
  }
}
