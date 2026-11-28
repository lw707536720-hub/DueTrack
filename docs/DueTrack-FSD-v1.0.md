# DueTrack 功能与字段详细规格说明书（FSD）V1.0

| 项目 | 内容 |
| --- | --- |
| 文档名称 | DueTrack 功能与字段详细规格说明书（Functional Specification Document） |
| 文档版本 | V1.0（设计评审稿） |
| 编制日期 | 2026-11-10 |
| 上游依据 | `docs/DueTrack-PRD-v1.0.md`（PRD）、`docs/DueTrack-PDD-v1.0.md`（PDD）、`docs/DueTrack-SDD-v1.0.md`（SDD） |
| 本文粒度 | **菜单级 → 功能级 → 字段级 → 操作/按钮级 → 校验/错误码级 → 权限级 → 数据表级** |
| 阶段状态 | **已实现（`frontend/` + `backend/` 可运行）** |

> **文档定位（2026-11 修订）**：本文件描述需求背景与设计意图；**功能是否存在以仓库内 `frontend/`、`backend/` 的实际实现为准**，两者冲突时以实现为准，并回写本节。
>
> **已按实现回写的差异**：① 角色与权限 P0 即可编辑并支持自定义角色（原「只读」结论作废）；② 日历视图、延期申请、地点、外部联系人为 P0 实装；③ 用户管理与成员管理是两页（`/users`、`/members`）；④ 菜单新增「基础设置」组（邮件服务器、邮件模板、附件管理）。

---

## 0. 文档定位与 PRD 缺口

### 0.1 四份文档的分工与「为什么还缺一份」

| 文档 | 层级 | 回答的问题 | 是否含完整菜单树 | 是否含逐字段定义 | 是否含按钮/校验/错误码 |
| --- | --- | --- | --- | --- | --- |
| PRD V1.0 | 产品需求 | 做什么、给谁用、业务规则、P0 范围、验收 | ❌ 无 | ⚠️ 仅 8.1 实体概念与字段举例 | ❌ |
| SDD V1.3 | 技术架构 | 用什么技术、分层、表结构索引、安全基线、部署 | ❌ | ✅ 表级（5.3 表清单） | ⚠️ 部分 |
| PDD V1.0 | 产品/视觉设计 | 页面长什么样、怎么操作、三种风格 × Web/Mobile、demo 规格 | ⚠️ 站点地图（非菜单清单） | ⚠️ 页面区块与字段清单 | ⚠️ 部分 |
| **FSD V1.0（本文）** | **功能详细规格** | **有哪些菜单、每个功能有哪些内容与字段、每个按钮做什么、校验规则、权限、错误码、存到哪张表** | ✅ | ✅ | ✅ |

**结论**：PRD 作为产品需求文档本身没有「写错」，它定位在高层需求；但作为开发/设计依据，缺少完整菜单树、用户管理/部门管理/角色管理等功能定义、逐字段规格、按钮与校验、权限矩阵。本文补齐这一层，并把 PDD 的页面设计与之对齐。

### 0.2 PRD 缺口对照（含用户点名的三项）

| 缺口 | PRD 现状 | 本文补齐 |
| --- | --- | --- |
| **用户管理** | 仅 5.1 / 5.11 提到「邀请成员、移除成员」，无独立用户管理菜单、无账号状态/锁定/重置密码/删除账号口径 | **FS-01 用户管理**：用户列表、新建/邀请、编辑、停用启用、解锁、重置密码、删除账号、名下事项数、登录历史（P1）、全局账号与 Workspace 成员边界 |
| **部门管理** | 5.2 只有「创建部门、设置负责人、默认提醒规则」概念，无字段、无归档规则、无成员/事项数 | **FS-02 部门管理**：字段表、唯一校验、归档前置检查、负责人/默认确认人/默认规则、成员与事项清单、独立部门模式 |
| **角色管理** | 6.1 列出 4 种角色与粗略权限，无角色菜单、无权限项清单、无「功能 × 操作」矩阵 | **FS-03 角色与权限**：角色列表、权限项矩阵、分配与变更审计、Viewer 导出开关、自定义角色（P1 决策项） |
| 成员管理 | 与「用户管理」混在一起 | **FS-04** 明确「用户 = 全局账号、成员 = 用户 × Workspace 关系」 |
| 菜单树 | 无 | **第 1 章**：三级菜单 + 移动 Web 映射 + 31 个功能编号 |
| 字段级规格 | 8.1 仅实体概念 | **第 3 章逐功能字段表 + 第 4 章全实体数据字典** |
| 按钮/校验/错误码 | 散落在业务规则 | **第 3 章操作表、第 6 章校验与错误码字典** |
| 权限矩阵 | 6.2 简述 | **第 2 章功能 × 操作 × 角色 × 数据范围矩阵** |
| 安全设置 / 审计日志菜单 | 11.4 只有文字要求 | **FS-06 安全设置、FS-07 审计日志** |
| 分类/标签、归档回收站、附件管理、提醒计划日志 | 有概念无菜单与字段 | **FS-11 / FS-12 / FS-16 / FS-23** |

### 0.3 本文的粒度约定

每个功能统一给出：① 入口/角色/优先级/PRD 依据/关联表；② 页面区块；③ **字段表**（字段 key、类型、必填、默认与来源、校验规则、展示位置与权限）；④ 操作与按钮（前置条件、行为、是否二次确认）；⑤ 列表列与筛选；⑥ 业务规则与状态变化；⑦ 校验与错误码；⑧ Web / Mobile 差异；⑨ 审计留痕。

字段类型约定：`BIGINT` 主键、`VARCHAR(n)`、`DATE` 业务日期（无时区）、`DATETIME(3)` UTC 时间点、`TEXT`、`JSON`、`BOOL`、`ENUM`（枚举字典见第 5 章）。所有业务表带 `workspace_id`；时间点一律 UTC（SDD 5.2）。

### 0.4 阶段边界

HTML demo 仍按 PDD 第 8 章执行，须先确认本文与 PDD，再输入「开始」；在此之前不创建 `demo/` 下任何文件。

---

## 1. 完整菜单与功能清单

### 1.1 桌面 Web 菜单树（三级）

```
DueTrack（顶部：Workspace 切换 / 全局搜索 / 语言 EN·中文 / 通知 / 用户菜单）
│
├─ 1 工作台 Dashboard
│   ├─ 1.1 统计卡片（6 项）
│   ├─ 1.2 待我处理 / 已逾期（置顶）
│   ├─ 1.3 部门分布 / 本月完成率
│   └─ 1.4 最近通知
│
├─ 2 事项管理 Items
│   ├─ 2.1 事项列表（筛选/排序/搜索/批量）
│   ├─ 2.2 新建事项（6 内置模板 + 分区表单）
│   ├─ 2.3 事项详情（双日期/责任/提醒计划/附件/时间轴/处理闭环）
│   ├─ 2.4 编辑事项（日期与负责人变更需原因）
│   ├─ 2.5 分类与标签管理
│   ├─ 2.6 归档与回收站
│   └─ 2.7 日历视图（月视图，P0 实装）
│
├─ 3 周期事项 Recurring
│   ├─ 3.1 周期模板列表
│   ├─ 3.2 模板详情（期次列表 / 暂停 / 恢复 / 立即生成下一期）
│   └─ 3.3 周期实例详情（Skip / 完成 / 下钻）
│
├─ 4 我的工作 My work
│   ├─ 4.1 我负责的
│   ├─ 4.2 我关注的
│   ├─ 4.3 我确认的
│   └─ 4.4 待我确认
│
├─ 5 提醒与通知 Reminders & Notifications
│   ├─ 5.1 通知中心（未读 / 全部已读 / 失败原因）
│   ├─ 5.2 提醒规则（事项级 / 模板级 / 空间默认 / 部门默认）
│   └─ 5.3 提醒计划与发送日志（Planned / Sent / Failed / Superseded）
│
├─ 6 组织与权限 Organization & Access
│   ├─ 6.1 用户管理            ← 本次补齐
│   ├─ 6.2 部门管理            ← 本次补齐
│   ├─ 6.3 成员管理（邀请 / 移除 / 所属空间与部门）
│   ├─ 6.4 角色与权限          ← 本次补齐
│   └─ 6.5 责任移交（单条 / 批量 / 接管确认 P1）
│
├─ 7 数据与集成 Data
│   ├─ 7.1 CSV 导入（模板下载 / 错误行报告）
│   ├─ 7.2 CSV 导出（事项台账 / 部门 / 全量工作空间）
│   ├─ 7.3 附件管理（元数据 / 鉴权下载 / 预览 / 存储统计）
│   ├─ 7.4 地点管理（P0 实装）
│   ├─ 7.5 外部联系人（P0 实装）
│   └─ 7.6 外部通知通道 SMTP（P0 实装，前端归入「基础设置」组：邮件服务器 / 邮件模板）
│
├─ 8 管理设置 Administration
│   ├─ 8.1 工作空间设置（名称 / 时区 / 语言 / 日期格式 / 周起始日 / 默认提醒）
│   ├─ 8.2 安全设置（密码策略 / 会话超时 / 失败锁定 / CSRF / CORS）
│   ├─ 8.3 审计日志（登录 / 权限拒绝 / 配置变更 / 业务变更）
│   ├─ 8.4 延期申请与审批（P0 实装，权限码 `extension:*`）
│   ├─ 8.5 部门统计报表（P1）
│   └─ 8.6 系统信息 / 关于（`/about`，P0 实装：版本、技术栈、许可、已知边界）
│
└─ 9 账号 Account
    ├─ 9.1 个人资料（显示名 / 邮箱）
    ├─ 9.2 语言与日期偏好（en / zh-CN / date_format / week_start）
    ├─ 9.3 修改密码
    └─ 9.4 登录与设备（P1）

（公开页：`/login`、`/password/forgot`（说明如何取得链接）、`/password/reset?token=`（凭一次性令牌设新密码）。令牌由管理员在 6.1「重置链接」生成，60 分钟有效、仅可用一次，使用后同账号其余链接全部失效）
```

### 1.2 移动 Web 菜单映射（B/S，同一套功能）

| 移动入口 | 承载功能 |
| --- | --- |
| 底部 Tab 1「工作台」 | 1 工作台全部 |
| 底部 Tab 2「事项」 | 2 事项管理（列表 / 新建 / 详情 / 编辑 / 归档） |
| 底部 Tab 3「通知」 | 5.1 通知中心（含失败原因） |
| 底部 Tab 4「我的」 | 4 我的工作 + 9 账号 + 语言切换 |
| 「更多」抽屉 | 3 周期事项、5.2 提醒规则、5.3 提醒日志、6 组织与权限、7 数据、8 管理设置 |
| 顶部条 | Workspace 切换、全局搜索、语言切换、用户头像 |

### 1.3 功能清单总表（FS-01 ~ FS-31）

