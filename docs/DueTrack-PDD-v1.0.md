# DueTrack 详细产品设计文档（PDD）V1.0

| 项目 | 内容 |
| --- | --- |
| 文档名称 | DueTrack 详细产品设计文档（Product Design Document） |
| 文档版本 | V1.0（设计评审稿） |
| 编制日期 | 2026-11-10 |
| 编制依据 | `docs/DueTrack-PRD-v1.0.md`（产品需求文档）、`docs/DueTrack-SDD-v1.0.md`（需求与架构设计说明书，内容 V1.3） |
| 读者 | 产品、设计、前端、后端、开源贡献者 |
| 本轮确认 | 三种海外风格 A `Neutral SaaS` / B `Material Light` / C `Dark Ops` 均通过；**每套风格都必须同时具备 Web（桌面）与 Mobile（移动 Web）两端**；demo 多语言（English 默认 + 简体中文） |
| 阶段状态 | **仅文档，未写 HTML、未开发** |

> **阶段边界**：本阶段只产出本产品设计文档。不写 HTML/业务代码、不建工程、不编译、不启动服务、不连接/操作数据库、不修改任何配置文件、不执行任何测试、不使用版本工具做代码对比。HTML demo 须在本文档确认并明确输入「开始」后才开始编写。

---

## 0. 文档说明

### 0.1 四份文档的分工

| 文档 | 回答的问题 | 本文是否覆盖 |
| --- | --- | --- |
| PRD V1.0 | **做什么**：定位、场景、业务规则、数据模型、范围、验收 | 作为依据，不重复 |
| **FSD V1.0** | **有哪些菜单 / 功能 / 字段**：完整菜单树、31 个功能逐字段规格、按钮与校验、权限矩阵、数据字典（含用户/部门/角色管理） | **功能与字段以 FSD 为准** |
| SDD V1.3 | **技术上怎么做**：JDK 21 / Spring Boot 3.5 / MySQL 8 / Redis / React、架构清单、安全、i18n、部署 | 作为约束，不重复 |
| **PDD V1.0（本文）** | **产品长什么样、用户怎么操作**：页面布局、状态与交互、文案、响应式、三种风格 × Web/Mobile、demo 规格 | 本文主体（页面/视觉/交互） |

冲突规则：业务规则以 PRD 为准；**功能清单、菜单、字段、按钮、校验、权限以 FSD 为准**；技术实现以 SDD 为准；页面/交互/视觉/风格以本文为准。

### 0.2 本文要解决的两个问题

1. 把 PRD 中「功能需求清单」翻译成**可直接照着做 UI 的页面级设计**（每个页面的布局、区块、字段、控件、状态、空态、权限、Web/Mobile 差异、文案 key）；
2. 为后续 HTML demo 给出**唯一依据**：三种风格 × Web/Mobile × en/zh-CN 的组合矩阵、共用样例数据、交互清单与验收清单。

### 0.3 设计原则

| 原则 | 说明 |
| --- | --- |
| B/S 单一形态 | 只有浏览器（桌面与移动 Web），无独立客户端、无原生 App；React SPA 在正式系统中由服务端下发；demo 为纯静态页面 |
| 英文优先 | 默认语言 `en`，`zh-CN` 为第二语言；所有文案走 i18n key，界面截图与 README 用英文 |
| 海外 B2B SaaS 审美 | 克制中性色、信息密度高、单一强调色、状态语义清晰；不做国内后台常见的多彩渐变卡片墙 |
| 状态优先 | 列表与详情首先回答「谁负责、什么时候必须行动、现在什么状态」；`Overdue / Due soon` 是风险标记不是状态 |
| 双日期不可混淆 | `Expiry date` 与 `Action deadline` 并列展示并有语义说明（PRD D4） |
| 留痕可验证 | 每次处理、确认、退回、移交、日期变更都要在详情时间轴可见 |
| 端到端一致 | 三种风格共用同一信息架构、同一份字段字典、同一份语言包与样例数据，**只有视觉 token 与组件皮肤不同** |
| 无障碍 | WCAG 2.2 AA：状态不只靠颜色、键盘可达、对比度 ≥ 4.5:1、触控目标 ≥ 44 px |

### 0.4 范围

- **P0 页面**（本文详设，demo 实现）：登录、工作台、事项列表、事项创建/编辑、事项详情、周期模板与实例、通知中心、我的视图、成员/部门/空间设置、责任移交、CSV 导入导出、提醒规则配置、账号与安全设置、事项日历。
- **P1 页面**（本文标注，demo 仅占位）：地点视图、部门统计报表、批量移交确认、外部联系人、SSO 登录、SMTP/Webhook 设置。
- **不做**：通用任务看板、审批流引擎、CLM 合同正文、HR 档案、资产台账、法规库、原生 App（PRD 1.3 / 12.3）。

---

## 1. 产品定位与用户（PRD 摘要）

### 1.1 一句话定义

> DueTrack 管理**有明确时间要求、必须有人负责、需要提前提醒、最终要留下处理结果**的到期事项与周期责任，不是通用任务管理工具。

### 1.2 角色与关注点

| 角色 | 关注点 | 产品上的默认落地页 |
| --- | --- | --- |
| Workspace Admin | 有没有漏、有没有人管、全局数据可带走 | 工作台（全局统计 + 部门分布） |
| Department Manager | 本部门按期完成率、催办、确认、移交 | 工作台（部门维度） |
| Member | 我该做什么 | 「待我处理」列表 |
| Viewer（P1） | 只读查看与历史 | 只读事项列表 / 详情 |

### 1.3 两种使用模式（同一套界面）

- 企业多部门：Workspace 下多个 Department，部门之间默认互不可见；
- 独立部门：Workspace 下只有一个默认 `General` 部门，**界面上不出现「部门」层级**（PRD 2.3 要求对用户透明）。

---

## 2. 信息架构与导航

### 2.1 站点地图

