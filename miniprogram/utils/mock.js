// 本地假数据层
// 作用：在「测试号 / 还没注册正式 AppID」的阶段，让页面先能跑起来
// 当 config.MOCK 改为 false 后，这个文件不会被调用
const STORAGE_KEY = 'mock_orders'
const OPENID = 'mock-openid-0001'

const PACKETS = [
  {
    _id: 'p1',
    shop_id: 'demo-shop',
    title: '陪练服务 30 分钟',
    desc: '单人预约，30 分钟（本地假数据）',
    price: 3000,
    duration_min: 30,
    mode: '标准',
    difficulty: '普通',
    sort: 1,
    status: 1
  },
  {
    _id: 'p2',
    shop_id: 'demo-shop',
    title: '陪练服务 60 分钟',
    desc: '单人预约，60 分钟（本地假数据）',
    price: 5800,
    duration_min: 60,
    mode: '标准',
    difficulty: '普通',
    sort: 2,
    status: 1
  },
  {
    _id: 'p3',
    shop_id: 'demo-shop',
    title: '组队服务 60 分钟',
    desc: '双人组队，60 分钟（本地假数据）',
    price: 8800,
    duration_min: 60,
    mode: '组队',
    difficulty: '普通',
    sort: 3,
    status: 1
  },
  {
    _id: 'p4',
    shop_id: 'demo-shop',
    title: '陪练服务 120 分钟',
    desc: '单人预约，120 分钟（本地假数据）',
    price: 10800,
    duration_min: 120,
    mode: '标准',
    difficulty: '进阶',
    sort: 4,
    status: 1
  },
  {
    _id: 'p5',
    shop_id: 'demo-shop',
    title: '组队服务 120 分钟',
    desc: '双人组队，120 分钟（本地假数据）',
    price: 16800,
    duration_min: 120,
    mode: '组队',
    difficulty: '进阶',
    sort: 5,
    status: 1
  }
]

function readOrders() {
  return wx.getStorageSync(STORAGE_KEY) || []
}

function writeOrders(list) {
  wx.setStorageSync(STORAGE_KEY, list)
}

const CARRIER_KEY = 'mock_carriers'

function readCarriers() {
  return wx.getStorageSync(CARRIER_KEY) || []
}

function writeCarriers(list) {
  wx.setStorageSync(CARRIER_KEY, list)
}