| 编号 | 菜单 | 功能 | 优先级 | 可用角色 | 关联实体 / 表 | PRD 依据 |
| --- | --- | --- | --- | --- | --- | --- |
| FS-01 | 6.1 | 用户管理（列表/新建/编辑/停用/解锁/重置密码/删除/名下事项） | P0 | Admin | `app_user`, `workspace_member` | 5.1 / 5.11 / 11.4 |
| FS-02 | 6.2 | 部门管理（列表/新建/编辑/归档/负责人/默认规则/成员与事项） | P0 | Admin | `department` | 5.2 |
| FS-03 | 6.4 | 角色与权限（角色列表/权限矩阵/分配与变更审计/导出开关） | P0 | Admin | `workspace_member.role`, `permission`（P1） | 6.1 / 6.2 |
| FS-04 | 6.3 | 成员管理（邀请/接受/改角色部门/移除/成员名下事项） | P0 | Admin, Manager(本部门) | `workspace_member`, `invitation` | 5.1 / 5.11 |
| FS-05 | 8.1 | 工作空间设置（创建/切换/配置/归档） | P0 | Admin | `workspace` | 5.1 / 10.3 |
| FS-06 | 8.2 | 安全设置（密码策略/会话/锁定/CSRF/CORS/文档开关） | P0 | Admin | `workspace_setting` | 11.4 / SDD 9.2 |
| FS-07 | 8.3 | 审计日志（检索/详情/导出 P1） | P0 | Admin | `audit_log`, `item_activity` | 6.2 / 11.3 |
| FS-08 | 2.1 | 事项列表（筛选/排序/搜索/批量/视图） | P0 | 全部（按范围） | `due_item` | 5.3 / 8.3 |
| FS-09 | 2.2 / 2.4 | 新建与编辑事项（6 模板 + 5 分区表单 + 变更原因） | P0 | Admin, Manager, Member | `due_item`, `item_category`, `tag` | 5.3 / 7.1 |
| FS-10 | 2.3 | 事项详情与处理闭环（状态机/进展/提交/确认/退回/取消/归档） | P0 | 全部（按范围） | `due_item`, `item_activity`, `item_attachment` | 5.6 / 7.4 |
| FS-11 | 2.5 | 分类与标签管理 | P0 | Admin, Manager | `item_category`, `tag`, `due_item_tag` | 4.1 / 5.3 |
| FS-12 | 2.6 | 归档与回收站（归档/恢复/草稿删除） | P0 | Admin, Manager | `due_item` | 7.6 |
| FS-13 | 3.1 / 3.2 | 周期模板（RRULE/默认值/滚动生成/暂停恢复） | P0 | Admin, Manager | `recurrence_template` | 4.5 / 5.7 / 7.5 |
| FS-14 | 3.3 | 周期实例（期次/Skip/完成生成下一期） | P0 | 全部（按范围） | `due_item_occurrence` | 4.5 / 7.5 |
| FS-15 | 5.2 | 提醒规则（4 级作用域/节点/对象/逾期频率/预览） | P0 | Admin, Manager | `reminder_rule` | 5.4 |
| FS-16 | 5.3 | 提醒计划与发送日志（状态机/失败原因/重试/重算） | P0 | Admin, Manager | `reminder_plan`, `reminder_log` | 5.4 / 7.3 |
| FS-17 | 5.1 | 通知中心（7 类/未读/全部已读/退订 P2） | P0 | 全部（本人） | `notification` | 5.5 |
| FS-18 | 1 | 工作台（6 统计卡片/待办/逾期/部门分布/最近通知） | P0 | 全部（按范围） | 聚合查询 | 5.10 |
| FS-19 | 4 | 我的工作（负责/关注/确认/待我确认） | P0 | 全部 | `due_item` | 2.1 / 5.10 |
| FS-20 | 8.5 | 部门视图与统计（P0 基础 / P1 报表） | P0/P1 | Admin, Manager | 聚合查询 | 5.10 / 12.2 |
| FS-21 | 6.5 | 责任移交（单条/批量/接管确认 P1/影响清单） | P0/P1 | Admin, Manager | `handover_record`, `handover_item` | 5.8 / 7.2 |
| FS-22 | 8.4 | 延期申请与审批 | P1 | 全部 / Manager | `extension_request` | 5.6 / 12.2 |
| FS-23 | 7.3 | 附件管理（上传/元数据/鉴权下载/删除草稿） | P0 | 全部（按范围） | `item_attachment` | 5.3 / 9.3 / D10 |
| FS-24 | 7.1 | CSV 导入（模板/校验/错误行报告/分批写入） | P0 | Admin, Manager | `import_task` | 5.9 |
| FS-25 | 7.2 | CSV 导出（单事项/部门/全量工作空间） | P0 | Admin, Manager, Viewer(P1 开关) | `export_task` | 5.9 / 1.2 |
| FS-26 | 7.4 | 地点管理 | P1 | Admin | `location` | 3.5 / 12.2 |
| FS-27 | 7.5 | 外部联系人 | P1 | Admin, Manager | `external_contact` | 3.6 / 12.2 |
| FS-28 | 7.6 | 外部通知通道（SMTP / Webhook） | P1 | Admin | `workspace_setting` | 5.5 / D9 |
| FS-29 | 公开页 | 登录 / 密码重置 / 会话过期 | P0 | 全部 | `app_user`, `audit_log` | 11.4 |
| FS-30 | 9 | 个人资料 / 语言与日期偏好 / 修改密码 | P0 | 全部（本人） | `app_user` | 11.1 / 11.2 / 11.4 |
| FS-31 | 2.5 | 日历视图（月视图，`/calendar`，双日期与逾期持续展示，`week_start` 生效） | P0 | 全部（按范围） | `due_item` | 12.2 |
| FS-31+ | P1 占位 | SSO/OIDC、周报退订、PWA 安装 | P1 | — | — | 12.2 |

---

## 2. 权限模型

### 2.1 三个概念必须分清（PRD 中混在一起的缺口）

| 概念 | 定义 | 存储 | 谁管理 |
| --- | --- | --- | --- |
| **用户 User** | 全局登录账号（邮箱、密码、状态、语言偏好），可属于多个 Workspace | `app_user` | FS-01 用户管理（Admin） |
| **成员 Member** | 用户与某个 Workspace 的关系：所属部门、角色、加入状态 | `workspace_member` | FS-04 成员管理 |
| **角色 Role** | 一组「功能 × 操作 × 数据范围」权限；P0 为 4 个内置角色 | `workspace_member.role`（枚举）+ 权限矩阵常量；P1 可建表 | FS-03 角色与权限 |

> 一个用户被删除账号后，其历史 `ItemActivity.actor_name_snapshot` 仍保留人名文本（PRD 7.8 / 11.3）。

### 2.2 内置角色定义

| 角色 key | 名称（en / zh-CN） | 数据范围 | 典型能力 |
| --- | --- | --- | --- |
| `WORKSPACE_ADMIN` | Workspace Admin / 工作空间管理员 | 本 Workspace 全部 | 全部功能，含用户/部门/角色/安全/审计/全量导出 |
| `DEPT_MANAGER` | Department Manager / 部门负责人 | 本 Department | 本部门事项、成员、移交、确认、部门统计、提醒规则 |
| `MEMBER` | Member / 成员 | 本人 + 本部门授权事项 | 处理我的事项、上传附件、申请延期、查看被授权事项 |
| `VIEWER` | Viewer / 只读成员 | 被授权范围 | 只读；导出由 Admin 开关控制（P1） |

### 2.3 功能 × 操作权限矩阵（C=创建 R=读取 U=更新 D=删除 A=审批 X=导出）

| 功能 | Admin | Manager | Member | Viewer |
| --- | --- | --- | --- | --- |
| FS-01 用户管理 | CRUDX | R(本部门成员) | — | — |
| FS-02 部门管理 | CRUD | R(本部门) | R(本部门名) | R |
| FS-03 角色与权限 | R/U(分配) / 配置 | R | — | — |
| FS-04 成员管理 | CRUD | CRU(本部门) | — | — |
| FS-05 空间设置 | CRU | R | R | R |
| FS-06 安全设置 | RU | — | — | — |
| FS-07 审计日志 | RX | R(本部门业务日志) | — | — |
| FS-08/09 事项列表与新建 | CRUDX | CRUD(本部门) | CRU(授权部门) / 本人 | R(授权) |
| FS-10 处理闭环 | CRUD + A(确认) | CRUD + A(本部门) | CRU(本人) | R |
| FS-11/12 分类标签 / 归档 | CRUD | R / U(本部门归档) | R | R |
| FS-13/14 周期模板 / 实例 | CRUD | CRU(本部门模板) / R(实例) | R / U(本人实例) | R |
| FS-15/16 提醒规则 / 日志 | CRUDX | CRU(本部门) / R | R(本人事项计划) | — |
| FS-17 通知中心 | R(本人) | R(本人) | R(本人) | R(本人) |
| FS-18/19/20 工作台 / 我的 / 部门统计 | R(全局) | R(本部门) | R(本人) | R(授权) |
| FS-21 责任移交 | CRU(跨部门) | CRU(本部门) | — | — |
| FS-23 附件 | CRUDX | CRUD(本部门) | CRU(本人事项) | R(授权, 需鉴权) |
| FS-24/25 CSV 导入导出 | CRU / X(全量) | CRU / X(部门) | X(本人台账, P1) | X(P1 开关) |
| FS-29/30 登录 / 个人偏好 | 本人 | 本人 | 本人 | 本人 |

### 2.4 数据范围规则（服务端强制，前端隐藏只作体验）

1. 所有查询自动带 `workspace_id`；部门级角色再带 `department_id`；Member 再带 `owner/backup/reviewer/watcher` 关系；
2. 前端传入的 `workspace_id` / `role` 一律不信任（SDD S-03）；
3. 附件下载、CSV 导出、通知、统计全部走同一范围判定；
4. 已完成事项历史：普通成员不可改删；
5. 权限拒绝写 `audit_log`。

---

## 3. 功能详细规格

> 字段表列含义：**必填**（是/否/条件）、**来源**（用户输入 / 系统生成 / 计算派生 / 继承）、**展示**（L=列表 D=详情 F=表单 —=不展示）、**权限**（谁可见可改）。

### 3.1 【组织与权限】FS-01 用户管理（本次补齐）

| 项 | 内容 |
| --- | --- |
| 入口 | 菜单 `6 组织与权限 → 6.1 用户管理`；面包屑 `Organization / Users` |
| 角色 / 优先级 | Admin（Manager 只读本部门成员快照）/ P0 |
| PRD 依据 | 5.1、5.11、11.4、7.8、11.3 |
| 关联表 | `app_user`, `workspace_member`, `item_activity`, `audit_log` |
| 页面区块 | ① 顶部统计（总用户 / 活跃 / 停用 / 锁定 / 待接受邀请）② 筛选与搜索 ③ 用户表格 ④ 批量操作条 ⑤ 用户详情抽屉（资料 / 所属空间与角色 / 名下事项 / 最近活动）⑥ 邀请弹窗 |

**字段表**

