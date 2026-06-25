# 维修管理系统 — 项目报告

> **生成日期:** 2026-06-25  
> **版本:** V2.0.125  
> **运行环境:** Node.js 22 + Express 4 + SQLite (better-sqlite3)

---

## 一、项目概况

面向电脑维修店/手机维修店的全功能管理平台，提供工单管理、进销存、销售退货、客户管理、员工考勤等完整业务闭环。

| 项目 | 数值 |
|---|---|
| JS 源文件数 | 197 |
| 路由模块 | 33 个 |
| SQLite 表 | 24 张 |
| 备份快照 | 5 个 |
| 数据库行数 | 49（测试数据） |

---

## 二、技术架构

```
浏览器 ── HTTP/HTTPS ──→ Nginx（反向代理）──→ Express ──→ SQLite (WAL)
                                  │                    │
                                  │              ┌─────┴─────┐
                                  │         routes/ 模块   app.js核心
                                  │         33个路由文件   数据层 + 中间件
```

### 核心依赖

| 包名 | 用途 |
|---|---|
| `express` ^4.18.2 | Web 框架 |
| `better-sqlite3` ^12.11.1 | SQLite 数据库（同步高性能） |
| `bcryptjs` ^2.4.3 | 密码哈希 |
| `multer` ^1.4.5 | 文件上传 |
| `xlsx` ^0.18.5 | Excel 导入导出 |
| `qrcode` ^1.5.4 | 二维码生成 |
| `crypto`（内置） | AES-256 加密 |

### 数据存储架构

- **主存储:** SQLite（`data/system.db`），WAL 模式
- **表映射:** JSON 对象 ↔ SQLite 表（通过 `JSON_TO_SQL_FIELDS` 映射）
- **缓存层:** 2 秒 TTL 内存缓存（`_dataCache`）
- **加密:** AES-256-GCM（`secret.key`），用于 API Key 和备份文件

---

## 三、功能清单

### 核心业务

| 模块 | 功能 | 路由文件 |
|---|---|---|
| 维修工单 | 创建/编辑/状态变更/派单/费用/配件/评价 | `orders.js` |
| 送货单 | 创建/派送/完成/提醒 | `deliveries.js`（含 `allRoutes.js`） |
| 销售管理 | 创建/编辑/删除/打印/小票/PDF | `sales.js` |
| 退货管理 | 关联销售单/部分退货/损坏标记 | `returns.js` |
| 配件库存 | 入库/出库/盘点/调拨 | `parts.js`, `transfers.js`, `purchases.js` |
| 客户管理 | 添加/编辑/历史/会员等级 | `customers.js` |
| 报价单 | 创建/审批/转换工单 | `quotations.js` |

### 辅助功能

| 模块 | 功能 | 路由文件 |
|---|---|---|
| 员工管理 | 添加/编辑/权限分配 | `admin.js` |
| 师傅端 | 师傅登录/接单/状态更新 | `tech.js` |
| 考勤打卡 | 上下班打卡/迟到统计 | `attendance.js` |
| 知识库 | 维修经验/教程管理 | `knowledge.js` |
| 内部通讯 | 站内消息/群聊 | `messages.js`, `chat.js` |
| 公告系统 | 发布/过期自动隐藏 | `bulletins.js` |
| 优惠券 | 生成/核销/统计 | `coupons.js` |
| 回访记录 | 工单回访跟踪 | `followups.js` |
| 供应商管理 | 供应商信息 | `suppliers.js` |
| 批量导入 | CSV/Excel 导入客户/配件 | `import.js` |
| 数据导出 | Excel 导出报表 | `export.js` |
| 仪表盘 | 工单统计/收入/图表 | `dashboard.js` |
| 经营报表 | 多维度数据分析 | `reports.js` |

### 系统管理

| 功能 | 说明 |
|---|---|
| 系统设置 | 门店信息/AI 配置/微信/会员等级 |
| 操作日志 | 所有用户操作审计 |
| 备份恢复 | 自动备份/加密存储/快照恢复 |
| 在线更新 | GitHub 远程更新 |
| 权限系统 | 角色: 管理员/店长/副店长/员工/师傅 |

---

## 四、数据库结构（24 张表）

