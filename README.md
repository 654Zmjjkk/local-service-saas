# 服务预约与派单结算系统（本地服务 SaaS 原型）

一个基于 **微信小程序 + 云开发** 的本地服务预约系统，覆盖完整业务闭环：

**客户下单 → 服务人员接单 → 开始服务 → 完成 → 客户确认 → 店长周期结算**

可用于家政、维修、摄影、私教、宠物上门等「有人接单、有人干活、月底算钱」的本地服务场景。
本仓库的示例数据取自游戏陪玩场景（**纯真人陪练，不含上号代打功能**）。

---

## 本地配置（克隆后第一步）

配置含云环境 ID 与店铺联系方式，不入库。复制模板后填写：

```bash
# Windows
copy miniprogram\config.example.js miniprogram\config.js
# macOS / Linux
cp miniprogram/config.example.js miniprogram/config.js
```

然后改 `miniprogram/config.js`：`MOCK`、`CLOUD_ENV_ID`、`SHOP_WECHAT`、`SHOP_NAME`。

---

## 当前进度

| 模块 | 能力 | 入口 |
|---|---|---|
| 点单 | 平台切换（端游/手游）→ 分类筛选 → 商品详情 → 下单 | 底部「点单」 |
| 商品展示 | 封面图、现价 + 划线原价、合规公告 | 首页 |
| 抢单 | 申请打手 → **店长审核通过** → 抢单 → 开始 → 完成 | 底部「接单」 |
| 我的订单 | 查看订单、确认完成 | 底部「我的订单」 |
| 店长端 | 经营看板、打手审核/分成、商品管理（换图/改价/原价/上下架/切换平台）、结算单 | 首页右上「店长入口」，管理码 `888888` |

技术栈：原生小程序 + 微信云开发（云函数 + 云数据库 + 云存储），**无自建服务器**。

---

## 两种运行模式

| 模式 | 用什么 | 说明 |
|---|---|---|
| **A · 本地假数据** | 开发者工具「测试号」 | `config.js` 里 `MOCK: true`，数据存本地 Storage |
| **B · 云开发** | 正式 AppID | `MOCK: false` + 填 `CLOUD_ENV_ID` |

测试号**不能**用云开发（官方限制），模式 A 只用于离线写页面。

---

## 目录结构

```
护航点单小程序/
├── project.config.json
├── miniprogram/
│   ├── config.js                 ★ 开关：MOCK / 云环境 ID / 店名 / 微信号 / 公告文案
│   ├── app.js / app.json / app.wxss
│   ├── utils/
│   │   ├── cloud.js              数据调用层（按 MOCK 切换数据源）
│   │   ├── mock.js               本地假数据
│   │   └── pay.js                支付入口（当前模拟）
│   └── pages/
│       ├── index/                点单首页（平台 + 分类 + 公告）
│       ├── detail/               商品详情 + 下单 + 联系店长
│       ├── carrier/              接单台（申请 / 待审核 / 抢单 / 任务）
│       ├── orders/               我的订单
│       ├── orderDetail/          订单详情 + 确认完成
│       └── admin/                店长端（看板 / 打手 / 商品 / 结算）
├── cloudfunctions/               12 个云函数
└── seed/packets.jsonl            示例套餐（initDb 内置同一份）
```

---

## 云函数清单

| 云函数 | 作用 | 权限 |
|---|---|---|
| `login` | 换 openid + 首次落库 users | 所有人 |
| `initDb` | **幂等**建集合 + 种子数据 + **数据迁移**（补 platform/category/cover） | 所有人 |
| `getPackets` | 商品列表（按 platform / category 过滤，返回动态分类） | 所有人 |
| `createOrder` | 下单：服务端定价 + `packet_snapshot` 快照 | 登录用户 |
| `getOrders` | 当前用户的订单 | 本人 |
| `bindCarrier` | 申请打手（**status=0 待审核**） | 登录用户 |
| `getCarrierData` | 接单台数据（**未审核不返回订单池**） | 本人 |
| `taskAction` | 抢单 / 开始 / 完成（**带条件原子更新** + 审核校验） | 已通过的打手 |
| `confirmOrder` | 用户确认完成 | 本人 |
| `settlement` | 店长端：本期统计 / 生成结算单 / 历史 | 管理码 |
| `packetAdmin` | 店长端：商品列表 / 改字段 | 管理码 |
| `carrierAdmin` | 店长端：打手审核 / 改分成比例 | 管理码 |

---

## 数据模型

| 集合 | 关键字段 |
|---|---|
| `users` | openid, nickname, created_at |
| `packets` | title, desc, cover, price, original_price, duration_min, **platform**, **category**, sort, status（价格单位：分） |
| `carriers` | openid, nickname, commission_rate, **status**（0 待审核 / 1 通过 / 2 拒绝） |
| `orders` | order_no, openid, packet_id, packet_snapshot, amount, status, pay_status, carrier_id, carrier_openid, carrier_name |
| `settlements` | period, period_start, period_end, order_count, total_amount, items[], status |

---

## 订单状态机

```
待支付 → 待派单 → 已接单 → 服务中 → 待确认 → 已完成
                        ↘ 已取消 / 售后中
```

`createOrder` 的 `mockPay` 参数会让订单直接进入「待派单」（未接支付时的通道），**接入真实支付前必须移除该分支**。

---

## 设计要点（面试可讲）

- 金额全用「分」，整数运算，显示时才 `/100`
- 下单金额从数据库读，不信前端传值
- 商品价格写入 `packet_snapshot` 快照，改价不影响历史订单
- 抢单靠 `where({_id, status:'待派单'}).update()` 的**原子性**防并发，不需要锁
- **权限校验一律在云函数**：前端隐藏按钮不算权限，抓包直调照样能绕过
- 结算按北京时间切周/月（云函数默认 UTC，代码里手动 +8）
- 只统计「已完成」订单，用户没确认的钱不算
- `initDb` 幂等 + 数据迁移，换环境/升级字段都能自愈

---

## 命令速查

前置：开发者工具 → 设置 → 安全设置 → **开启服务端口**（记下端口）

```bash
CLI="C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat"
PROJ="<项目路径>"
ENV="<云环境ID>"

# 查看云环境
& $CLI cloud env list --project $PROJ --port 17197

# 部署云函数（新建函数有「创建中」竞态，失败等 60 秒重试）
& $CLI cloud functions deploy --env $ENV --names login initDb ... --project $PROJ --remote-npm-install --port 17197

# 生成预览二维码
& $CLI preview --project $PROJ --port 17197 --qr-format image --qr-output qr.png
```

---

## 已知边界 / 待办

- [ ] **真实支付**：需客户营业执照 + 微信支付商户号，钱进客户商户号，系统只记录
- [ ] 管理码 `888888` 硬编码在 3 个云函数里，上线改成店长 openid 白名单
- [ ] 允许抢自己下的单（单机演示方便），上线要加 `carrier_openid !== order.openid`
- [ ] **新增商品**还没做（只能改现有的 5 条）
- [ ] 结算聚合上限 1000 单，真实使用要分页
- [ ] 结算单没有「确认已付款」流程（店长线下转账）
- [ ] 微信小程序类目未定（护航/代练属敏感类目）

---

## 演示信息

- 店长入口管理码：`888888`（演示值；正式部署请在云函数配置环境变量 `ADMIN_CODE`，并删掉代码里的默认值）
- 云开发环境 ID 与 AppID：请使用你自己的，参见上方「本地配置」