| 字段 key | 名称 en / zh-CN | 类型 | 必填 | 默认与来源 | 校验规则 | 展示 / 权限 |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | ID / 编号 | BIGINT | 是 | 系统生成（分布式 ID） | 唯一、不可改 | D / 只读 |
| `email` | Email / 邮箱 | VARCHAR(255) | 是 | 用户输入 | RFC 邮箱格式、小写归一化、全局唯一、禁用一次性邮箱不强制 | L,D,F / Admin 可改（需验证新邮箱 P1） |
| `display_name` | Display name / 显示名 | VARCHAR(80) | 是 | 用户输入 | 1–80 字符、去除首尾空格、禁止控制字符 | L,D,F / Admin 与本人可改 |
| `password_hash` | Password hash / 密码哈希 | VARCHAR(255) | 是 | 系统生成 | Argon2id（SDD S-01）；**永不展示、永不返回 API** | — / 不可见 |
| `status` | Status / 状态 | ENUM | 是 | `ACTIVE` | `ACTIVE / INVITED / DISABLED / LOCKED / DELETED` 状态机 | L,D,F / Admin 可改 |
| `locale` | Language / 语言 | VARCHAR(10) | 否 | 继承 Workspace 默认 | 白名单 `en`,`zh-CN` | D,F / 本人 + Admin |
| `timezone` | Timezone / 时区 | VARCHAR(64) | 否 | 继承 Workspace | IANA 时区名 | D,F / 本人 + Admin |
| `date_format` | Date format / 日期格式 | VARCHAR(20) | 否 | 继承 Workspace | 枚举 `MM/DD/YYYY` 等 | D,F / 本人 + Admin |
| `week_start` | Week starts on / 周起始日 | ENUM | 否 | 继承 Workspace | `MONDAY / SUNDAY` 等 | D,F / 本人 + Admin |
| `failed_login_count` | Failed logins / 失败次数 | INT | 是 | 系统计数 `0` | ≥0；登录成功清零 | D / Admin 只读 |
| `locked_until` | Locked until / 锁定至 | DATETIME(3) UTC | 否 | 系统生成 | 达到阈值时写入 | D / Admin 只读 |
| `last_login_at` | Last login / 最后登录 | DATETIME(3) UTC | 否 | 系统生成 | 登录成功更新 | L,D / Admin 只读 |
| `last_login_ip` | Last login IP / 最后登录 IP | VARCHAR(45) | 否 | 系统生成 | 日志脱敏展示（SDD S-07） | D / Admin 只读 |
| `created_at` / `updated_at` | Created / Updated | DATETIME(3) UTC | 是 | 系统生成 | 自动 | L,D / 只读 |
| `deleted_at` | Deleted at / 删除时间 | DATETIME(3) UTC | 否 | 系统生成 | 删除账号时写入 | — / Admin 只读 |
| `workspace_count` | Workspaces / 所属空间数 | INT | — | 计算派生 | 由 `workspace_member` 计数 | D / Admin 只读 |
| `active_item_count` | Active items / 名下未完成事项数 | INT | — | 计算派生 | 按 owner 统计非 Completed/Cancelled | L,D / Admin、Manager(本部门) |

**操作与按钮**

| 按钮 | 前置条件 | 行为 | 二次确认 |
| --- | --- | --- | --- |
| `Invite user` | Admin | 填邮箱 + 选择 Workspace/部门/角色 → 生成 `INVITED` 用户与邀请记录 → 发送邀请（P0 站内，P1 邮件） | 否 |
| `Resend invitation` | 状态 `INVITED` | 重发邀请，重置有效期 | 否 |
| `Edit user` | Admin 或本人 | 改显示名 / 语言 / 时区 / 日期格式 | 否 |
| `Disable` / `Enable` | 非本人、非 DELETED | 切换 `ACTIVE ↔ DISABLED`；禁用即会话失效 | 是（禁用） |
| `Unlock` | 状态 `LOCKED` | 清 `locked_until` 与失败计数 | 否 |
| `Reset password` | Admin | 生成一次性重置链接/临时口令，写审计；**不显示旧密码** | 是 |
| `Delete account` | 非本人、非当前唯一 Admin | 清凭证/邮箱/密码，业务事项转 `Unassigned` 并通知部门负责人，保留人名快照 | 是（输入邮箱确认） |
| `View items` | — | 跳转事项列表并按 owner 过滤 | 否 |
| `Export users` (P1) | Admin | 导出用户清单（不含哈希） | 否 |

**列表列 / 筛选**：显示名、邮箱、状态徽标、角色（来自 `workspace_member`）、部门、名下未完成事项数、最后登录、创建时间、操作；筛选 = 状态 / 角色 / 部门 / 关键词 / 创建时间；排序 = 创建时间 / 显示名 / 最后登录。

**业务规则**：① 用户是全局账号，可属于多个 Workspace；② 停用/删除不清空业务历史，`actor_name_snapshot` 保留；③ 删除账号不得成为「无 Admin 工作空间」；④ 移除成员（FS-04）≠ 删除账号（FS-01）；⑤ 每个写操作写 `audit_log`。

**校验与错误码**：`AUTH_EMAIL_EXISTS`、`VALIDATION_EMAIL_FORMAT`、`VALIDATION_DISPLAY_NAME_LENGTH`、`USER_NOT_FOUND`、`USER_HAS_ACTIVE_ITEMS`、`USER_LAST_ADMIN`、`USER_SELF_OPERATION_DENIED`、`PERM_DENIED`。

**Web / Mobile**：Web 表格高密度 + 详情抽屉；Mobile 卡片列表 + 点击进二级详情，操作收进「More」菜单。

**审计**：`USER_CREATED / USER_INVITED / USER_UPDATED / USER_DISABLED / USER_ENABLED / USER_UNLOCKED / PASSWORD_RESET / USER_DELETED`，含操作人、UTC 时间、前后值。

---

### 3.2 【组织与权限】FS-02 部门管理（本次补齐）

| 项 | 内容 |
| --- | --- |
| 入口 | `6 组织与权限 → 6.2 部门管理` |
| 角色 / 优先级 / PRD | Admin（Manager 只读本部门）/ P0 / 5.2 |
| 关联表 | `department`, `workspace_member`, `due_item`, `reminder_rule` |
| 页面区块 | ① 部门树/列表（P0 扁平，无层级）② 部门详情（基本信息 / 负责人 / 默认规则 / 成员清单 / 事项清单）③ 归档区 ④ 独立部门模式提示 |

**字段表**

| 字段 key | 名称 | 类型 | 必填 | 默认与来源 | 校验规则 | 展示 / 权限 |
| --- | --- | --- | --- | --- | --- | --- |
| `id` | ID | BIGINT | 是 | 系统生成 | 唯一 | D |
| `workspace_id` | Workspace | BIGINT | 是 | 系统注入 | 不接受前端传值 | — |
| `name` | Department name / 部门名称 | VARCHAR(100) | 是 | 用户输入 | 同 Workspace 内唯一（不区分大小写）、1–100 | L,D,F / Admin 可改 |
| `code` | Code / 部门编码 | VARCHAR(32) | 否 | 用户输入 | 同 Workspace 唯一、字母数字与 `-_` | L,D,F |
| `description` | Description / 描述 | TEXT | 否 | 用户输入 | ≤ 1000 字符 | D,F |
| `manager_user_id` | Manager / 部门负责人 | BIGINT | 否 | 选择本 Workspace 成员 | 必须是 ACTIVE 成员；可为空（则无 Manager） | L,D,F / Admin |
| `default_reviewer_user_id` | Default reviewer / 默认确认人 | BIGINT | 否 | 选择成员 | 同上 | D,F / Admin |
| `default_reminder_rule_id` | Default reminder rule / 默认提醒规则 | BIGINT | 否 | 选择 `reminder_rule` 或继承 Workspace | 必须存在且属于本 Workspace | D,F / Admin |
| `status` | Status / 状态 | ENUM | 是 | `ACTIVE` | `ACTIVE / ARCHIVED`；不做物理删除 | L,D,F |
| `member_count` / `item_count` | Members / Items | INT | — | 计算派生 | 实时/缓存计数 | L,D |
| `created_at` / `updated_at` | Created / Updated | DATETIME(3) UTC | 是 | 系统生成 | 自动 | D |

**操作与按钮**：`Create department`、`Edit`、`Set manager`、`Set defaults`、`View members`（跳 FS-04 带部门过滤）、`View items`（跳 FS-08 带部门过滤）、`Archive`（前置：无进行中事项，否则先移交或批量改状态）、`Restore`、`Reassign items`(P1)。归档需二次确认并显示影响成员数/事项数。

**业务规则**：① 部门不做层级（PRD 4.1）；② 独立部门模式：Workspace 只有一个默认 `General` 部门时，界面隐藏「部门」字段与菜单，但数据层仍写入（PRD 2.3）；③ 归档部门不删除其事项，事项保留 `department_id`；④ 部门负责人变更后，其默认确认/提醒规则不自动改，需提示；⑤ 归档前检查 `In progress / Pending review` 事项。

**校验与错误码**：`DEPT_NAME_DUPLICATE`、`DEPT_CODE_DUPLICATE`、`DEPT_HAS_ACTIVE_ITEMS`、`DEPT_MANAGER_NOT_MEMBER`、`DEPT_NOT_FOUND`、`PERM_DENIED`。

**Web / Mobile**：Web 表格 + 右侧详情面板；Mobile 列表 → 二级详情页，分组折叠。

**审计**：`DEPT_CREATED / UPDATED / ARCHIVED / RESTORED / MANAGER_CHANGED / DEFAULTS_CHANGED`。

---

### 3.3 【组织与权限】FS-03 角色与权限（本次补齐）

| 项 | 内容 |
| --- | --- |
| 入口 | `6 组织与权限 → 6.4 角色与权限` |
| 角色 / 优先级 / PRD | Admin（配置与分配）；Manager 只读 / P0 / 6.1、6.2 |
| 关联表 | `workspace_member.role`（P0 枚举）+ 权限矩阵常量；P1 `role` / `permission` 表（决策项 D-02） |
| 页面区块 | ① 角色卡片列表（4 内置 + P1 自定义）② 权限矩阵（功能 × 操作 × 数据范围）③ 成员分配区（按角色筛选成员）④ Viewer 导出开关 ⑤ 角色变更记录 |

**字段表（角色视图）**

| 字段 key | 名称 | 类型 | 必填 | 默认与来源 | 校验规则 | 展示 / 权限 |
| --- | --- | --- | --- | --- | --- | --- |
| `role_key` | Role key / 角色标识 | VARCHAR(40) | 是 | 系统内置 | `WORKSPACE_ADMIN / DEPT_MANAGER / MEMBER / VIEWER`；P1 自定义需唯一 | L,D / 只读 |
| `name` / `i18n_key` | Name / 名称 | VARCHAR(80) | 是 | 系统 | `enum.role.*` 走 i18n | L,D |
| `description` | Description / 说明 | TEXT | 是 | 系统 | 说明该角色能做什么、数据范围 | L,D |
| `data_scope` | Data scope / 数据范围 | ENUM | 是 | 系统 | `WORKSPACE / DEPARTMENT / SELF / GRANTED` | L,D |
| `permissions` | Permissions / 权限项 | JSON | 是 | 系统常量（P0） | 见 2.3 矩阵；P1 可编辑 | D / Admin 只读(P0) |
| `is_system` | System role / 内置 | BOOL | 是 | `true` | 内置角色不可删除、不可改 role_key | D |
| `export_allowed` | Export allowed / 允许导出 | BOOL | 是 | `false`（Viewer） | Admin 可切换，控制 FS-25 Viewer 导出 | D,F / Admin |
| `member_count` | Members / 成员数 | INT | — | 计算派生 | 按角色统计 | L,D |
| `updated_at` / `updated_by` | Updated | DATETIME / BIGINT | 是 | 系统 | 每次配置变更写审计 | D |