```mermaid
flowchart TB
  ROOT["DueTrack（Workspace 上下文）"]
  ROOT --> DASH["工作台 Dashboard"]
  ROOT --> ITEMS["事项 Items"]
  ITEMS --> LIST["事项列表"]
  ITEMS --> NEW["新建 / 编辑事项"]
  ITEMS --> DETAIL["事项详情（时间轴 / 处理 / 附件 / 提醒计划）"]
  ROOT --> RECUR["周期事项 Recurring"]
  RECUR --> TPL["模板列表"]
  RECUR --> OCC["实例列表 / 单期详情"]
  ROOT --> MINE["我的视图 My work"]
  ROOT --> NOTIF["通知中心 Notifications"]
  ROOT --> DATA["数据 Import / Export"]
  ROOT --> ADMIN["管理 Administration"]
  ADMIN --> MEM["成员与部门"]
  ADMIN --> WS["空间设置（时区/语言/日期格式）"]
  ADMIN --> RULES["提醒规则"]
  ADMIN --> HAND["责任移交"]
  ROOT --> ACCT["账号与安全"]
```

### 2.2 桌面 Web 导航

| 区域 | 内容 | 行为 |
| --- | --- | --- |
| 左侧一级导航 | 工作台 / 事项 / 周期事项 / 我的视图 / 通知中心（未读徽标）/ 数据 / 管理 / 账号 | 当前项高亮；`管理` 仅 Admin/Manager 可见 |
| 顶部栏 | Workspace 名称与切换器、全局搜索、语言切换 `EN / 中文`、通知铃铛、用户菜单 | 切换 Workspace 后所有列表与统计重载 |
| 内容区 | 面包屑 + 页面标题 + 主操作按钮 + 内容 | 最大宽度约束，宽屏不拉伸表格 |
| 全局 | 会话过期提示、错误 Toast、`traceId` 复制入口 | 不阻塞主流程 |

### 2.3 移动 Web 导航

| 区域 | 内容 |
| --- | --- |
| 底部 Tab（4 个） | 工作台 / 事项 / 通知（未读徽标）/ 我的 |
| 顶部条 | 当前页标题 + Workspace 切换 + 语言 + 用户头像 |
| 「更多」抽屉 | 周期事项、数据导入导出、成员与部门、空间设置、提醒规则、责任移交、账号与安全 |
| 详情 | 全屏单列，分节折叠（基本信息 / 时间 / 责任 / 提醒 / 附件 / 时间轴），底部固定主操作按钮 |

### 2.4 路由约定（供 demo 锚点与正式前端参考）

> **以实现为准（2026-11 回写）**：下表是 `frontend/src/App.tsx` 里真实注册的路由。

| 路由 | 页面 |
| --- | --- |
| `/login` | 登录（无公开密码重置页） |
| `/` | 工作台 |
| `/items`, `/items/new`, `/items/:id` | 事项列表、新建、详情（抽屉内编辑，无独立 `/edit` 路由） |
| `/archive`, `/categories`, `/calendar` | 归档与回收站、分类标签、日历月视图 |
| `/recurring` | 周期模板与实例（同一页内切换） |
| `/my-work`, `/notifications` | 我的工作、通知中心 |
| `/reminder-rules`, `/reminder-plans`, `/reminder-logs` | 提醒规则、提醒计划、发送日志 |
| `/departments`, `/users`, `/members`, `/roles`, `/handovers` | 组织与权限（顶层层级，无 `/admin` 前缀） |
| `/import`, `/export`, `/locations`, `/contacts`, `/reports` | 数据与集成 |
| `/settings`, `/security`, `/audit-logs`, `/extensions` | 管理设置 |
| `/files`, `/mail-settings`, `/mail-templates` | 基础设置（附件管理、邮件服务器、邮件模板） |
| `/account` | 账号与安全（语言、时区、日期格式、周起始日） |

Demo 为静态页面，用 `?view=` / hash 或页内切换模拟上述路由，不依赖服务端。

---

## 3. 核心用户流程（PRD 第 3 章 → 产品步骤）

### 3.1 场景 1：自动续约合同（核心场景）

`新建事项（选 Contract Renewal 模板）→ 填 expiry=2027-04-01 + notice period=90d → 系统算出 action deadline=2027-01-01（可手工覆盖）→ 上传原合同 PDF → 设置提醒 60/30/7 天 + 逾期每 3 天 → 到点收到通知 → 打开详情 → 开始处理 → 选择「续约 / 取消 / 重新谈判」→ 填处理说明 + 上传凭证 → 提交完成 → 确认人确认 → Completed → 归档留痕`

产品要点：双日期区必须并列且标注「Action deadline 是必须行动的最后日期」；提醒计划区围绕 action deadline 展示，不是围绕 expiry。

### 3.2 场景 2：员工资质证书换证

`一张证书 = 一个独立事项 → 提前 30 天通知员工与 HR → 员工提交新证书 → HR 确认有效期与附件 → 旧记录归档 → 生成下一有效期事项`

产品要点：详情页显示 `Predecessor / Successor` 延续关系；同一员工可挂多条事项，列表按人筛选。

### 3.3 场景 3：部门周期性工作

`建模板（每月 25 日前 / 必须上传检查记录 / 提醒 3 天前 + 当天 + 逾期每 2 天）→ 系统滚动生成 1–2 期实例 → 当期完成 → 自动生成下一期 → 历史不可覆盖 → Skip 必填原因`

产品要点：模板详情用「期次列表」展示（2026-11 Completed / 2026-12 In progress / 2027-01 Not started），可下钻单期。

### 3.4 场景 4：负责人离职 / 调岗

`成员管理 → 选择该成员 → 查看其名下未完成事项 → 批量移交 → 填原因 → 通知新负责人 → 新负责人确认接管 → 留痕`

产品要点：移交前必须显示「将影响 N 项事项」清单；拒绝接管 → 事项进入 `Unassigned` 并在工作台高亮；历史处理记录完整保留。

### 3.5 场景 5：许可证、保险与场地证照

`事项关联 Location → 列表按地点筛选 → 回答「哪个地点有哪些证照、哪些快到期、哪些没上传文件」`

产品要点：P0 地点为可选文本/预留字段，P1 才做地点管理页与地点视图。

### 3.6 场景 6：海外补充场景

| 场景 | P0 产品处理 |
| --- | --- |
| 日历日型取消通知规则（到期前一个月 15 日前） | 允许**手工指定** action deadline，界面说明「自动推算暂只支持提前 N 天」 |
| 外部承包商证件 | P1：外部联系人作为负责人，只收邮件不登录 |
| 多地/多国申报 | P2，不做内置法规库 |
| 审计只读 + 导出 | P1：Viewer 角色 + 管理员控制导出开关 |

### 3.7 通用闭环

