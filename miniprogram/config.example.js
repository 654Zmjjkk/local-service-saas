// ============================================================
// 配置模板：复制本文件为 config.js 后填写你自己的值
//   Windows:  copy miniprogram\config.example.js miniprogram\config.js
//   macOS/Linux: cp miniprogram/config.example.js miniprogram/config.js
//
// config.js 已被 .gitignore 忽略，不会提交到仓库。
// ============================================================
module.exports = {
  // MOCK = true  ：使用本地假数据，不需要云开发（开发者工具「测试号」也可运行）
  // MOCK = false ：走微信云开发（必须用正式 AppID，且已开通云开发环境）
  MOCK: true,

  // 微信云开发环境 ID，在「开发者工具 → 云开发 → 概览」里复制
  CLOUD_ENV_ID: 'REPLACE_WITH_YOUR_CLOUD_ENV_ID',

  // 店长联系方式：客户点「联系店长」时复制到剪贴板
  SHOP_WECHAT: 'REPLACE_WITH_SHOP_WECHAT',

  // 首页标题（换成客户店名）
  SHOP_NAME: '服务预约',

  // 首页公告：合规声明，建议保留
  NOTICE: '本平台所有商品为陪玩服务，不提供上号代练代打',

  // 店长端管理码（演示用）。
  // 正式部署建议在云函数配置环境变量 ADMIN_CODE，并删掉这里的默认值。
  ADMIN_CODE: '888888'
}