**权限项矩阵**（P0 即可编辑：内置角色可改权限项，也可新建自定义角色并赋权，变更写审计）：功能 FS-01~FS-31 × 操作 `C/R/U/D/A/X` × 数据范围 `WORKSPACE/DEPARTMENT/SELF/GRANTED`，取值 `ALLOW / DENY / CONDITIONAL(本部门/本人)`。完整矩阵见 2.3。

**操作与按钮**：`View permissions`（展开矩阵）、`Assign members`（跳 FS-04 带角色过滤）、`Toggle Viewer export`（开关 + 二次确认）、`Create custom role`(P1)、`Edit custom role`(P1)、`Delete custom role`(P1，前置无成员)、`Export role matrix`(P1)。

**业务规则**：① P0 只有 4 个内置角色，权限矩阵为系统常量，界面只读；② 角色变更立即生效并使会话中的权限缓存失效；③ 不能把最后一个 Admin 降级；④ 任何分配/开关变更写审计；⑤ 前端隐藏 ≠ 服务端放行。

**校验与错误码**：`ROLE_NOT_FOUND`、`ROLE_SYSTEM_IMMUTABLE`、`ROLE_LAST_ADMIN`、`ROLE_HAS_MEMBERS`、`PERM_DENIED`。

**Web / Mobile**：Web 左侧角色列表 + 右侧矩阵表格（可横向滚动）；Mobile 角色卡片 → 二级页按功能分组列出权限项。

---

### 3.4 【组织与权限】FS-04 成员管理

| 项 | 内容 |
| --- | --- |
| 入口 | `6 组织与权限 → 6.3 成员管理`（= PRD 5.1/5.11 的邀请与移除） |
| 角色 / 优先级 | Admin（全部），Manager（本部门）/ P0 |
| 关联表 | `workspace_member`, `invitation`, `app_user`, `department` |
| 页面区块 | 成员表格 / 邀请弹窗 / 待接受邀请 / 成员详情（名下事项数、所属部门、角色）/ 移除确认 |

**字段**：`id` BIGINT/系统 · `workspace_id` BIGINT/系统 · `user_id` BIGINT/必填/引用 `app_user` · `department_id` BIGINT/条件必填（非独立部门模式）/引用 `department` · `role` ENUM/必填/默认 `MEMBER` · `status` ENUM/必填/`ACTIVE`（`INVITED / ACTIVE / REMOVED`）· `invited_by` BIGINT/系统 · `invited_at` / `joined_at` DATETIME(3) · `removed_at` DATETIME(3) · `active_item_count` INT/派生 · `note` TEXT/可选。唯一约束 `(workspace_id, user_id)`（SDD 5.4）。

**操作**：`Invite member`（邮箱 + 角色 + 部门 → 若邮箱无账号则同时创建 `INVITED` 用户，联动 FS-01）、`Resend`、`Accept invitation`（被邀请人）、`Change role`、`Change department`、`Remove member`（前置：展示名下未完成事项数，提示需先移交；移除 ≠ 删除账号）、`View items`。

**规则**：移除成员后其名下事项进入 `Unassigned` 并高亮（PRD 7.2 / 6.2）；角色变更写审计；成员详情显示「名下事项数」用于离职移交场景。

**错误码**：`MEMBER_ALREADY_EXISTS`、`MEMBER_HAS_ACTIVE_ITEMS`、`MEMBER_NOT_FOUND`、`INVITATION_EXPIRED`、`PERM_DENIED`。

**Web / Mobile**：Web 表格 + 批量改角色/部门；Mobile 卡片 + 二级详情。

---

### 3.5 【管理设置】FS-05 工作空间设置

| 项 | 内容 |
| --- | --- |
| 入口 | `8 管理设置 → 8.1`；首次登录创建向导 |
| 角色 / 优先级 / PRD | Admin / P0 / 5.1、10.3 |
| 关联表 | `workspace`, `department`（默认 `General`） |
| 页面区块 | 基本信息 / 时区与本地化 / 默认提醒规则 / 使用模式（企业多部门 / 独立部门）/ 危险操作（归档工作空间） |

**字段**：`id` BIGINT · `name` VARCHAR(120)/必填/同用户可见范围内唯一 · `slug` VARCHAR(64)/系统生成 · `timezone` VARCHAR(64)/必填/IANA/默认 `UTC` · `locale` VARCHAR(10)/必填/默认 `en` · `date_format` VARCHAR(20)/默认 `MM/DD/YYYY` · `week_start` ENUM/默认 `MONDAY` · `default_reminder_rule_id` BIGINT · `mode` ENUM `MULTI_DEPT / SINGLE_DEPT` · `status` ENUM `ACTIVE / ARCHIVED` · `created_at` / `updated_at`。

**操作**：`Create workspace`（自动建 `General` 部门并把创建人设为 Admin）、`Switch workspace`（顶部切换器）、`Save settings`、**`Change timezone`**（二次确认 → 重算未发送提醒，旧计划 `Superseded`，PRD 7.7）、`Archive workspace`（二次确认 + 提示先全量导出）。

**错误码**：`WORKSPACE_NAME_DUPLICATE`、`WORKSPACE_TIMEZONE_INVALID`、`WORKSPACE_NOT_FOUND`、`WORKSPACE_HAS_ACTIVE_ITEMS`。

**Web / Mobile**：Web 分组表单；Mobile 分组列表 + 二级编辑；时区变更在 Mobile 用底部确认弹层。

---

### 3.6 【管理设置】FS-06 安全设置

| 项 | 内容 |
| --- | --- |
| 入口 / 角色 / PRD | `8.2` / Admin / 11.4、SDD 9.2 |
| 关联表 | `workspace_setting`（配置项），`audit_log` |
| 页面区块 | 密码策略 / 会话与锁定 / CSRF 与 CORS / API 文档与 Actuator 暴露 / 出站通道开关 |

**字段**：`password_min_length` INT/默认 12 · `password_hash_algo` ENUM/默认 `ARGON2ID` · `password_allow_unicode` BOOL/默认 true · `session_idle_timeout_min` INT/默认 30 · `session_absolute_timeout_hour` INT/默认 12 · `max_failed_login` INT/默认 5 · `lock_duration_min` INT/默认 15 · `csrf_enabled` BOOL/默认 true · `cookie_samesite` ENUM/默认 `LAX` · `cors_allowed_origins` VARCHAR(500)/白名单/默认同源 · `swagger_enabled` BOOL/默认 false(prod) · `actuator_exposed_endpoints` VARCHAR(200)/默认 `health,info` · `smtp_enabled` / `webhook_enabled` BOOL/默认 false(P1) · `rate_limit_login_per_min` INT/默认 10 · `rate_limit_export_per_hour` INT/默认 20。

**操作**：`Save`（逐项校验范围）、`Reset to defaults`、`Test SMTP`(P1，不发送真实邮件)、`View security checklist`（ASVS L1 自检入口）。

**规则**：全部配置存服务端、前端只读渲染或 Admin 编辑；**不写真实密码/密钥**，密钥走环境变量（SDD 4.6）；修改后写审计；禁止关闭 CSRF（P0）。

**错误码**：`SETTING_VALUE_OUT_OF_RANGE`、`SETTING_CORS_WILDCARD_WITH_CREDENTIALS`、`PERM_DENIED`。

---

### 3.7 【管理设置】FS-07 审计日志

**字段**：`id` BIGINT · `workspace_id` BIGINT · `actor_user_id` BIGINT · `actor_name_snapshot` VARCHAR(80) · `action` VARCHAR(60)（`USER_*` / `DEPT_*` / `ROLE_*` / `ITEM_*` / `PERM_DENIED` / `LOGIN_*` / `CONFIG_*`）· `target_type` ENUM · `target_id` BIGINT · `before_json` / `after_json` JSON · `ip` VARCHAR(45)（脱敏）· `user_agent` VARCHAR(255) · `trace_id` VARCHAR(64) · `created_at` DATETIME(3) UTC。
**列表列 / 筛选**：时间、操作人、动作、对象、IP、结果；筛选 = 时间区间 / 操作人 / 动作 / 对象类型 / 关键字。
**操作**：`View detail`（前后值 diff）、`Export`(P1)、`Refresh`。**权限**：Admin 全局、Manager 本部门业务日志。**规则**：追加写、不可改删、日志脱敏（SDD S-07）。

---

### 3.8 【事项管理】FS-08 事项列表

**字段与列**：`id` · `title` VARCHAR(200)/必填 · `item_no` VARCHAR(32)/系统生成/展示编号 · `category_id` · `department_id` · `owner_user_id` / `backup_owner_user_id` / `reviewer_user_id` ENUM 引用成员 · `status` ENUM(7 态) · `valid_from` DATE · `expiry_date` DATE · `action_deadline` DATE · `notice_period_days` INT · `due_date` DATE(周期实例) · `location_id`(P1) · `tags` 多值 · `updated_at` · **派生列** `risk`(`Overdue / Due soon / Unassigned`)、`days_left`、`watchers_count`、`attachment_count`。
**筛选**：部门、分类、负责人、状态、日期区间、地点(P1)、标签、关键词、只看我负责/我关注；**排序**：action_deadline(默认)、expiry_date、created_at、title；**分页**：默认 25/页，上限 100。
**操作**：`New item`、`View`、`Edit`、`Cancel`、`Archive`、`Batch reassign`(P1)、`Batch archive`、`Export selected`、`Clear filters`、视图切换（表格 / 日历，均为 P0）。
**空态/错误**：无数据 → `Create first item`；筛选无结果 → `Clear filters`；加载失败 → `Retry` + traceId。
**Web / Mobile**：Web 多列筛选栏 + 表格；Mobile 筛选抽屉 + chips + 卡片（列优先级见 PDD 6.2）。

---

### 3.9 【事项管理】FS-09 新建与编辑事项（字段级核心）