| 表名 | 说明 | 行数 |
|---|---|---|
| `users` | 系统用户 | 1 |
| `technicians` | 师傅 | 0 |
| `customers` | 客户 | 1 |
| `orders` | 维修工单 | 1 |
| `deliveries` | 送货单 | 1 |
| `sales` | 销售单 | 2 |
| `returns` | 退货单 | 0 |
| `parts` | 配件 | 0 |
| `purchases` | 采购单 | 0 |
| `transfers` | 调拨单 | 0 |
| `quotations` | 报价单 | 2 |
| `suppliers` | 供应商 | 0 |
| `coupons` | 优惠券 | 1 |
| `followups` | 回访记录 | 0 |
| `knowledge` | 知识库 | 0 |
| `bulletins` | 公告 | 0 |
| `messages` | 内部消息 | 0 |
| `attendance` | 考勤 | 0 |
| `activity_log` | 操作日志 | 13 |
| `settings` | 系统设置（键值对） | 17 |
| `stores` | 门店 | 1 |
| `store_parts` | 门店库存 | 0 |
| `trash` | 回收站 | 9 |
| `wechat_bindings` | 微信绑定 | 0 |

### 安全特性

- ✅ 密码 bcrypt 哈希
- ✅ API Key AES-256-GCM 加密存储
- ✅ 备份文件 AES-256-CBC 加密
- ✅ WAL 模式防数据损坏
- ✅ nginx 屏蔽敏感文件（`.git`, `data/`, `.key` 等）

---

## 五、最近修复记录（2026-06-24 ~ 2026-06-25）

| 日期 | 问题 | 修复 |
|---|---|---|
| 06-24 | 数据重启丢失 | `SHARD_TO_TABLE` 缺少 `sales`/`returns` 映射 |
| 06-24 | 数据重启丢失 | 默认 admin 缺 `createdAt`，INSERT 失败 |
| 06-24 | 数据重启丢失 | `saveArrayToSQLite` 不支持 `undefined`/`boolean` 类型 |
| 06-24 | 数据重启丢失 | `initData()` 误判"新系统"覆盖数据 |
| 06-25 | 页面日期 Invalid Date | `SQL_TO_JSON_FIELDS` 被 `timestamp`/`time` 覆盖 `createdAt` |
| 06-25 | `moveToTrash` 报错 | `sales.js`/`returns.js` 的 H 对象缺 `moveToTrash` |
| 06-25 | `order.timeline.push` 报错 | `timeline` 列缺失，数据丢弃后 undefined |
| 06-25 | 字段丢失 | 补充 16 个缺失列（phone, password, skills 等） |

---

## 六、部署说明

### 启动方式

```bash
# 一键启动（推荐）
start.bat

# 或直接启动
node app.js
```

### 端口

| 协议 | 端口 |
|---|---|
| HTTP | 80 |
| HTTPS | 3443 |

### 默认账号

| 用户名 | 密码 | 角色 |
|---|---|---|
| admin | admin123 | 管理员 |

### 文件结构

```
D:\web\
├── app.js              # 主入口（核心逻辑 + 中间件 + 启动）
├── db.js               # SQLite 数据库连接层
├── logger.js           # 日志系统
├── utils.js            # 工具函数（已迁移到 SQLite）
├── routes/             # 33 个路由模块
│   ├── allRoutes.js    # 全量路由（模块加载器 + 内联路由）
│   ├── orders.js       # 工单管理
│   ├── sales.js        # 销售管理
│   ├── returns.js      # 退货管理
│   └── ...
├── scripts/
│   ├── init_db.js      # 数据库建表/迁移
│   └── migrate_to_sqlite.js  # JSON→SQLite 迁移
├── data/
│   └── system.db       # SQLite 数据库（WAL 模式）
├── backups/            # 自动备份快照
├── public/             # 静态资源
│   ├── js/             # tailwind.js, chart.min.js
│   └── uploads/        # 上传文件
├── secret.key          # AES-256 加密密钥
├── start.bat           # Windows 一键启动
└── nginx-proxy.conf    # Nginx 反向代理配置模板
```

---

## 七、安全审计摘要

| 检查项 | 状态 |
|---|---|
| 数据库完整性校验 | ✅ `integrity_check` = ok |
| 外键约束 | ✅ ON |
| WAL 模式 | ✅ ON |
| 密码存储 | ✅ bcrypt 哈希 |
| API Key 存储 | ✅ AES-256-GCM 加密 |
| 备份文件 | ✅ AES-256-CBC 加密 |
| .git 目录暴露 | ⚠️ Express 不可直接访问，nginx 已屏蔽 |
| nginx 安全规则 | ✅ 屏蔽 `.git`, `data/`, `backups/`, `.key`, `.cert`, `.db` |
| `server.key` | ⚠️ 存在本地，但 Nginx 未使用此文件（模板配置用 Let's Encrypt） |

---

*报告结束*