`登录 → 工作台（看待我处理/逾期）→ 列表筛选 → 详情 → 开始处理 → 更新进展 → 提交完成（说明 + 附件）→ 确认/退回 → 通知 → 全量 CSV 导出`

---

## 4. 页面详细设计

> 每页统一给出：目的 / 布局（Web 与 Mobile）/ 区块与字段 / 控件 / 状态与交互 / 空态与错误 / 权限 / i18n key 前缀。字段字典与样例数据见附录。

### 4.1 登录与密码重置

| 项 | 设计 |
| --- | --- |
| 目的 | 本地账号登录；邮件不可用时管理员重置入口 |
| Web 布局 | 居中卡片（宽 400 px），左半品牌区（产品定位英文一句话 + 三个价值点：不漏 / 有主 / 留痕），右半表单 |
| Mobile | 单列，品牌区压缩为 Logo + 一句话，表单占满宽度，键盘弹起时不遮挡提交按钮 |
| 字段 | Email、Password、Remember me（可选）、语言切换 |
| 控件 | 主按钮 `Sign in`、次要链接 `Forgot password?`、密码显示/隐藏、语言切换 |
| 状态 | 校验中 / 失败（统一文案防用户枚举）/ 锁定（提示稍后重试）/ 会话过期回到登录 |
| 空态/错误 | 字段级内联错误、顶部错误条；不暴露堆栈与账号是否存在 |
| 权限 | 公开页；登录成功后按角色落地默认页 |
| i18n | `auth.*` |

### 4.2 工作台 Dashboard（默认落地页）

| 项 | 设计 |
| --- | --- |
| 目的 | 30 秒内回答「有多少要到期、有没有逾期、我该做什么」 |
| Web 布局 | 顶部 6 个统计卡片 → 中部两栏（左：待办列表 / 已逾期置顶；右：部门分布 + 本月完成率）→ 底部最近通知 |
| Mobile | 统计卡片横向可滑动 2 列网格 → 待办卡片列表 → 部门分布折叠 |
| 统计卡片 | 全部事项 / 即将到期 / 已逾期 / 待我处理 / 待我确认 / 本月已完成（PRD 5.10）；卡片可点击进入对应筛选列表 |
| 待办列表列 | 状态徽标、事项名称、Action deadline（+剩余天数）、负责人、部门、风险标记 |
| 交互 | 点击行 → 详情；「查看全部」→ 列表带筛选参数；刷新统计；归档是否计入的开关 |
| 状态 | `Overdue` 置顶 + 红色语义；`Due soon` 琥珀；`Unassigned` 高亮告警（后台色 + 图标 + 文本） |
| 空态 | 「暂无待办事项」+ 引导按钮 `Create first item`；无权限时显示只读说明 |
| 权限 | Admin 可见全局 + 部门分布；Manager 仅本部门；Member 仅本人相关 |
| i18n | `dashboard.*`, `enum.status.*`, `enum.risk.*` |

### 4.3 事项列表

| 项 | 设计 |
| --- | --- |
| 目的 | 多维筛选定位事项 |
| Web 布局 | 顶部筛选栏（部门、分类、负责人、状态、日期区间、地点、标签）+ 关键词搜索 + 视图切换（表格 / 日历，均为 P0）+ 排序 + 批量操作条 + 表格 + 分页 |
| Mobile | 筛选收进顶部「Filters」抽屉（选中条件以 chips 展示）；表格降为卡片列表，每卡显示名称、状态徽标、Action deadline、负责人、部门；排序用底部弹层 |
| 表格列（优先级） | ① 状态 ② 名称/编号 ③ **Action deadline** ④ **Expiry date** ⑤ 负责人 ⑥ 备份负责人 ⑦ 部门 ⑧ 分类 ⑨ 确认人 ⑩ 更新时间（窄屏按序隐藏） |
| 排序 | 按行动截止日（默认）、到期日、创建时间 |
| 批量操作 | 批量移交（P1）、批量归档、导出所选 |
| 状态徽标 | Draft / Not started / In progress / Pending review / Completed / Cancelled / Archived + 派生风险标记 |
| 空态 | 无数据 / 筛选无结果（提供 `Clear filters`）；错误态提供重试 |
| 权限 | 部门隔离；Viewer 无写操作按钮 |
| i18n | `item.list.*`, `filter.*`, `enum.status.*` |

### 4.4 事项创建 / 编辑（分区表单）

| 分区 | 字段 | 控件与规则 |
| --- | --- | --- |
| 1 基本信息 | 名称*、分类*、描述、所属部门*、地点（P0 文本）、标签 | 文本框、下拉、多选；名称必填 |
| 2 时间信息 | 生效日 `valid_from`、到期日 `expiry_date`*、提前通知期限 `notice_period_days`、行动截止日 `action_deadline`（自动推算 / 手工覆盖切换）、自动续约、周期规则 | **至少填一个日期**；自动推算时实时显示 `expiry - notice period = action deadline`；手工覆盖需二次确认；周期规则展开到 RRULE 简化配置 |
| 3 责任信息 | 主要负责人*、备份负责人、确认人、关注人（多选） | 成员选择器（按部门过滤）；owner 必填 |
| 4 提醒规则 | 提醒节点（90/60/30/14/7/3/1 天、当天、逾期后频率）、提醒对象（owner/backup/watcher/reviewer/dept manager）、通道（站内 P0） | 多选 chips + 逾期重复天数；实时预览「将生成 N 条提醒」 |
| 5 附件 | 合同 / 证书 / 保险单 / 其他凭证 | 上传组件（demo 仅占位）、文件列表、删除（草稿） |

| 项 | 设计 |
| --- | --- |
| 内置模板 | 新建时先选模板：`Contract Renewal`、`License / Permit Expiry`、`Employee Certification`、`Equipment Inspection`、`Recurring Duty`、`Custom`；选中后预填分类、日期提示、默认提醒与完成要求 |
| Web 布局 | 左侧步骤/分区锚点 + 右侧分区表单；底部固定操作条（Save draft / Cancel / Create） |
| Mobile | 单列分区折叠（Accordion），底部固定主按钮；日期用原生日期控件 |
| 状态 | Draft 可删除；已生效事项只能取消/归档，不能物理删 |
| 错误 | 字段级校验 + 顶部汇总；日期缩短到过去需确认提示（PRD 7.1） |
| 权限 | Member 只能在授权部门内创建；Viewer 不可见 |
| i18n | `item.form.*`, `template.*`, `validation.*` |