| 分区 | 字段 key | 类型 | 必填 | 默认与来源 | 校验规则 |
| --- | --- | --- | --- | --- | --- |
| 基本信息 | `title` | VARCHAR(200) | 是 | 用户输入 | 1–200，去首尾空格 |
| | `template_key` | ENUM | 否 | 用户选择 / `CUSTOM` | 6 内置模板之一 |
| | `category_id` | BIGINT | 是 | 选择 `item_category` | 属于本 Workspace |
| | `description` | TEXT | 否 | 用户输入 | ≤ 5000 |
| | `department_id` | BIGINT | 是 | 用户选择 / 继承 | 独立部门模式下隐藏，写 `General` |
| | `location_id` | BIGINT | 否 | 选择(P1) / 文本(P0) | — |
| | `tag_ids` | JSON/多值 | 否 | 选择或新建标签 | 每 Workspace 唯一 |
| 时间信息 | `valid_from` | DATE | 否 | 用户输入 | 合法日期；≤ `expiry_date`（若同填） |
| | `expiry_date` | DATE | 条件 | 用户输入 | 与 `action_deadline` 至少填一个 |
| | `notice_period_days` | INT | 否 | 默认 30 / 继承模板 | 0–3650，整数 |
| | `action_deadline_auto` | BOOL | 否 | 默认 true | 自动 = `expiry_date - notice_period_days` |
| | `action_deadline` | DATE | 条件 | 自动推算或手工覆盖 | 手工覆盖需二次确认；缩短到过去需确认（PRD 7.1） |
| | `auto_renew` | BOOL | 否 | `false` | 仅提示用途，不触发自动续约逻辑 |
| | `recurrence_rule` | VARCHAR(255) | 否 | RRULE 简化配置 | 与 FS-13 模板联动 |
| 责任信息 | `owner_user_id` | BIGINT | 是 | 成员选择 | ACTIVE 成员、同 Workspace |
| | `backup_owner_user_id` | BIGINT | 否 | 成员选择 | 不得与 owner 相同 |
| | `reviewer_user_id` | BIGINT | 否 | 选择 / 继承部门默认 | ACTIVE 成员 |
| | `watcher_user_ids` | 多值 | 否 | 成员选择 | 去重 |
| 提醒规则 | `reminder_rule_id` | BIGINT | 否 | 选择 / 继承部门或空间默认 | 属于本 Workspace |
| | `reminder_nodes` | JSON | 否 | 多选 `-90/-60/-30/-14/-7/-3/-1/0` | 至少 1 项（若自定义） |
| | `reminder_targets` | JSON | 否 | 默认 `[OWNER]` | `OWNER/BACKUP/WATCHER/REVIEWER/DEPT_MANAGER` |
| | `overdue_repeat_days` | INT | 否 | 默认 0 | 0–30；>0 时生成逾期重复提醒 |
| 附件 | `attachments` | 文件列表 | 否 | 上传 / 占位 | MIME 白名单 + 大小上限（FS-23） |
| 变更原因 | `change_reason` | VARCHAR(500) | 条件 | 编辑时必填（日期/负责人/状态变更） | 1–500，写入 `ItemActivity` |

**操作**：`Choose template`（6 模板预填）、`Save draft`、`Create`、`Cancel`、`Preview reminders`（实时显示将生成 N 条计划）、`Override action deadline`（二次确认）。
**错误码**：`VALIDATION_TITLE_REQUIRED`、`VALIDATION_DATE_REQUIRED`、`VALIDATION_DATE_ORDER`、`VALIDATION_OWNER_REQUIRED`、`VALIDATION_NOTICE_PERIOD_RANGE`、`VALIDATION_DEADLINE_IN_PAST_CONFIRM`、`ITEM_STATE_ILLEGAL_TRANSITION`。
**Web / Mobile**：Web 左侧分区锚点 + 固定操作条；Mobile 折叠分区 + 底部主按钮。
**审计**：`ITEM_CREATED / ITEM_UPDATED / ITEM_DATE_CHANGED / ITEM_OWNER_CHANGED`，含前后值、原因、操作人。

---

### 3.10 【事项管理】FS-10 事项详情与处理闭环

**页面区块与字段**：头部（`item_no`, `title`, `status`, `risk`）、双日期区（`expiry_date`, `action_deadline`, `notice_period_days`, `days_left`, `auto` 标记）、责任区（4 类责任人 + 头像）、提醒计划区（`planned_at`, `targets`, `status`, `error_code`）、附件区（`file_name`, `mime`, `size`, `uploaded_by`, `uploaded_at`）、处理区（`progress_note` TEXT, `completion_note` TEXT, `evidence_files`, `reject_reason`, `extension_request`）、时间轴（`ItemActivity`：`action`, `before_json`, `after_json`, `remark`, `actor_name_snapshot`, `created_at`）、延续关系（`predecessor_item_id`, `successor_item_id`）。

**状态机**：`Draft → Not started → In progress → Pending review → Completed → Archived`；`Not started → Cancelled`（必填 `cancel_reason`）；`Pending review → In progress`（必填 `reject_reason`）。非法流转禁用按钮并提示。

**操作与按钮**：`Start`、`Update progress`、`Submit for review`（说明 + 凭证，可按模板要求必填）、`Confirm`、`Reject`、`Request extension`(P1)、`Cancel`、`Archive`、`Edit dates/owner`（需原因）、`Download attachment`（占位）、`View reminder plans`。

**规则**：提交完成后确认人才能确认/退回；退回必填原因；已完成事项历史普通成员不可改删；每次动作写 `ItemActivity`；日期/负责人变更触发提醒重算（SDD 6.2）。

**错误码**：`ITEM_STATE_ILLEGAL_TRANSITION`、`VALIDATION_COMPLETION_NOTE_REQUIRED`、`VALIDATION_EVIDENCE_REQUIRED`、`VALIDATION_REJECT_REASON_REQUIRED`、`VALIDATION_CANCEL_REASON_REQUIRED`、`PERM_NOT_REVIEWER`。

---

### 3.11 【事项管理】FS-11 分类与标签管理

**字段**：`item_category`：`id`, `workspace_id`, `name` VARCHAR(80)/必填/同空间唯一, `i18n_key` VARCHAR(80)/系统或自定义, `color` VARCHAR(7)/可选, `sort` INT/默认 0, `is_system` BOOL, `created_at`。`tag`：`id`, `workspace_id`, `name` VARCHAR(50)/唯一, `created_at`。`due_item_tag`：`item_id`, `tag_id`。
**操作**：`Create/Edit/Reorder/Archive category`、`Create/Merge/Delete tag`、`Assign tags`。**规则**：系统分类（6 模板对应）不可删；名称走 i18n key（SDD 3.9）；删除标签只解绑不删事项。**错误码**：`CATEGORY_NAME_DUPLICATE`、`CATEGORY_SYSTEM_IMMUTABLE`、`TAG_IN_USE`。

### 3.12 【事项管理】FS-12 归档与回收站

**字段**：`status` ENUM `ARCHIVED` / `CANCELLED` · `archived_at` / `cancelled_at` DATETIME(3) · `cancel_reason` VARCHAR(500) · `archived_by` BIGINT。**操作**：`Archive`、`Restore`、`Delete draft`（仅 `Draft` 可物理删，二次确认）、`Bulk archive`。**规则**：已生效事项禁止物理删（PRD 7.6）；归档不影响统计口径（提供含/不含归档开关）；恢复回到归档前状态。**错误码**：`ITEM_DELETE_NOT_DRAFT`、`ITEM_ALREADY_ARCHIVED`。

### 3.13 【周期事项】FS-13 周期模板

**字段**：`id` · `workspace_id` · `name` VARCHAR(120)/必填 · `category_id` · `department_id` · `rrule` VARCHAR(255)/必填（简化：DAILY/WEEKLY/MONTHLY/QUARTERLY/YEARLY + 间隔 + 月内第几日/星期几）· `due_offset_days` INT/默认 0 · `default_owner_user_id` · `default_reviewer_user_id` · `default_reminder_rule_id` · `must_upload_evidence` BOOL · `completion_instruction` TEXT · `next_generate_at` DATETIME(3) UTC/系统 · `status` ENUM `ACTIVE / PAUSED / ARCHIVED` · `created_at`/`updated_at`。
**操作**：`Create/Edit template`、`Pause/Resume`、`Generate next occurrence`（手动触发，`uk_template_period` 防重）、`View occurrences`、`Duplicate`。**规则**：只滚动生成 1–2 期；模板变更只影响未生成实例；完成当期自动生成下一期；历史实例不可覆盖（PRD 7.5）。**错误码**：`RRULE_INVALID`、`TEMPLATE_HAS_FUTURE_OCCURRENCES`、`OCCURRENCE_ALREADY_EXISTS`。

### 3.14 【周期事项】FS-14 周期实例

**字段**：`id` · `template_id` · `item_id` · `period_key` VARCHAR(32)/必填（如 `2026-12`）· `due_date` DATE · `status` ENUM（同事项状态）· `completed_at` DATETIME(3) · `skipped_reason` VARCHAR(500) · `is_overridden` BOOL（是否单独覆盖负责人/日期）· `created_at`。唯一约束 `(template_id, period_key)`。
**操作**：`View / Start / Submit / Confirm`（复用 FS-10）、`Skip occurrence`（必填原因）、`Override owner/deadline`（仅本期）、`Generate next`。**规则**：Skip 不影响下一期；完成当期 → 生成下一期；暂停模板不再生成。**错误码**：`VALIDATION_SKIP_REASON_REQUIRED`、`OCCURRENCE_HISTORY_IMMUTABLE`。

### 3.15 【提醒与通知】FS-15 提醒规则

**字段**：`id` · `workspace_id` · `scope` ENUM `ITEM / TEMPLATE / WORKSPACE / DEPARTMENT` · `scope_id` BIGINT（条件必填）· `name` VARCHAR(100) · `reminder_nodes` JSON · `targets` JSON · `overdue_repeat_days` INT · `channel` ENUM `IN_APP`(P0) / `EMAIL` / `WEBHOOK`(P1) · `is_default` BOOL · `created_at`/`updated_at`。
**操作**：`Create/Edit/Set as default`、`Assign to item/template/department`、`Preview next 3 reminders`（按 Workspace 时区换算）、`Delete`（前置：无引用）。**规则**：优先级 `事项级 > 模板级 > 部门默认 > 空间默认`；保存后重算未发送计划，旧计划 `Superseded`。**错误码**：`RULE_NO_NODES`、`RULE_NO_TARGETS`、`RULE_IN_USE`、`RULE_SCOPE_INVALID`。

### 3.16 【提醒与通知】FS-16 提醒计划与发送日志

**字段**：`reminder_plan`：`id`, `item_id`, `occurrence_id`, `rule_id`, `planned_at` DATETIME(3) UTC, `targets_json`, `status` ENUM `PLANNED/SENT/FAILED/RETRIED/SKIPPED/SUPERSEDED`, `idempotency_key` VARCHAR(128) **唯一**, `created_at`；`reminder_log`：`id`, `plan_id`, `item_id`, `planned_at`, `sent_at`, `channel`, `result` ENUM `SUCCESS/FAILED`, `error_code`, `error_msg`, `attempt_no`, `rendered_locale`, `rendered_content`(P1 出站快照)。
**操作**：`View plans`（按事项/状态/时间筛选）、`View failure reason`、`Retry`(有上限与退避)、`Mark skipped`、`Export logs`(P1)。**规则**：幂等键 `item_id + occurrence_id + rule_id + planned_at`；事项完成/取消 → 未发送计划 `Skipped`；日期/负责人变更 → 旧计划 `Superseded`；失败原因必须在通知中心可见（PRD 5.4）。**错误码**：`REMINDER_DUPLICATE_KEY`、`REMINDER_RETRY_LIMIT`、`REMINDER_PLAN_SUPERSEDED`。

### 3.17 【提醒与通知】FS-17 通知中心

