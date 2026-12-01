const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 把云存储 fileID 换成可访问的临时链接
 */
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
 * 套餐列表
 * 前端：call('getPackets', { platform, category })
 *    -> { list, platforms, categories }
 * platform：端游 / 手游（为空表示全部）
 */
exports.main = async (event) => {
  const platform = String(event.platform || '')
  const category = String(event.category || '')

  const where = { status: 1 }
  if (platform) {
    where.platform = platform
  }
  if (category) {
    where.category = category
  }

  const res = await db
    .collection('packets')
    .where(where)
    .orderBy('sort', 'asc')
    .limit(100)
    .get()

  // 平台 / 分类都由在售商品去重得出，分类跟随当前平台
  const metaRes = await db
    .collection('packets')
    .where({ status: 1 })
    .field({ platform: true, category: true })
    .limit(100)
    .get()

  const seenPlatform = {}
  const platforms = []
  const seenCategory = {}
  const categories = []

  metaRes.data.forEach(function (p) {
    if (p.platform && !seenPlatform[p.platform]) {
      seenPlatform[p.platform] = true
      platforms.push(p.platform)
    }
    const matchPlatform = !platform || p.platform === platform
    if (p.category && matchPlatform && !seenCategory[p.category]) {
      seenCategory[p.category] = true
      categories.push(p.category)
    }
  })

  const list = await withCoverUrl(res.data)

  return {
    code: 0,
    data: { list: list, platforms: platforms, categories: categories }
  }
}