### 4.5 事项详情（核心页面）

| 区块 | Web | Mobile |
| --- | --- | --- |
| 头部 | 名称 + 编号 + 状态徽标 + 风险标记 + 主操作按钮组 | 折叠头部，状态与截止日优先，底部固定主操作 |
| 双日期区 | **`Expiry date` 与 `Action deadline` 并列卡片**，含 `Notice period`、自动推算说明、剩余天数 | 上下堆叠，仍并列语义标注 |
| 责任区 | Owner / Backup / Reviewer / Watchers，头像 + 姓名 + 角色 | 两列网格 |
| 提醒计划区 | 计划列表（planned at / targets / status / channel / 失败原因） | 折叠，默认显示下一条提醒 |
| 附件区 | 文件名、类型、大小、上传人、上传时间、下载（占位） | 列表卡片 |
| 处理闭环 | 当前进展、提交完成表单（说明 + 凭证）、确认/退回按钮 | 底部抽屉 |
| 时间轴 | `ItemActivity` 倒序：操作人、动作、前后值摘要、备注、UTC→本地时间 | 折叠「Show history」 |
| 延续关系 | Predecessor / Successor 链接（换证场景） | 同上 |

| 交互 | 规则 |
| --- | --- |
| 状态流转 | `Draft → Not started → In progress → Pending review → Completed → Archived`；`Not started → Cancelled`；`Pending review → In progress`（退回必填原因）；非法流转按钮禁用并提示 |
| 处理动作 | 开始处理 / 更新进展（文字 + 附件）/ 提交完成（说明 + 凭证，可配置必需）/ 确认完成 / 退回 / 申请延期（P1） |
| 取消与归档 | 取消必填原因；归档只影响展示 |
| 日期/负责人变更 | 弹窗填写原因 → 保存 → 提示「旧提醒已作废、新提醒已重算」 |
| 附件 | 禁止静态直链；demo 显示占位，不做真实下载 |
| 空态 | 无进展 / 无附件 / 无提醒计划分别给引导 |
| 权限 | 已完成事项历史普通成员不可改删；确认人才能确认/退回 |
| i18n | `item.detail.*`, `activity.*`, `reminder.*`, `enum.*` |

### 4.6 周期模板与实例

| 页面 | Web | Mobile |
| --- | --- | --- |
| 模板列表 | 表格：名称、部门、周期、执行日、负责人、下一次生成日期、状态、实例数 | 卡片列表 |
| 模板详情 | 上部模板信息 + 下部期次列表（按期展示状态，可下钻）+ 操作（编辑 / 暂停 / 恢复 / 立即生成下一期） | 分节折叠 + 期次时间轴 |
| 单期实例 | 复用事项详情，额外显示「所属模板 / 期次 period_key / Skip 原因」 | 同上 |

规则：完成当期 → 生成下一期；历史实例不可覆盖；Skip 必填原因；模板修改只影响未生成实例；只滚动生成 1–2 期；i18n `recurring.*`。

### 4.7 通知中心

| 项 | 设计 |
| --- | --- |
| Web | 左侧类型筛选 + 右侧通知列表（未读加粗 + 未读计数），点击跳到对应事项/移交/待确认 |
| Mobile | 全屏列表 + 顶部「Mark all as read」；未读圆点 |
| 通知类型 | 即将到期、已逾期、新分配事项、责任移交、待确认、被退回、提醒发送失败 |
| 特殊 | **提醒发送失败**必须显示失败原因（错误码 + 本地化说明），可跳到该事项的提醒计划 |
| 内容形态 | `i18nKey + params`，展示时按当前语言渲染（SDD 3.9） |
| 退订 | 强制业务通知不可退订；可选通知（P2 周报）才提供退订 |
| i18n | `notification.*`, `reminder.error.*` |

### 4.8 我的视图 / 部门视图

| 视图 | 内容 |
| --- | --- |
| 我的视图 | Tab：我负责的 / 我关注的 / 我确认的；默认「我负责的」按截止日排序 |
| 部门视图（Manager/Admin） | 本部门待处理、即将到期、逾期、本月完成率（P0 基础统计，P1 报表） |
| Mobile | Tab 切换 + 卡片列表 |
| i18n | `my.*`, `dept.*` |

### 4.9 成员 / 部门 / 空间设置

| 页面 | 关键设计 |
| --- | --- |
| 成员管理 | 表格：姓名、邮箱、角色、所属部门、名下事项数、状态；操作：邀请、改角色、移除、**查看其名下事项 → 发起移交**；移除前展示影响项数 |
| 部门管理 | 新建 / 重命名 / 归档 / 设置部门负责人 / 默认确认人 / 默认提醒规则；独立部门模式下隐藏部门层级 |
| 空间设置 | 名称、时区（必填，IANA）、默认提醒规则、日期格式、每周起始日、语言；**时区变更需确认后重算未发送提醒** |
| Mobile | 设置项分组列表，编辑进入二级页 |
| i18n | `admin.member.*`, `admin.dept.*`, `admin.workspace.*` |

### 4.10 责任移交

| 项 | 设计 |
| --- | --- |
| 入口 | 成员管理（按人批量）/ 事项详情（单条）/ 列表批量（P1） |
| 步骤 | 选择新负责人（同 Workspace 成员）→ 展示影响事项清单（N 项，可展开）→ 填写移交原因 → 提交 → 通知新负责人 → （P1）接管确认 |
| 结果 | 写移交记录、通知、重算提醒对象；拒绝接管 → `Unassigned` + 工作台告警；历史处理记录保留 |
| Mobile | 步骤条 + 单列清单 |
| i18n | `handover.*` |

### 4.11 CSV 导入 / 导出

| 页面 | 设计 |
| --- | --- |
| 导入 | 下载模板（表头按当前语言渲染的说明）、上传文件（占位）、校验进度、**错误行报告**（行号 + 错误码 + 本地化原因，可下载）、成功/失败计数 |
| 导入字段 | 名称、分类、部门、负责人邮箱、生效日、到期日、行动截止日、提醒规则、地点、备注 |
| 导出 | 范围选择：单事项台账 / 部门 / **整个 Workspace 全量（一键备份）**；包含事项主数据、状态、负责人、日期、最近处理结论；不含附件二进制 |
| 表头 | 默认稳定英文机器列名（保证可还原），本地化表头为 P1 可选（SDD 3.9.3） |
| Mobile | 单列步骤 + 下载按钮 |
| i18n | `io.*`, `csv.column.*`, `error.import.*` |