**字段**：`id`, `workspace_id`, `user_id`, `type` ENUM(7 类：`DUE_SOON / OVERDUE / NEW_ASSIGNMENT / HANDOVER / PENDING_REVIEW / REJECTED / REMINDER_FAILED`), `i18n_key` VARCHAR(120), `payload_json` JSON（参数，不存渲染句子）, `read_at` DATETIME(3), `created_at`, `is_mandatory` BOOL（强制业务通知不可退订）。
**操作**：`Mark as read`、`Mark all as read`、`Open target`（跳事项/移交/确认）、`Filter by type`、`Unsubscribe optional`(P2 周报)。**规则**：内容按当前语言渲染（SDD 3.9）；`REMINDER_FAILED` 必须显示 `error_code` + 本地化原因；未读计数缓存 5 分钟。**Web / Mobile**：Web 左筛选右列表；Mobile 全屏列表 + 顶部全部已读。

### 3.18 【工作台】FS-18 工作台

**字段（聚合）**：`total_items`、`due_soon_count`（默认阈值 30 天，可配）、`overdue_count`、`awaiting_me_count`、`pending_my_review_count`、`completed_this_month`、`dept_distribution` JSON、`recent_notifications` 列表、`include_archived` BOOL 开关。
**操作**：`Click stat card`（跳列表带筛选）、`View all todos`、`Refresh`、`Toggle include archived`。**规则**：逾期基准 `action_deadline → due_date → expiry_date`；`Overdue` 置顶；`Unassigned` 高亮告警；Admin 全局 / Manager 本部门 / Member 本人（FS-19）。

### 3.19 【我的工作】FS-19 我的工作

**Tab 与字段**：`我负责的`（`owner_user_id = me`）、`我关注的`（`watcher` 关系）、`我确认的`（`reviewer_user_id = me`）、`待我确认`（`status = PENDING_REVIEW`）；列同 FS-08 精简版；默认按 `action_deadline` 升序。
**操作**：`Open`、`Start`、`Submit`、`Confirm/Reject`、`Switch tab`。**Mobile**：顶部 Tab + 卡片列表。

### 3.20 【统计】FS-20 部门视图与统计

**字段**：`department_id`, `period` (本月/本季度/自定义), `total`, `completed_on_time`, `completed_late`, `overdue`, `in_progress`, `completion_rate`(派生), `by_category` JSON, `by_owner` JSON。
**操作**：`Switch department`(Admin)、`Switch period`、`Export report`(P1)、`Drill down`（跳列表）。**P0 只做基础卡片，P1 做图表报表**。

### 3.21 【协作】FS-21 责任移交

**字段**：`handover_record`：`id`, `workspace_id`, `from_user_id`, `to_user_id`, `reason` VARCHAR(500)/必填, `notified` BOOL, `confirmed_at` DATETIME(3), `item_count` INT, `created_by`, `created_at`；`handover_item`：`handover_id`, `item_id`, `before_owner_id`, `after_owner_id`。
**操作**：`Select target member`（同 Workspace）→ `Preview affected items`（N 项可展开）→ `Fill reason` → `Submit` → `Notify` → `Confirm takeover`(P1)。**规则**：单条 P0、批量 P1；拒绝接管 → `Unassigned` + 告警；历史处理记录保留；事务内更新 owner + 写记录 + 写时间轴 + 重算提醒对象。**错误码**：`VALIDATION_HANDOVER_REASON_REQUIRED`、`HANDOVER_TARGET_NOT_MEMBER`、`HANDOVER_NO_ITEMS`、`HANDOVER_SELF_TARGET`。

### 3.22 【协作】FS-22 延期申请与审批（P1）

**字段**：`id`, `item_id`, `old_deadline` DATE, `new_deadline` DATE/必填/须晚于旧值, `reason` VARCHAR(500)/必填, `requester_user_id`, `approver_user_id`, `status` ENUM `PENDING/APPROVED/REJECTED`, `decided_at`, `decision_note`。**操作**：`Request extension`、`Approve`、`Reject`（必填理由）；批准后重算提醒计划并写时间轴。

### 3.23 【数据】FS-23 附件管理

**字段**：`id`, `workspace_id`, `item_id`, `file_name` VARCHAR(255), `mime` VARCHAR(100), `size_bytes` BIGINT, `storage_key` VARCHAR(128)/系统随机, `sha256` VARCHAR(64), `uploaded_by`, `uploaded_at` DATETIME(3), `category` ENUM(`CONTRACT/CERTIFICATE/INSURANCE/EVIDENCE/OTHER`), `scan_status`(P1)。
**操作**：`Upload`（MIME 白名单 + 魔数 + 大小上限）、`Download`（每次重新鉴权 + `Content-Disposition: attachment` + `nosniff`）、`Delete`（仅草稿/未提交进展附件）、`View storage usage`。**规则**：禁止静态直链（PRD D10）、不使用原始文件名拼路径、导出不含二进制。**错误码**：`STORAGE_MIME_NOT_ALLOWED`、`STORAGE_SIZE_EXCEEDED`、`STORAGE_FILE_NOT_FOUND`、`PERM_ATTACHMENT_DENIED`。

### 3.24 【数据】FS-24 CSV 导入

**字段**：`import_task`：`id`, `workspace_id`, `file_name`, `status` ENUM `UPLOADING/VALIDATING/IMPORTING/COMPLETED/FAILED`, `total_rows`, `success_rows`, `failed_rows`, `report_key` VARCHAR(128), `locale`, `created_by`, `created_at`；**导入行字段**：`title`, `category`, `department`, `owner_email`, `valid_from`, `expiry_date`, `action_deadline`, `notice_period_days`, `reminder_rule`, `location`, `notes`。
**操作**：`Download template`（表头按当前语言渲染的说明）、`Upload`、`Validate`、`Import`（分批事务）、`Download error report`（行号 + 错误码 + 本地化原因）、`View task history`。**规则**：逐行校验（日期格式、必填、负责人邮箱存在、部门存在）；失败行不写入；错误报告不含他人数据；防 CSV 公式注入（SDD S-15）。**错误码**：`IO_INVALID_HEADER`、`IO_EMAIL_NOT_MEMBER`、`IO_DEPARTMENT_NOT_FOUND`、`IO_DATE_FORMAT`、`IO_ROW_FAILED`、`IO_FILE_TOO_LARGE`。

### 3.25 【数据】FS-25 CSV 导出

**字段**：`export_task`：`id`, `workspace_id`, `scope` ENUM `ITEM/DEPARTMENT/WORKSPACE`, `scope_id`, `status`, `file_name`, `locale`, `include_archived` BOOL, `row_count`, `created_by`, `created_at`。**导出列**：`item_no`, `title`, `category`, `department`, `status`, `owner`, `backup_owner`, `reviewer`, `valid_from`, `expiry_date`, `action_deadline`, `notice_period_days`, `due_date`, `template_id`, `period_key`, `last_progress_note`, `completed_at`, `created_at`（**稳定英文机器列名，保证可还原**；本地化表头 P1 可选）。
**操作**：`Select scope`、`Include archived`、`Generate CSV`（流式）、`Download`、`View history`。**规则**：Viewer 导出由 `export_allowed` 控制；不含附件二进制；限流；每次导出写审计。

### 3.26–3.28 【P1】地点 / 外部联系人 / 外部通知通道

- **FS-26 地点**：`id`, `workspace_id`, `name`, `country`, `state`, `address`, `status`；操作 CRUD + `View items by location`；校验 `LOCATION_NAME_DUPLICATE`。
- **FS-27 外部联系人**：`id`, `workspace_id`, `name`, `email`, `phone`, `organization`, `status`；可作为负责人但**只收邮件不登录**；校验邮箱唯一。
- **FS-28 外部通知通道**：`smtp_host/port/user/password_ref/tls`, `webhook_url`, `enabled`, `allowed_domains`（SSRF 白名单）, `last_test_at`；**密钥只存环境变量引用，不写明文**；默认关闭。

### 3.29 【公开页】FS-29 登录与密码重置

**字段**：登录 `email`, `password`, `remember_me`, `locale`；重置 `email`, `reset_token`, `new_password`, `confirm_password`。**操作**：`Sign in`、`Forgot password`、`Reset password`、`Resend`、`Sign out`。**规则**：统一失败文案防用户枚举；Argon2id 校验；失败计数与锁定（FS-06）；会话固定防护；CSRF Token；会话过期提示。**错误码**：`AUTH_INVALID_CREDENTIALS`、`AUTH_ACCOUNT_DISABLED`、`AUTH_ACCOUNT_LOCKED`、`AUTH_TOKEN_EXPIRED`、`VALIDATION_PASSWORD_WEAK`、`AUTH_CSRF_FAILED`。

### 3.30 【账号】FS-30 个人资料与偏好

**字段**：`display_name`, `email`, `locale`, `timezone`, `date_format`, `week_start`, `current_password`, `new_password`, `confirm_password`。**操作**：`Save profile`（语言即时切换）、`Change password`、`View sessions`(P1)、`Sign out all devices`(P1)。**规则**：个人偏好优先于 Workspace 默认（SDD 3.9.2）；改密码使其他会话失效。**错误码**：`VALIDATION_PASSWORD_MISMATCH`、`VALIDATION_CURRENT_PASSWORD_WRONG`。

### 3.31 【P1 占位】FS-31（日历已实装，见 2.7）

SSO/OIDC 登录、批量移交确认、部门统计图表、周报与退订、Viewer 导出开关细化。Demo 中只显示 `Coming soon`，不实现。

---

## 4. 数据字典（全实体字段级）

> 与 SDD 5.3 表清单一致；此处给出**完整字段清单与关键约束**，`✦` 表示主键，`U` 唯一，`I` 索引，`→` 外键/引用。类型简写：`B`=BIGINT, `V`=VARCHAR, `D`=DATE, `T`=DATETIME(3) UTC, `J`=JSON, `E`=ENUM, `X`=TEXT, `N`=BOOL。

### 4.1 组织与权限

| 表 | 字段 |
| --- | --- |
| `app_user` | ✦`id` B · `email` V(255) U · `display_name` V(80) · `password_hash` V(255) · `status` E(`ACTIVE/INVITED/DISABLED/LOCKED/DELETED`) I · `locale` V(10) · `timezone` V(64) · `date_format` V(20) · `week_start` E · `failed_login_count` B · `locked_until` T · `last_login_at` T · `last_login_ip` V(45) · `created_at` T · `updated_at` T · `deleted_at` T |
| `workspace` | ✦`id` B · `name` V(120) · `slug` V(64) U · `timezone` V(64) · `locale` V(10) · `date_format` V(20) · `week_start` E · `default_reminder_rule_id` B→ · `mode` E(`MULTI_DEPT/SINGLE_DEPT`) · `status` E · `created_at` T · `updated_at` T |
| `department` | ✦`id` B · `workspace_id` B I · `name` V(100) · `code` V(32) · `description` X · `manager_user_id` B→ · `default_reviewer_user_id` B→ · `default_reminder_rule_id` B→ · `status` E(`ACTIVE/ARCHIVED`) · `created_at` T · `updated_at` T · **U**(`workspace_id`,`name`), **U**(`workspace_id`,`code`) |
| `workspace_member` | ✦`id` B · `workspace_id` B I · `user_id` B→ · `department_id` B→ · `role` E(4 角色) · `status` E(`INVITED/ACTIVE/REMOVED`) · `invited_by` B→ · `invited_at` T · `joined_at` T · `removed_at` T · **U**(`workspace_id`,`user_id`) |
| `invitation` | ✦`id` B · `workspace_id` B · `email` V(255) · `token_hash` V(128) U · `role` E · `department_id` B · `expires_at` T · `accepted_at` T · `created_by` B |
| `role` / `permission`（P1，D-02） | ✦`id` B · `workspace_id` B · `role_key` V(40) · `name` V(80) · `i18n_key` V(80) · `data_scope` E · `permissions` J · `is_system` N · `export_allowed` N · `updated_by` B · `updated_at` T |