module.exports = {
  // 与云函数同名，返回同样的数据结构，页面代码一行不用改
  login: function () {
    return Promise.resolve({ openid: OPENID })
  },

  getPackets: function (data) {
    const platform = (data && data.platform) || ''
    const category = (data && data.category) || ''

    // 本地假数据没有平台/分类字段，按顺序补一个默认值
    const all = PACKETS.map(function (p, i) {
      return Object.assign({}, p, {
        platform: p.platform || (i < 3 ? '端游' : '手游'),
        category: p.category || '小时单'
      })
    })

    const seenPlatform = {}
    const platforms = []
    all.forEach(function (p) {
      if (!seenPlatform[p.platform]) {
        seenPlatform[p.platform] = true
        platforms.push(p.platform)
      }
    })

    const byPlatform = platform
      ? all.filter(function (p) { return p.platform === platform })
      : all

    const seenCategory = {}
    const categories = []
    byPlatform.forEach(function (p) {
      if (!seenCategory[p.category]) {
        seenCategory[p.category] = true
        categories.push(p.category)
      }
    })

    const list = category
      ? byPlatform.filter(function (p) { return p.category === category })
      : byPlatform

    return Promise.resolve({ list: list, platforms: platforms, categories: categories })
  },

  createOrder: function (data) {
    const packetId = (data && data.packetId) || ''
    const packet = PACKETS.filter(function (p) { return p._id === packetId })[0]
    if (!packet) {
      return Promise.reject(new Error('套餐不存在'))
    }

    const orderNo = 'M' + Date.now()
    const order = {
      _id: 'mock_' + orderNo,
      order_no: orderNo,
      shop_id: packet.shop_id,
      openid: OPENID,
      packet_id: packet._id,
      packet_snapshot: {
        title: packet.title,
        price: packet.price,
        duration_min: packet.duration_min
      },
      amount: packet.price,
      status: '待派单',
      pay_status: 1,
      carrier_id: '',
      created_at: new Date().toISOString()
    }

    const list = readOrders()
    list.unshift(order)
    writeOrders(list)

    return Promise.resolve({ orderId: order._id, orderNo: orderNo })
  },

  getOrders: function () {
    return Promise.resolve(readOrders())
  },

  bindCarrier: function (data) {
    const nickname = String((data && data.nickname) || '').trim()
    if (!nickname) {
      return Promise.reject(new Error('请先填写昵称'))
    }
    const carriers = readCarriers()
    const me = carriers.filter(function (c) { return c.openid === OPENID })[0]
    if (me) {
      me.nickname = nickname
    } else {
      carriers.push({
        _id: 'c_' + Date.now(),
        openid: OPENID,
        nickname: nickname,
        shop_id: 'demo-shop',
        commission_rate: 60,
        status: 1
      })
    }
    writeCarriers(carriers)
    // 本地模式没有店长审核环节，直接视为已通过
    return Promise.resolve({ carrierId: 'mock', nickname: nickname, status: 1 })
  },

  getCarrierData: function () {
    const me = readCarriers().filter(function (c) { return c.openid === OPENID })[0] || null
    const orders = readOrders()
    return Promise.resolve({
      carrier: me,
      approved: !!me,
      pool: orders.filter(function (o) { return o.status === '待派单' }),
      tasks: orders.filter(function (o) { return o.carrier_openid === OPENID })
    })
  },

  taskAction: function (data) {
    const rules = {
      accept: ['待派单', '已接单'],
      start: ['已接单', '服务中'],
      finish: ['服务中', '待确认']
    }
    const rule = rules[data && data.action]
    const orderId = data && data.orderId
    if (!rule) {
      return Promise.reject(new Error('不支持的操作'))
    }
    const me = readCarriers().filter(function (c) { return c.openid === OPENID })[0]
    if (!me) {
      return Promise.reject(new Error('请先加入抢单池'))
    }
    const orders = readOrders()
    const order = orders.filter(function (o) {
      return o._id === orderId && o.status === rule[0]
    })[0]
    if (!order) {
      return Promise.reject(new Error('手慢了，订单状态已变化'))
    }
    order.status = rule[1]
    if (data.action === 'accept') {
      order.carrier_id = me._id
      order.carrier_openid = OPENID
      order.carrier_name = me.nickname
    }
    writeOrders(orders)
    return Promise.resolve({ status: order.status })
  },

  confirmOrder: function (data) {
    const orderId = data && data.orderId
    const orders = readOrders()
    const order = orders.filter(function (o) {
      return o._id === orderId && o.openid === OPENID && o.status === '待确认'
    })[0]
    if (!order) {
      return Promise.reject(new Error('订单状态不允许确认'))
    }
    order.status = '已完成'
    writeOrders(orders)
    return Promise.resolve({ status: '已完成' })
  },

  carrierAdmin: function (data) {
    const code = String((data && data.code) || '')
    if (code !== '888888') {
      return Promise.reject(new Error('管理码不正确'))
    }
    if (data && data.action && data.action !== 'list') {
      return Promise.reject(new Error('本地模式不支持审核操作'))
    }
    return Promise.resolve(readCarriers())
  },

  packetAdmin: function (data) {    const code = String((data && data.code) || '')
    if (code !== '888888') {
      return Promise.reject(new Error('管理码不正确'))
    }
    if (!data || data.action !== 'list') {
      return Promise.reject(new Error('本地模式不支持修改商品'))
    }
    return Promise.resolve(PACKETS)
  },

  // 本地模式不支持真实聚合，返回空数据（结算依赖云端订单）
  settlement: function (data) {
    if (String((data && data.code) || '') !== '888888') {
      return Promise.reject(new Error('管理码不正确'))
    }
    return Promise.resolve({
      items: [],
      orderCount: 0,
      totalAmount: 0,
      settlements: [],
      periodStart: new Date(),
      periodEnd: new Date()
    })
  }
}