### 4.12 提醒规则配置

| 项 | 设计 |
| --- | --- |
| 作用域 | 事项级 / 模板级 / Workspace 默认 / 部门默认 |
| 字段 | 提醒节点（多选）、提醒对象（多选）、逾期重复频率、通道（站内 P0，SMTP/Webhook P1 默认关闭） |
| 交互 | 实时预览未来 3 条提醒时间（按 Workspace 时区换算）、保存后提示重算计划数量 |
| i18n | `reminder.rule.*` |

### 4.13 账号与安全设置

| 项 | 设计 |
| --- | --- |
| 字段 | 显示名、邮箱、语言（en / zh-CN）、密码修改、会话与登录设备（P1） |
| 偏好 | 语言、日期格式、每周起始日与 Workspace 默认的关系说明（个人优先） |
| 安全 | 会话超时提示、密码强度规则、管理员重置入口说明 |
| i18n | `account.*`, `enum.locale.*` |

### 4.14 P1 页面占位

地点视图、部门统计报表、批量移交确认、外部联系人、SMTP/Webhook 设置、OIDC/SSO 登录、Viewer 导出开关——demo 中只在导航或设置页显示 `Coming soon` 标记，不实现。

---

## 5. 组件与设计系统契约（三风格共用）

### 5.1 组件清单

| 组件 | 规格 |
| --- | --- |
| 统计卡片 | 数值 + 标签 + 趋势/副文本 + 语义图标；可点击 |
| 状态徽标 | 颜色 + 图标 + 英文文本（`Overdue`、`Due soon`、`In progress`…），i18n key 驱动 |
| 风险标记 | `Overdue` 红 / `Due soon` 琥珀 / `Unassigned` 紫，均配图标与文本 |
| 双日期卡片 | `Expiry date` / `Action deadline` 并列，含语义说明与剩余天数 |
| 数据表格 | 列优先级、排序、行选择、分页、列配置；窄屏降级为卡片 |
| 事项卡片（Mobile） | 名称、状态、Action deadline、负责人、部门、风险 |
| 筛选器 | 下拉/多选/日期区间；Mobile 收进抽屉 + 已选 chips |
| 表单控件 | 输入框、日期、下拉、多选、开关、上传、成员选择器；字段级校验 |
| 时间轴 | 操作人、动作、前后值摘要、备注、时间 |
| 通知项 | 图标 + 标题（i18n 渲染）+ 时间 + 未读圆点 + 失败原因 |
| 反馈 | Toast、内联错误、错误条、空态、骨架屏、危险操作二次确认对话框 |
| 导航 | 桌面侧栏 / 顶部栏；移动底部 Tab + 抽屉 |
| 上传 | 文件名、大小、类型、进度、删除；demo 占位 |

### 5.2 状态语义（颜色不是唯一编码）

| 状态 / 标记 | 语义 | 图标 + 文本 |
| --- | --- | --- |
| Draft | 草稿 | 灰 `Draft` |
| Not started | 待处理 | 蓝灰 `Not started` |
| In progress | 处理中 | 蓝 `In progress` |
| Pending review | 待确认 | 紫 `Pending review` |
| Completed | 已完成 | 绿 `Completed` |
| Cancelled / Archived | 取消 / 归档 | 灰 `Cancelled` / `Archived` |
| Due soon | 距截止日 ≤ 阈值（默认 30 天） | 琥珀时钟 `Due soon` |
| Overdue | 已过基准日且未完成 | 红警示 `Overdue` |
| Unassigned | 负责人退出未指派 | 紫问号 `Unassigned`（工作台高亮） |

### 5.3 日期与时间展示

- 业务日期按 Workspace 时区与 `date_format` 展示，前端不在无时区上下文里用 `new Date()` 解析；
- 时间点 UTC 传输、`Intl` 按 locale + Workspace 时区渲染；
- 逾期基准优先级 `action_deadline → due_date → expiry_date`（PRD 7.4）；
- 相对天数文案用复数规则（`1 day left` / `3 days left`）。

### 5.4 多语言与文案

| 规则 | 内容 |
| --- | --- |
| 语言 | `en` 默认与回退、`zh-CN` 第二语言；三风格 × Web/Mobile 全部支持 |
| key 命名 | `<namespace>.<domain>.<semanticKey>`，如 `item.form.actionDeadline`、`enum.status.pendingReview`、`notification.item.overdue` |
| 文案来源 | 按钮、菜单、状态、枚举、空态、校验错误、通知、CSV 原因全部走 key；禁止硬编码中文或英文句子 |
| 错误 | 后端 `code + params`（可附本地化 `message`），前端按 `code` 渲染；demo 用同一份前端字典模拟 |
| 长文案 | 弹性容器、不写死宽度；德语/法语预留；不做 RTL（PRD 11.2），用逻辑属性预留 |
| 缺失 key | 回退英文并记 warn，不允许出现空白或原始 key |

### 5.5 无障碍与反馈

- WCAG 2.2 AA：对比度 ≥ 4.5:1、焦点可见、键盘可达、表格表头语义、表单 label、ARIA；
- 危险操作（取消、删除草稿、批量移交）二次确认；
- 错误内联定位到字段，Toast 用于全局结果；加载用骨架屏；动效尊重 `prefers-reduced-motion`。

---

## 6. 响应式规范（Web / Mobile 都要）

### 6.1 断点与布局矩阵

| 断点 | 布局 | 导航 | 数据展示 |
| --- | --- | --- | --- |
| ≥ 1280 px 桌面 | 左侧导航 + 顶部栏 + 宽内容区 | 侧栏常驻 | 全列高密度表格 |
| 1024–1279 px 桌面 | 同上，内容区收窄 | 侧栏常驻 | 隐藏次要列（确认人、更新时间） |
| 640–1023 px 平板 | 侧栏收为图标栏 | 图标栏 | 表格保留关键列，其余进详情 |
| < 640 px 移动 Web | 单列 + 底部 Tab | 底部 Tab + 抽屉 | 表格 → 卡片列表 |

### 6.2 表格 → 卡片规则