### 4.2 事项与周期

| 表 | 字段 |
| --- | --- |
| `due_item` | ✦`id` B · `workspace_id` B I · `item_no` V(32) U · `title` V(200) · `description` X · `category_id` B→ I · `department_id` B→ I · `owner_user_id` B→ I · `backup_owner_user_id` B→ · `reviewer_user_id` B→ · `status` E(7 态) I · `valid_from` D · `expiry_date` D I · `action_deadline` D I · `notice_period_days` B · `auto_renew` N · `location_id` B→(P1) · `recurrence_template_id` B→ · `predecessor_item_id` B→ · `cancel_reason` V(500) · `archived_at` T · `created_by` B · `created_at` T · `updated_at` T I · **复合 I**(`workspace_id`,`department_id`,`status`,`action_deadline`) |
| `item_category` | ✦`id` B · `workspace_id` B · `name` V(80) · `i18n_key` V(80) · `color` V(7) · `sort` B · `is_system` N · `created_at` T · **U**(`workspace_id`,`name`) |
| `tag` / `due_item_tag` | `tag`: ✦`id`, `workspace_id`, `name` V(50), `created_at`; `due_item_tag`: `item_id` B, `tag_id` B, **U**(`item_id`,`tag_id`) |
| `due_item_watcher` | `item_id` B, `user_id` B, `workspace_id` B, **U**(`item_id`,`user_id`) |
| `recurrence_template` | ✦`id` B · `workspace_id` B · `name` V(120) · `category_id` B · `department_id` B · `rrule` V(255) · `due_offset_days` B · `default_owner_user_id` B · `default_reviewer_user_id` B · `default_reminder_rule_id` B · `must_upload_evidence` N · `completion_instruction` X · `next_generate_at` T · `status` E(`ACTIVE/PAUSED/ARCHIVED`) · `created_at` T · `updated_at` T |
| `due_item_occurrence` | ✦`id` B · `workspace_id` B · `template_id` B · `item_id` B · `period_key` V(32) · `due_date` D · `status` E · `completed_at` T · `skipped_reason` V(500) · `is_overridden` N · `created_at` T · **U**(`template_id`,`period_key`) |

### 4.3 提醒、通知、行为与数据

| 表 | 字段 |
| --- | --- |
| `reminder_rule` | ✦`id` B · `workspace_id` B · `scope` E · `scope_id` B · `name` V(100) · `reminder_nodes` J · `targets` J · `overdue_repeat_days` B · `channel` E · `is_default` N · `created_at` T · `updated_at` T |
| `reminder_plan` | ✦`id` B · `workspace_id` B · `item_id` B · `occurrence_id` B · `rule_id` B · `planned_at` T I · `targets_json` J · `status` E · `idempotency_key` V(128) **U** · `created_at` T · **I**(`status`,`planned_at`) |
| `reminder_log` | ✦`id` B · `workspace_id` B · `plan_id` B · `item_id` B · `planned_at` T · `sent_at` T · `channel` E · `result` E · `error_code` V(64) · `error_msg` X · `attempt_no` B · `rendered_locale` V(10) · `rendered_content` X(P1) |
| `notification` | ✦`id` B · `workspace_id` B · `user_id` B I · `type` E(7 类) · `i18n_key` V(120) · `payload_json` J · `is_mandatory` N · `read_at` T · `created_at` T |
| `item_attachment` | ✦`id` B · `workspace_id` B · `item_id` B · `file_name` V(255) · `mime` V(100) · `size_bytes` B · `storage_key` V(128) U · `sha256` V(64) · `category` E · `uploaded_by` B · `uploaded_at` T |
| `item_activity` | ✦`id` B · `workspace_id` B · `item_id` B I · `actor_user_id` B · `actor_name_snapshot` V(80) · `action` V(60) · `before_json` J · `after_json` J · `remark` V(500) · `created_at` T |
| `handover_record` / `handover_item` | `handover_record`: ✦`id`, `workspace_id`, `from_user_id`, `to_user_id`, `reason` V(500), `notified` N, `confirmed_at` T, `item_count` B, `created_by`, `created_at`; `handover_item`: `handover_id`, `item_id`, `before_owner_id`, `after_owner_id` |
| `extension_request` | ✦`id` B · `workspace_id` B · `item_id` B · `old_deadline` D · `new_deadline` D · `reason` V(500) · `requester_user_id` B · `approver_user_id` B · `status` E · `decided_at` T · `decision_note` X |
| `location` / `external_contact` | `location`: ✦`id`, `workspace_id`, `name`, `country`, `state`, `address`, `status`; `external_contact`: ✦`id`, `workspace_id`, `name`, `email`, `phone`, `organization`, `status` |
| `import_task` / `export_task` | ✦`id`, `workspace_id`, `file_name`, `status` E, `total_rows`, `success_rows`, `failed_rows`, `report_key`, `scope` E, `scope_id`, `locale`, `row_count`, `created_by`, `created_at` |
| `audit_log` | ✦`id` B · `workspace_id` B I · `actor_user_id` B · `actor_name_snapshot` V(80) · `action` V(60) I · `target_type` E · `target_id` B · `before_json` J · `after_json` J · `ip` V(45) · `user_agent` V(255) · `trace_id` V(64) · `created_at` T I |
| `workspace_setting` | ✦`id` B · `workspace_id` B U · `settings_json` J（FS-06 全部键）· `updated_by` B · `updated_at` T |

### 4.4 派生字段与计算规则

| 派生值 | 规则 |
| --- | --- |
| `action_deadline`（自动） | `expiry_date - notice_period_days`；手工覆盖优先且需原因 |
| `risk = Overdue` | 基准日 `action_deadline → due_date → expiry_date` 已过且状态非 `Completed/Cancelled/Archived` |
| `risk = Due soon` | 距基准日 ≤ 阈值（默认 30 天，可配）且未逾期 |
| `risk = Unassigned` | `owner_user_id` 为空或指向已移除成员 |
| `days_left` | 基准日 − Workspace 时区「今天」 |
| 提醒 `planned_at` | 基准日按 Workspace 时区展开 `23:59:59` 再减提醒节点天数 → UTC `DATETIME(3)` |
| `idempotency_key` | `item_id + occurrence_id + rule_id + planned_at` |
| `active_item_count` | owner 名下状态非 `Completed/Cancelled/Archived` 的事项数 |
| `completion_rate` | 按期完成数 ÷ 应完成数（按部门/周期） |

---

## 5. 枚举与状态字典

| 枚举 | 取值 | i18n key 前缀 |
| --- | --- | --- |
| 用户状态 `user.status` | `ACTIVE / INVITED / DISABLED / LOCKED / DELETED` | `enum.userStatus.*` |
| 成员状态 `member.status` | `INVITED / ACTIVE / REMOVED` | `enum.memberStatus.*` |
| 角色 `role` | `WORKSPACE_ADMIN / DEPT_MANAGER / MEMBER / VIEWER` | `enum.role.*` |
| 数据范围 `data_scope` | `WORKSPACE / DEPARTMENT / SELF / GRANTED` | `enum.scope.*` |
| 部门状态 | `ACTIVE / ARCHIVED` | `enum.deptStatus.*` |
| 事项状态 | `DRAFT / NOT_STARTED / IN_PROGRESS / PENDING_REVIEW / COMPLETED / CANCELLED / ARCHIVED` | `enum.status.*` |
| 风险标记 | `DUE_SOON / OVERDUE / UNASSIGNED` | `enum.risk.*` |
| 提醒计划状态 | `PLANNED / SENT / FAILED / RETRIED / SKIPPED / SUPERSEDED` | `enum.planStatus.*` |
| 通知类型 | `DUE_SOON / OVERDUE / NEW_ASSIGNMENT / HANDOVER / PENDING_REVIEW / REJECTED / REMINDER_FAILED` | `notification.type.*` |
| 提醒对象 | `OWNER / BACKUP / WATCHER / REVIEWER / DEPT_MANAGER` | `enum.target.*` |
| 提醒通道 | `IN_APP / EMAIL / WEBHOOK` | `enum.channel.*` |
| 附件类别 | `CONTRACT / CERTIFICATE / INSURANCE / EVIDENCE / OTHER` | `enum.attachmentCategory.*` |
| 导入导出任务 | `UPLOADING / VALIDATING / IMPORTING / COMPLETED / FAILED` | `enum.taskStatus.*` |
| 语言 | `en / zh-CN` | `enum.locale.*` |
| 日期格式 | `MM/DD/YYYY / DD/MM/YYYY / YYYY-MM-DD` | `enum.dateFormat.*` |
| 周起始日 | `MONDAY / SUNDAY / SATURDAY` | `enum.weekStart.*` |

---

## 6. 校验规则与错误码字典

### 6.1 通用校验

| 规则 | 内容 |
| --- | --- |
| 必填 | 所有标「是」字段；服务端二次校验，前端仅作体验 |
| 字符串 | 去首尾空格、禁止控制字符、长度上限 |
| 邮箱 | RFC 格式 + 小写归一化 + 唯一 |
| 日期 | `YYYY-MM-DD`；`valid_from ≤ expiry_date`；`expiry_date` 与 `action_deadline` 至少一个 |
| 数值 | `notice_period_days` 0–3650；`overdue_repeat_days` 0–30；分页上限 100 |
| 引用完整性 | 成员/部门/分类/规则必须属于当前 Workspace |
| 权限 | 每次写操作服务端判定角色 × 数据范围 |
| 幂等 | 提醒计划、实例生成、导入、移交 |
| i18n | 错误码 + 参数返回，前端按 key 渲染（SDD 3.9） |

### 6.2 错误码清单（按模块）

