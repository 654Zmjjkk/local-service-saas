const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const COLLECTIONS = ['users', 'packets', 'orders', 'carriers', 'settlements', 'admins']

// 专区（商品分类层）
const ZONES = ['陪玩专区', '跑刀专区']

// 全新环境时写入的示例商品
const SEED_PACKETS = [
  { shop_id: 'demo-shop', platform: '端游', category: '陪玩专区', cover: '', unit_text: '', title: '1小时单陪', desc: '单人陪玩 1 小时（示例数据）', price: 8800, original_price: 12800, duration_min: 60, mode: '单人', difficulty: '普通', sort: 1, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '陪玩专区', cover: '', unit_text: '', title: '2小时单陪', desc: '单人陪玩 2 小时（示例数据）', price: 16800, original_price: 25600, duration_min: 120, mode: '单人', difficulty: '普通', sort: 2, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '陪玩专区', cover: '', unit_text: '', title: '双人组队 1 小时', desc: '两名打手陪玩 1 小时（示例数据）', price: 15800, original_price: 22800, duration_min: 60, mode: '组队', difficulty: '普通', sort: 3, status: 1 },
  { shop_id: 'demo-shop', platform: '手游', category: '陪玩专区', cover: '', unit_text: '', title: '手游陪玩 1 小时', desc: '手游端单人陪玩（示例数据）', price: 6800, original_price: 9800, duration_min: 60, mode: '单人', difficulty: '普通', sort: 4, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '跑刀专区', cover: '', unit_text: '1000万物资', title: '1000万', desc: '跑刀带出 1000 万物资（示例数据）', price: 3300, original_price: 4980, duration_min: 60, mode: '跑刀', difficulty: '普通', sort: 11, status: 1 },
  { shop_id: 'demo-shop', platform: '端游', category: '跑刀专区', cover: '', unit_text: '3000万物资', title: '3000万', desc: '跑刀带出 3000 万物资（示例数据）', price: 9900, original_price: 14800, duration_min: 120, mode: '跑刀', difficulty: '进阶', sort: 12, status: 1 }
]

// 老环境升级时要补的商品（按标题判断是否已存在）
const PATCH_PACKETS = [
  { platform: '端游', category: '陪玩专区', unit_text: '', title: '1小时单陪', desc: '单人陪玩 1 小时（示例数据）', price: 8800, original_price: 12800, duration_min: 60, mode: '单人', difficulty: '普通', sort: 1, status: 1 },
  { platform: '端游', category: '跑刀专区', unit_text: '1000万物资', title: '1000万', desc: '跑刀带出 1000 万物资（示例数据）', price: 3300, original_price: 4980, duration_min: 60, mode: '跑刀', difficulty: '普通', sort: 11, status: 1 }
]

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms) })
}

/**
 * 幂等初始化：
 * 1. 建集合（已存在忽略）
 * 2. 空库 → 写入示例商品
 * 3. 老库 → 字段迁移（platform / cover / 专区）+ 补齐新增商品
 */
exports.main = async () => {
  const created = []

  for (const name of COLLECTIONS) {
    try {
      await db.createCollection(name)
      created.push(name)
    } catch (err) {
      // 集合已存在，忽略
    }
  }

  if (created.length > 0) {
    await sleep(1500)
  }

  let seeded = false
  let migrated = 0
  let patched = 0

  try {
    const countRes = await db.collection('packets').count()

    if (countRes.total === 0) {
      for (const item of SEED_PACKETS) {
        await db.collection('packets').add({ data: item })
      }
      seeded = true
    } else {
      // ① 字段迁移：补齐 platform / cover，并把旧分类统一归入专区
      const all = await db.collection('packets').limit(100).get()
      for (const p of all.data) {
        const patch = {}
        if (!p.platform) {
          patch.platform = (Number(p.sort) || 0) >= 4 ? '手游' : '端游'
        }
        if (p.cover === undefined) {
          patch.cover = ''
        }
        if (!p.category || ZONES.indexOf(p.category) === -1) {
          patch.category = '陪玩专区'
        }
        // 跑刀类商品（标题形如 1000万）自动补规格文案
        if (!p.unit_text && /^\d+万$/.test(String(p.title || ''))) {
          patch.unit_text = p.title + '物资'
        }
        if (Object.keys(patch).length > 0) {
          await db.collection('packets').doc(p._id).update({ data: patch })
          migrated++
        }
      }

      // ② 补充本次新增的商品
      for (const item of PATCH_PACKETS) {
        const exist = await db.collection('packets').where({ title: item.title }).count()
        if (exist.total === 0) {
          await db.collection('packets').add({
            data: Object.assign({ shop_id: 'demo-shop', cover: '' }, item)
          })
          patched++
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
      migrated: migrated,
      patched: patched,
      zones: ZONES
    }
  }
}