卡片必显：状态徽标、事项名称、Action deadline（+剩余天数）、负责人、部门、风险标记；次要字段进详情页或「展开更多」。筛选、排序、分页状态在 URL/hash 中保持，便于分享与返回。

### 6.3 移动交互

- 触控目标 ≥ 44 px；底部固定主操作按钮；表单单列；日期用原生控件；上传支持拍照/选文件；
- 筛选、排序用抽屉/底部弹层；详情分节折叠；无横向滚动；键盘弹起不遮挡提交。

### 6.4 每页 Web / Mobile 差异速查

| 页面 | Web | Mobile |
| --- | --- | --- |
| 登录 | 左右分栏品牌 + 表单 | 单列、品牌压缩 |
| 工作台 | 6 卡片 + 双栏 + 表格待办 | 2 列卡片网格 + 卡片待办 |
| 事项列表 | 多列筛选栏 + 表格 | 筛选抽屉 + chips + 卡片 |
| 创建/编辑 | 分区锚点 + 固定操作条 | 折叠分区 + 底部主按钮 |
| 详情 | 多区块并列 + 右侧时间轴 | 分节折叠 + 底部操作 |
| 周期 | 模板表格 + 期次列表 | 卡片 + 期次时间轴 |
| 通知 | 左筛选 + 右列表 | 全屏列表 + 全部已读 |
| 管理/设置 | 表格 / 分组表单 | 分组列表 + 二级编辑页 |
| 导入导出 | 步骤条 + 结果表格 | 单列步骤 + 下载按钮 |

---

## 7. 三种风格规格（每套都含 Web + Mobile）

> 三种风格共用第 2–6 章的信息架构、页面、字段、状态语义、语言包与样例数据；**只改视觉 token 与组件皮肤**。每套都必须实现 ≥ 1024 px 的 Web 布局与 < 640 px 的 Mobile 布局（真实响应式，非截图）。

### 7.1 风格 A — Neutral SaaS（Linear / GitHub 风，SDD 8.6 默认款）

| 维度 | 规格 |
| --- | --- |
| 气质 | 克制、专业、信息密度高、低饱和中性色 |
| 色板 | 背景 `#FFFFFF` / 表面 `#F8F9FB` / 边框 `#E5E7EB` / 文本 `#111827`；单一强调色 `Indigo/Blue`；状态色低饱和 |
| 排版 | Inter / system UI，正文 14 px，表格 13–14 px，行高 1.5 |
| 形状 | 圆角 6–8 px，1 px 边框，阴影极弱（仅浮层） |
| 密度 | 表格行高 40–44 px，卡片内边距 12–16 px |
| 组件特征 | 细边框表格、紧凑 chips、线性 Lucide 图标、面包屑 |
| Web | 左侧细导航栏 + 顶部栏 + 高密度表格；统计卡片为扁平边框卡 |
| Mobile | 底部 Tab 为细边框、卡片列表紧凑、状态徽标小尺寸但文本完整 |
| i18n | 英文优先；长文案不截断，允许换行 |

### 7.2 风格 B — Material Light（Material Design / MUI 风）

| 维度 | 规格 |
| --- | --- |
| 气质 | 明确层级、卡片化、圆角与状态色更易读 |
| 色板 | 浅灰背景 `#F6F8FC`，白色卡片，主色 `Blue 600`，状态色饱和略高；支持 primary/secondary 语义 |
| 排版 | Roboto / system UI，标题层级明显（20/16/14），字重区分更强 |
| 形状 | 圆角 8–12 px，卡片带轻微 elevation（1–2 级） |
| 密度 | 行高 48–52 px，卡片内边距 16–20 px，留白多于 A |
| 组件特征 | 浮起卡片、FAB/主按钮更醒目、Snackbar、带标签的输入框（floating label 观感） |
| Web | 卡片化统计区 + 表格置于卡片内；筛选为可折叠卡片 |
| Mobile | 卡片间距更大、底部导航带选中指示、主操作可用悬浮按钮；触控目标 ≥ 48 px |
| i18n | 状态文本完整显示，不因按钮宽度截断；长文案用两行布局 |

### 7.3 风格 C — Dark Ops（Stripe / Vercel Dashboard 风）

| 维度 | 规格 |
| --- | --- |
| 气质 | 深色专业仪表盘、数据密度高、状态灯语义清晰 |
| 色板 | 背景 `#0B0F17` / 表面 `#131A26` / 边框 `#253044` / 文本 `#E6EDF7`；强调色 `Cyan/Emerald`；风险色高对比但不过曝 |
| 排版 | 等宽数字用于统计与日期（`tabular-nums`），正文 13–14 px，字重层级清晰 |
| 形状 | 圆角 6 px，细边框 + 极弱内发光，分隔线清晰 |
| 密度 | 最高：表格行高 36–40 px，侧栏紧凑，统计卡片带微型趋势线 |
| 组件特征 | 状态灯（圆点 + 文本）、Monospace 编号、紧凑筛选 chips、右上角运行态指示 |
| Web | 深色侧栏 + 数据密集看板；逾期行左侧细红条 + 状态灯 |
| Mobile | 深底卡片、发光状态点、底部 Tab 高对比选中态；保证深色下对比度 ≥ 4.5:1 |
| i18n | 英文默认；数字与日期使用等宽字体避免语言切换时抖动 |

### 7.4 三风格对照

| 维度 | A Neutral SaaS | B Material Light | C Dark Ops |
| --- | --- | --- | --- |
| 明暗 | 浅 | 浅 | 深 |
| 密度 | 高 | 中 | 最高 |
| 圆角 | 6–8 px | 8–12 px | 6 px |
| 层级手段 | 边框 + 间距 | 阴影 + 卡片 | 边框 + 色阶 |
| 状态表达 | 低饱和徽标 | 语义色卡片/chip | 状态灯 + 文本 |
| 主按钮 | 低调实心 | 醒目实心 / FAB | 高对比描边或实心 |
| Web / Mobile | **都要** | **都要** | **都要** |
| en / zh-CN | **都要** | **都要** | **都要** |

### 7.5 风格与语言切换的产品行为

- 风格切换只换视觉（CSS 变量 / 组件皮肤），**不换页面结构、不换数据、不换当前筛选状态**；
- 语言切换即时刷新全部文案、日期/数字格式与通知内容，不重置页面状态；
- 视口切换（Desktop / Mobile 预览）只改变布局，不重载数据；
- 三者可任意组合：3 风格 × 2 端 × 2 语言 = **12 种组合**，共用一份数据与字典。

