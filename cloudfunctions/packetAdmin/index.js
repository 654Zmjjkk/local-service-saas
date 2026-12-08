const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 管理码：优先读云函数环境变量 ADMIN_CODE（推荐），未配置时回退到演示口令
const ADMIN_CODE = process.env.ADMIN_CODE || '888888'

const EDITABLE_FIELDS = ['title', 'desc', 'price', 'original_price', 'duration_min', 'unit_text', 'platform', 'category', 'cover', 'sort', 'status']

async function withCoverUrl(list) {
  const ids = list
    .map(function (p) { return p.cover })
    .filter(function (c) { return c && String(c).indexOf('cloud://') === 0 })

  if (ids.length === 0) {
    return list
  }

  try {
    const res = await cloud.getTempFileURL({ fileList: ids })
    const map = {}
    res.fileList.forEach(function (f) {
      if (f.tempFileURL) {
        map[f.fileID] = f.tempFileURL
      }
    })
    return list.map(function (p) {
      if (p.cover && map[p.cover]) {
        return Object.assign({}, p, { cover: map[p.cover] })
      }
      return p
    })
  } catch (err) {
    return list
  }
}

/**
 * 店长端商品管理
 * action: list（含下架）| update（改字段）
 * 前端：call('packetAdmin', { code, action, packetId, ...patch })
 */
exports.main = async (event) => {
  if (String(event.code || '') !== ADMIN_CODE) {
    return { code: 401, message: '管理码不正确' }
  }

  const action = event.action || 'list'

  if (action === 'list') {
    const res = await db
      .collection('packets')
      .orderBy('sort', 'asc')
      .limit(100)
      .get()
    const list = await withCoverUrl(res.data)
    return { code: 0, data: list }
  }

  if (action === 'update') {
    const packetId = event.packetId
    if (!packetId) {
      return { code: 400, message: '缺少 packetId' }
    }

    const data = {}
    EDITABLE_FIELDS.forEach(function (key) {
      if (event[key] !== undefined) {
        data[key] = event[key]
      }
    })

    if (Object.keys(data).length === 0) {
      return { code: 400, message: '没有要更新的字段' }
    }

    if (data.price !== undefined) {
      if (typeof data.price !== 'number' || data.price <= 0) {
        return { code: 400, message: '价格必须是大于 0 的数字（单位：分）' }
      }
    }

    if (data.original_price !== undefined) {
      if (typeof data.original_price !== 'number' || data.original_price < 0) {
        return { code: 400, message: '原价必须是非负数字（单位：分）' }
      }
    }

    await db.collection('packets').doc(packetId).update({ data: data })
    return { code: 0, data: { id: packetId } }
  }

  return { code: 400, message: '未知操作' }
}