| 前缀 | 示例 | 含义 |
| --- | --- | --- |
| `AUTH_*` | `AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_LOCKED`, `AUTH_EMAIL_EXISTS`, `AUTH_CSRF_FAILED`, `AUTH_TOKEN_EXPIRED` | 认证与账号 |
| `PERM_*` | `PERM_DENIED`, `PERM_NOT_REVIEWER`, `PERM_ATTACHMENT_DENIED` | 权限与越权 |
| `TENANT_*` | `TENANT_WORKSPACE_MISMATCH` | 租户隔离 |
| `USER_*` | `USER_NOT_FOUND`, `USER_HAS_ACTIVE_ITEMS`, `USER_LAST_ADMIN`, `USER_SELF_OPERATION_DENIED` | 用户管理 |
| `MEMBER_*` | `MEMBER_ALREADY_EXISTS`, `MEMBER_HAS_ACTIVE_ITEMS`, `INVITATION_EXPIRED` | 成员管理 |
| `DEPT_*` | `DEPT_NAME_DUPLICATE`, `DEPT_HAS_ACTIVE_ITEMS`, `DEPT_MANAGER_NOT_MEMBER` | 部门管理 |
| `ROLE_*` | `ROLE_SYSTEM_IMMUTABLE`, `ROLE_LAST_ADMIN`, `ROLE_HAS_MEMBERS` | 角色管理 |
| `WORKSPACE_*` | `WORKSPACE_NAME_DUPLICATE`, `WORKSPACE_TIMEZONE_INVALID` | 空间设置 |
| `VALIDATION_*` | `VALIDATION_TITLE_REQUIRED`, `VALIDATION_DATE_ORDER`, `VALIDATION_PASSWORD_WEAK`, `VALIDATION_REJECT_REASON_REQUIRED` | 字段校验 |
| `ITEM_*` | `ITEM_STATE_ILLEGAL_TRANSITION`, `ITEM_DELETE_NOT_DRAFT`, `ITEM_NOT_FOUND` | 事项 |
| `RRULE_*` / `OCCURRENCE_*` | `RRULE_INVALID`, `OCCURRENCE_ALREADY_EXISTS`, `VALIDATION_SKIP_REASON_REQUIRED` | 周期 |
| `REMINDER_*` | `REMINDER_DUPLICATE_KEY`, `REMINDER_RETRY_LIMIT` | 提醒 |
| `HANDOVER_*` | `HANDOVER_TARGET_NOT_MEMBER`, `HANDOVER_NO_ITEMS` | 移交 |
| `STORAGE_*` | `STORAGE_MIME_NOT_ALLOWED`, `STORAGE_SIZE_EXCEEDED` | 附件 |
| `IO_*` | `IO_INVALID_HEADER`, `IO_EMAIL_NOT_MEMBER`, `IO_DATE_FORMAT`, `IO_FILE_TOO_LARGE` | CSV |
| `SYSTEM_*` | `SYSTEM_RATE_LIMITED`, `SYSTEM_LOCK_UNAVAILABLE`, `SYSTEM_INTERNAL_ERROR` | 系统 |

---

## 7. i18n key 覆盖清单（按菜单）

| 菜单 | key 命名空间 | 覆盖内容 |
| --- | --- | --- |
| 全局 | `app.*`, `nav.*`, `common.*` | 产品名、全部菜单、通用按钮（Confirm/Cancel/Save/Delete/Retry） |
| 1 工作台 | `dashboard.*` | 6 统计卡片、待办、部门分布、空态 |
| 2 事项 | `item.list.*`, `item.form.*`, `item.detail.*`, `template.*`, `filter.*` | 列表列、5 分区全部字段、6 模板、详情区块、筛选器 |
| 3 周期 | `recurring.*` | 模板、期次、Skip、暂停/恢复 |
| 4 我的工作 | `my.*` | 4 个 Tab、空态 |
| 5 提醒通知 | `reminder.*`, `notification.*` | 规则、计划状态、失败原因、7 类通知 |
| 6 组织权限 | `admin.user.*`, `admin.dept.*`, `admin.member.*`, `admin.role.*`, `handover.*` | **本次补齐的三类管理页全部字段与按钮** |
| 7 数据 | `io.*`, `csv.column.*`, `attachment.*` | 导入导出、列名、附件类别 |
| 8 管理设置 | `admin.workspace.*`, `admin.security.*`, `audit.*` | 配置项、安全项、审计动作名 |
| 9 账号 | `account.*`, `auth.*`, `enum.locale.*` | 登录、偏好、改密码 |
| 枚举/状态 | `enum.*` | 第 5 章全部枚举 |
| 错误 | `error.*` | 第 6 章全部错误码 |

规则：英文为默认与回退；`zh-CN` 第二语言；三风格 × Web/Mobile 全部使用同一份字典（PDD 7.5 / SDD 3.9.5）。

---

## 8. 审计与留痕清单

| 事件类别 | 动作示例 | 记录内容 |
| --- | --- | --- |
| 账号 | `LOGIN_SUCCESS / LOGIN_FAILED / LOGOUT / PASSWORD_RESET / PASSWORD_CHANGED` | 操作人、时间 UTC、IP 脱敏、结果 |
| 用户 | `USER_CREATED / INVITED / UPDATED / DISABLED / ENABLED / UNLOCKED / DELETED` | 前后值、操作人 |
| 部门 / 角色 | `DEPT_*`, `ROLE_ASSIGNED`, `ROLE_EXPORT_TOGGLED` | 前后值、影响成员数 |
| 事项 | `ITEM_CREATED / UPDATED / DATE_CHANGED / OWNER_CHANGED / STATUS_CHANGED / CANCELLED / ARCHIVED` | 前后值、原因、人名快照 |
| 处理闭环 | `PROGRESS_UPDATED / SUBMITTED / CONFIRMED / REJECTED` | 说明、凭证引用、原因 |
| 提醒 | `REMINDER_PLANNED / SENT / FAILED / SUPERSEDED / SKIPPED` | 幂等键、失败原因、接收者语言 |
| 移交 / 延期 | `HANDOVER_*`, `EXTENSION_*` | 影响事项清单、原因 |
| 数据 | `IMPORT_*`, `EXPORT_*`, `ATTACHMENT_*` | 文件/范围/行数、操作人 |
| 安全 | `PERM_DENIED`, `CONFIG_CHANGED`, `TIMEZONE_CHANGED` | 前后值、traceId |

原则：追加写、普通成员不可改删；业务值存原始值与枚举 code，**不存翻译文本**（SDD 3.9.3）。

---

## 9. PRD → FSD 补齐追溯表

| PRD 章节 | PRD 给到 | FSD 补齐 |
| --- | --- | --- |
| 2.1 / 2.3 使用模式 | 企业多部门 / 独立部门 | FS-05 `mode` 字段、FS-02 隐藏部门层级的产品规则 |
| 3 六大场景 | 场景描述 | 第 3 章每个场景对应功能的字段与操作（PDD 3 章同步） |
| 4 业务模型 | 实体与关系 | 第 4 章全字段数据字典 + 派生规则 |
| 5.1 / 5.11 成员 | 邀请/移除 | **FS-01 用户管理 + FS-04 成员管理（拆分）** |
| 5.2 部门 | 一句概念 | **FS-02 部门管理字段/归档/负责人/默认规则** |
| 5.3 事项 | 表单字段概念 | FS-08/09/10 逐字段、5 分区、6 模板、状态机 |
| 5.4 提醒 | 规则概念 | FS-15/16 字段、幂等键、状态机、失败原因 |
| 5.5 通知 | 类型与退订 | FS-17 字段、`i18nKey+params`、7 类 |
| 5.6 处理 | 闭环概念 | FS-10 按钮前置条件与必填原因 |
| 5.7 周期 | 概念 | FS-13/14 RRULE、period_key、Skip |
| 5.8 移交 | 概念 | FS-21 影响清单、接管确认 |
| 5.9 CSV | 概念 | FS-24/25 逐列字段、错误报告 |
| 5.10 工作台 | 统计卡片 | FS-18 聚合字段与计算口径 |
| 6.1 / 6.2 角色权限 | 四种角色 | **FS-03 角色管理 + 第 2 章权限矩阵** |
| 7 业务规则 | 文字规则 | 第 3 章每功能「业务规则」+ 第 6 章校验 |
| 8 数据模型 | 实体清单 | 第 4 章字段级 |
| 11.4 安全 | 文字要求 | FS-06 安全设置字段、FS-07 审计日志字段 |
| 13 验收 | 验收项 | 第 3 章每功能的错误码与操作前置条件 |

---

## 10. 决策项（需确认，均已给默认值）

| 编号 | 决策点 | 默认方案 |
| --- | --- | --- |
| D-01 | 「用户管理」是全局（跨 Workspace）还是仅本 Workspace 成员？ | **用户 = 全局账号**，用户管理页展示本 Workspace 可见用户 + 其所属空间数；跨空间管理仅 Admin 可见其有权限的空间 |
| D-02 | 角色是否支持自定义（需 `role`/`permission` 表）？ | **P0 仅 4 内置角色 + 只读权限矩阵**；P1 支持自定义角色并建表 |
| D-03 | 部门是否允许层级/父子部门？ | **不做层级**（PRD 4.1），扁平列表 |
| D-04 | Viewer 导出开关是否 P0？ | **P1**（PRD 12.2），P0 只读不可导出 |
| D-05 | 删除账号口径 | 清凭证/邮箱，业务事项转 `Unassigned`，保留人名快照，不物理删业务数据 |
| D-06 | 用户管理是否包含「登录历史/设备」？ | **P1**，P0 只显示 `last_login_at` |
| D-07 | 独立部门模式下是否完全隐藏部门菜单？ | 隐藏部门菜单与字段，数据层仍写 `General`（PRD 2.3） |
| D-08 | 分类是否允许自定义颜色？ | 允许（P0），`color` 字段 |
| D-09 | 安全设置是否允许 Admin 关闭 CSRF？ | **禁止**（P0 强制开启，SDD S-02） |
| D-10 | 本文与 PDD 冲突时以谁为准？ | 功能/字段/菜单以 **FSD** 为准；页面布局/视觉/风格/demo 以 **PDD** 为准；业务规则以 **PRD** 为准；技术实现以 **SDD** 为准 |

---

## 11. 开发准入与交付

| 项 | 说明 |
| --- | --- |
| 本阶段交付 | **仅 `docs/DueTrack-FSD-v1.0.md`**（本文） |
| 文档体系 | PRD（做什么）→ **FSD（有哪些菜单/功能/字段）** → PDD（页面长什么样/三风格 × Web/Mobile）→ SDD（技术上怎么做） |
| 后续交付 | `demo/` 下 HTML demo（按 PDD 第 8 章，功能与字段以本文为准） |
| 准入条件 | ① 确认本文功能清单、菜单树、字段表与第 10 章决策项；② 用户明确输入「开始」；③ 之后才允许创建 `demo/` 下文件 |
| 仍待确认 | SDD 1.4 的 Q1–Q17（Q10 三风格已确认、Q2 已补充每套都要 Web + Mobile） |
| 禁止事项 | 未输入「开始」前不写 HTML / 不建工程 / 不编译 / 不启动 / 不连数据库 / 不改配置 / 不测试 |

---

## 附录 A：字段表模板（供后续功能扩展复用）

| 字段 key | 名称 en / zh-CN | 类型 | 必填 | 默认与来源 | 校验规则 | 展示 / 权限 | i18n key |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `<field>` | `<English> / <中文>` | `VARCHAR(n)` | 是/否/条件 | 用户输入 / 系统生成 / 计算派生 / 继承 | 格式、长度、范围、引用、唯一 | L 列表 / D 详情 / F 表单；角色可读写 | `<namespace>.<field>` |

## 附录 B：示例数据

沿用 `docs/DueTrack-PDD-v1.0.md` 附录 B 的脱敏样例数据集（虚构公司 `Northwind Ops` / `示例团队`、虚构用户与 `@example.com` 邮箱、覆盖 PRD 场景 1–5 的事项与提醒失败记录），并补充本文新增的管理类数据：4 种角色权限矩阵、5 个部门、5 个用户（含 1 个 `DISABLED`、1 个 `LOCKED`、1 个 `INVITED`）、1 条待接受邀请、1 条责任移交记录。全部为虚构数据，禁止替换为真实企业数据、证件扫描件或个人敏感信息。