---

## 8. HTML Demo 规格（写 HTML 时的依据）

### 8.1 文件结构（规划，待「开始」后创建）

```
demo/
├── index.html                 # 风格选择页：A / B / C + 语言 + Web/Mobile 预览入口
├── style-a-neutral.html       # 风格 A（自带 Web/Mobile 响应式 + 语言/视口切换）
├── style-b-material.html      # 风格 B
├── style-c-darkops.html       # 风格 C
├── assets/
│   ├── demo.css               # 共用结构与三套主题 token（CSS 变量）
│   ├── demo.js                # 风格 / 语言 / 视口 / 页面切换、筛选、Toast、弹窗
│   ├── i18n.js                # en / zh-CN 字典（i18n key → 文案）
│   └── data.js                # 脱敏样例数据（单一事实源）
└── README.md                  # 英文：如何打开、三种风格、语言与视口切换说明
```

- 纯静态 `HTML + CSS + 原生 JS`，**零依赖、零 CDN**（含国内 CDN）、零构建；双击 `index.html` 即可用浏览器打开；
- 符合 B/S：只有浏览器；不接后端、不连数据库、不调用任何外部服务、不上传真实数据。

### 8.2 组合矩阵（必须全部可展示）

| 风格 | Web（≥1024 px 布局） | Mobile（<640 px 布局） | en | zh-CN |
| --- | --- | --- | --- | --- |
| A Neutral SaaS | ✅ | ✅ | ✅ | ✅ |
| B Material Light | ✅ | ✅ | ✅ | ✅ |
| C Dark Ops | ✅ | ✅ | ✅ | ✅ |

实现约定：真实响应式（缩窄浏览器自动切 Mobile 布局）+ 页内「Desktop / Mobile」预览切换（用固定宽度容器模拟 390 px 视口，便于在桌面浏览器直接对比）；语言切换用同一份 `i18n.js` 字典。

### 8.3 页面范围（demo 实现）

| 页面 | A/B/C 三套都实现 | 说明 |
| --- | --- | --- |
| 工作台 Dashboard | ✅ | 6 统计卡片、待办/逾期、部门分布、最近通知 |
| 事项列表 | ✅ | 筛选、排序、状态徽标、双日期列；Mobile 卡片化 |
| 事项详情 | ✅ | 双日期区、责任区、提醒计划、附件占位、时间轴、处理闭环 |
| 创建/编辑（分区表单） | ✅ | 6 内置模板选择、自动推算演示 |
| 周期模板与实例 | ✅ | 期次列表、Skip、状态 |
| 通知中心 | ✅ | 含「提醒发送失败」原因 |
| CSV 导入导出 | ✅ | 模板下载/错误行报告/全量导出（仅 UI 与模拟下载） |
| 登录、我的视图、管理设置、移交 | 基础版 | 保证导航可达与风格完整 |
| P1 页面 | 占位 | 地点 / 报表 / SSO 显示 `Coming soon` |

### 8.4 脱敏样例数据（单一事实源，见附录 B）

- Workspace `Northwind Ops`（时区 `America/New_York`、语言 `en`）与 `示例团队`（`Asia/Shanghai`、`zh-CN`）用于演示语言与时区差异；
- 部门 `Admin` / `HR` / `IT` / `Procurement`；用户使用虚构英文/拼音名与 `@example.com` 邮箱；
- 事项覆盖 PRD 场景 1–5：合同 90 天取消窗口、员工证书、月度备份巡检、证照/保险、逾期未完成、待确认、已归档、Unassigned；
- 6 个内置模板、提醒计划（含 1 条 Failed + 失败原因）、周期实例（2026-11 Completed / 2026-12 In progress / 2027-01 Not started）、通知 7 类、ItemActivity 时间轴、移交记录；
- **禁止**真实企业名、真实证件扫描件、真实个人信息与密钥。

### 8.5 交互清单（纯前端）

| 交互 | 行为 |
| --- | --- |
| 风格切换 | 从 `index.html` 进入 A/B/C；三套视觉 token 不同，数据与结构相同 |
| 语言切换 | `EN / 中文` 即时刷新所有文案、日期格式、状态文本、通知内容 |
| 视口切换 | Desktop / Mobile 预览；真实响应式同时生效 |
| 页面导航 | 侧栏 / 底部 Tab / hash 切换，保持当前语言与风格 |
| 列表 | 筛选 chips、排序、搜索、分页（模拟）、行点击进详情 |
| 详情 | 状态流转按钮、进展/提交/确认/退回弹窗、退回必填原因、Toast 反馈 |
| 表单 | 内置模板预填、`expiry - notice period` 实时推算、字段级校验 |
| 通知 | 未读计数、全部已读、失败原因展示 |
| 导入导出 | 模拟进度、错误行报告（行号 + 错误码 + 本地化原因）、模拟下载 |
| 无障碍 | 键盘可达、焦点可见、状态不只靠颜色、`prefers-reduced-motion` |

### 8.6 明确不做

真实登录与鉴权、真实文件上传/下载、任何后端 API 调用、数据库连接、CSV 真实解析、构建工具、第三方 CDN / 字体 / 组件库、国内组件、原生 App、遥测。

### 8.7 Demo 验收清单（待用户要求后再执行验证）

1. `index.html` 可打开，三风格入口齐全；
2. 每套风格在 Web 与 Mobile 两种布局下无横向滚动、无内容截断；
3. `en / zh-CN` 切换后无硬编码中文/英文残留，日期与状态文本同步变化；
4. 三套风格的信息架构、字段、状态语义、样例数据完全一致；
5. 双日期、逾期/即将到期/Unassigned、提醒失败原因、周期期次、时间轴均可演示；
6. 三风格 × 2 端 × 2 语言 = 12 组合全部可达；
7. 状态徽标均含图标 + 文本，深色风格对比度达标；
8. 无外部网络请求、无真实数据、无国内 CDN。

---

## 9. 需求追溯（PRD 13 章 → 本文页面/流程）

| PRD 验收项 | 本文落点 |
| --- | --- |
| 工作空间 / 部门行为一致 | 1.3、4.9 |
| 六类模板、1 分钟录入 | 4.4 |
| 双日期分别触发提醒 | 3.1、4.4、4.5、5.3 |
| 提醒不重复、失败可见 | 4.7、4.12、8.4 |
| 逾期自动标记与重复提醒 | 4.2、5.2、4.12 |
| 责任移交、历史保留 | 3.4、4.10、4.5 时间轴 |
| 处理闭环、附件上传下载 | 3.7、4.5、8.6（demo 占位） |
| 周期生成、历史不覆盖 | 3.3、4.6 |
| CSV 导入错误报告 / 全量导出可还原 | 4.11、8.5 |
| 权限与附件越权 | 2.2、4.x 权限行（demo 仅 UI） |
| 时区切换、库内 UTC | 4.9、5.3 |
| 五种自检问题 | 3.1/3.2/3.4/4.5/4.11 |

---

## 10. 交付物与开发准入

| 项 | 说明 |
| --- | --- |
| 本阶段交付 | **仅 `docs/DueTrack-PDD-v1.0.md`**（本文） |
| 后续交付 | `demo/` 下 HTML demo（按第 8 章），三种风格 × Web/Mobile × en/zh-CN |
| 顺序 | **先确认本 PDD，再写 HTML**（用户明确要求「有了它之后，你在写 html」） |
| 开发准入 | ① 确认本 PDD 的页面范围、三种风格、Web/Mobile 规格与 demo 组织方式；② 用户明确输入「开始」；③ 之后才允许创建 `demo/` 下任何文件 |
| 仍待确认 | SDD 1.4 的 Q1–Q17（其中 Q10 三风格方案已由用户本轮确认；Q2 现补充为「每套风格都要 Web + Mobile」） |
| 禁止事项 | 未输入「开始」前不写 HTML / 不建工程 / 不编译 / 不启动 / 不连数据库 / 不改配置 / 不测试 |

---

## 附录 A：i18n key 示例（en / zh-CN）

| key | en | zh-CN |
| --- | --- | --- |
| `app.name` | DueTrack | DueTrack |
| `nav.dashboard` | Dashboard | 工作台 |
| `nav.items` | Items | 事项 |
| `nav.recurring` | Recurring | 周期事项 |
| `nav.notifications` | Notifications | 通知中心 |
| `dashboard.stat.overdue` | Overdue | 已逾期 |
| `dashboard.stat.dueSoon` | Due soon | 即将到期 |
| `dashboard.stat.awaitingMe` | Assigned to me | 待我处理 |
| `item.field.expiryDate` | Expiry date | 到期日期 |
| `item.field.actionDeadline` | Action deadline | 行动截止日期 |
| `item.field.actionDeadlineHint` | Last day to act (e.g. cancellation notice) | 必须完成动作的最后日期（如取消通知） |
| `item.field.noticePeriod` | Notice period (days) | 提前通知期限（天） |
| `enum.status.pendingReview` | Pending review | 待确认 |
| `enum.risk.overdue` | Overdue | 已逾期 |
| `enum.risk.unassigned` | Unassigned | 未指派 |
| `notification.item.overdue` | "{{itemTitle}}" is overdue by {{days}} days | 「{{itemTitle}}」已逾期 {{days}} 天 |
| `reminder.error.smtpTimeout` | Reminder delivery failed: SMTP timeout | 提醒发送失败：SMTP 超时 |
| `validation.actionDeadlineRequired` | Enter an action deadline or an expiry date | 请填写行动截止日或到期日 |
| `io.export.fullWorkspace` | Export entire workspace (CSV) | 导出整个工作空间（CSV） |
| `common.confirm` | Confirm | 确认 |
| `common.cancel` | Cancel | 取消 |

## 附录 B：脱敏样例数据（demo 共用）

| 分组 | 样例 |
| --- | --- |
| Workspace | `Northwind Ops`（`America/New_York`, `en`, `MM/DD/YYYY`, Monday）；`示例团队`（`Asia/Shanghai`, `zh-CN`, `YYYY-MM-DD`, Monday） |
| Department | `General`, `Admin`, `HR`, `IT`, `Procurement` |
| User | `Ava Chen <ava.chen@example.com>` (Admin)、`Liam Foster <liam.foster@example.com>` (IT Lead)、`Mia Rodriguez <mia.rodriguez@example.com>` (HR)、`Noah Weber <noah.weber@example.com>` (Procurement)、`Zoe Lin <zoe.lin@example.com>` (Member) |
| Item 1（场景 1） | `Office Software Service Contract Renewal` / Procurement / owner Noah / expiry `2027-04-01` / notice 90d / action deadline `2027-01-01` / auto-renew Yes / reminders 60,30,7 / PDF 占位 / In progress |
| Item 2（场景 2） | `First Aid Certificate — Ava Chen` / HR / owner Ava / expiry `2027-01-20` / reviewer Mia / Not started |
| Item 3（场景 2） | `Forklift License — Zoe Lin` / HR / expiry `2027-02-15` / owner Zoe / Pending review |
| Item 4（场景 3） | 模板 `Monthly Database Backup Verification` / IT / 每月 25 日前 / must upload check record / 实例 `2026-11` Completed、`2026-12` In progress、`2027-01` Not started |
| Item 5（场景 5） | `Office Insurance Renewal — NYC Site` / Admin / expiry `2026-12-15` / location `New York Office` / Overdue |
| Item 6 | `Fire Safety Inspection` / Admin / action deadline 已过 / **Overdue** / 逾期每 3 天提醒 |
| Item 7 | `Vendor Qualification Update` / Procurement / owner 已移除 / **Unassigned** / 工作台告警 |
| Item 8 | `SSL Certificate Renewal` / IT / Completed → Archived，含 Successor 延续关系 |
| 提醒计划 | 多条 Planned / Sent；1 条 `Failed`（`SMTP timeout`，通知中心可见原因）；日期变更后有 `Superseded` 记录 |
| 通知 | 7 类各 1 条（即将到期、已逾期、新分配、责任移交、待确认、被退回、提醒发送失败） |
| 时间轴 | 创建、日期变更（前后值 + 原因 + 操作人）、开始处理、上传凭证、提交完成、确认、移交、归档 |
| 移交记录 | from `Noah Weber` → to `Ava Chen`，原因 `Role change`，影响 3 项，已通知 |

> 全部为虚构数据，禁止替换为真实企业数据、证件扫描件或个人敏感信息（PRD 11.5 / SDD S-19）。
