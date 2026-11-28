# DueTrack 需求与架构设计说明书（SDD）V1.2

| 项目 | 内容 |
| --- | --- |
| 文档名称 | DueTrack 需求与架构设计说明书（Software Design Description） |
| 文档版本 | **V1.3（设计评审稿）**，文件名沿用 `DueTrack-SDD-v1.0.md`，版本以本表为准 |
| 编制日期 | 2026-11-10 |
| 上游依据 | `docs/DueTrack-PRD-v1.0.md` |
| 用户指令 1 | 后端 Java / JDK 21 + MySQL 8 + Redis；前端 React（可含移动 Web）；其余中间件暂不需要；需给出合理架构与架构清单 |
| 用户指令 2 | 补齐 **UI 风格、Spring Boot 工程架构、安全各方面要求**；**找一个海外 Spring Boot 参考框架**（不要用国内的），因项目开源给国外使用 |
| 用户指令 3 | **前后端最好都是多语言的**（前端界面 + 后端生成的文本内容都要 i18n） |
| 阶段状态 | **仅设计，不开发** |

> **阶段边界（重要）**：本阶段只产出本设计文档。不写业务代码、不建工程、不编译、不启动服务、不连接/操作数据库、不修改任何配置文件、不执行任何测试、不使用版本工具做代码对比。如需进入开发，须先确认第 1.4 节待确认项，并明确输入「开始」。

### 修订记录

| 版本 | 日期 | 变更 |
| --- | --- | --- |
| V1.0 | 2026-11-10 | 基于 PRD 与新指令建立需求/架构/架构清单/数据/流程/API/前端/安全/部署设计 |
| V1.1 | 2026-11-10 | 新增 C10「面向海外开源，不用国内参考框架与组件」；新增 3.8 Spring Boot 工程架构规范与海外参考框架；新增 8.6 UI 风格规范；第 9 章重写为按 OWASP ASVS 5.0.0 的全量安全需求清单；技术栈中替换国内来源依赖；补充 13 章参考资料与 Q10–Q14 待确认项 |
| **V1.2** | 2026-11-10 | 按「前后端都多语言」新增 **C11 / Δ12 / Q15–Q17** 与 **3.9 前后端多语言（i18n）设计**：后端 `MessageSource` 与 Locale 解析、通知/邮件/CSV/字典本地化、语言包单一事实源、前后端 key 一致性校验、异步任务语言上下文、审计与语言解耦；同步更新 8.4、9.2、12、13 章与附录 B |
| **V1.3** | 2026-11-10 | 按「都是 B/S 架构」移除 3.2 逻辑架构图中的 `Client["客户端"]` 子图，新增 P10 B/S 架构原则并统一 3.5 部署图与相关措辞；明确无独立客户端层 / 原生 App / 桌面客户端 |

---

## 0. 阅读指引

| 章节 | 作用 |
| --- | --- |
| 1 | 需求基线、与 PRD 的差异、待确认项（开发前必须先过这一章） |
| 2 | 需求规格与追溯矩阵（做什么、做到什么程度） |
| 3 | 总体架构与架构决策；**3.8 = Spring Boot 工程架构规范与海外参考框架**；**3.9 = 前后端多语言（i18n）设计** |
| 4 | **架构清单**（技术栈、模块、中间件、目录、配置、依赖、交付物） |
| 5–8 | 数据设计、关键流程、API 契约、前端设计；**8.4 = 前端 i18n 落点**；**8.6 = UI 风格规范** |
| 9 | **安全需求全量清单**（ASVS 5.0.0 基线，含认证、会话、授权、文件、供应链、隐私、容器、i18n 一致性等） |
| 10–13 | 部署与环境、计划、风险、参考资料 |

**与 PRD 的关系**：PRD 的产品定义、业务场景、业务规则、验收标准全部保留；PRD 第 9 章技术栈、D11、9.1 缓存项、10 章零依赖运行方式，与用户指令冲突，**以用户指令为准**，差异见 1.2。

---

## 1. 需求基线

### 1.1 本次硬性约束

| 编号 | 约束 | 来源 |
| --- | --- | --- |
| C1 | 后端 Java，JDK 21 / openjdk-21.0.2 | 用户指令 |
| C2 | 数据库 MySQL 8（唯一关系库，替代 PRD 的 SQLite / PostgreSQL） | 用户指令 |
| C3 | 引入 Redis（替代 PRD「首版不引入 Redis」） | 用户指令 |
| C4 | 前端 React，移动 Web 可用同一套前端适配（形态见 Q2） | 用户指令 |
| C5 | 其余中间件暂不引入（MQ、ES、对象存储、注册中心、独立调度中心等） | 用户指令 |
| C6 | JDK 路径 `D:\ProgramFiles\openjdk-21.0.2_windows-x64_bin\jdk-21.0.2` | 用户指令 |
| C7 | Maven `D:\soft\java\apache-maven-3.9.16-bin\apache-maven-3.9.16`（3.9.16） | 用户指令 |
| C8 | Maven 本地仓库 `D:\maven-lib-ali`，使用其 `conf/settings.xml`（**不是** `~/.m2/repository`） | 用户指令 |
| C9 | 先确认需求再开发，未输入「开始」不进入开发 | 用户规则 |
| **C10** | **面向海外开源：Spring Boot 参考框架、UI 组件与设计规范、依赖来源不使用国内项目；英文优先、License 需与 MIT 兼容、无国内 CDN / 服务 / 遥测** | 用户指令 2 |
| **C11** | **前后端都要多语言**：前端界面文案与后端主动生成的文本（通知、邮件、CSV 报告、字典名称、校验提示等）都按语言渲染；英文为默认与回退语言，简中为 MVP 第二语言，架构支持新增语言 | 用户指令 3 |

> C6–C8 仅作为环境事实记录，**本次不读取、不修改、不执行** Maven / settings.xml / 数据库连接。开发阶段构建命令必须显式使用指定 JDK 与 Maven，并让 Maven 使用自带的 `conf/settings.xml`，不得假定默认 `~/.m2` 仓库。

### 1.2 与 PRD / V1.0 的差异对照（覆盖项）

| 编号 | 原文 | 本次设计 | 影响 / 处理 |
| --- | --- | --- | --- |
| Δ1 | PRD D11：默认 SQLite，生产可选 PostgreSQL | 统一 **MySQL 8** | 不再需要跨库兼容 SQL；迁移脚本改为 MySQL 方言 + Flyway 版本化；`timestamptz` 改为 MySQL 类型方案（见 5.2） |
| Δ2 | PRD 9.1 缓存：首版不引入 Redis | 引入 **Redis** | 承担会话、分布式锁、幂等短窗口、热点缓存；MySQL 仍是唯一业务真相源（见 5.7） |
| Δ3 | PRD 9.1 前端：Vue 3 + Element Plus + Pinia + vue-i18n | **React + TypeScript + Vite** 及 React 生态 | 功能与页面清单不变，框架、状态管理、i18n 库整体替换（见 8.1） |
| Δ4 | PRD 9.3 约束 5：SQLite / PostgreSQL 共用 schema | 单一 MySQL schema | 该约束作废；改为「MySQL 8 单库 + Flyway 迁移 + 全量 CSV 可移植」 |
| Δ5 | PRD 10.2 Codespaces 零外部依赖（SQLite 文件） | 需 MySQL 8 + Redis 两个服务 | 「零依赖一键运行」不再成立（见 Q3、10.3） |
| Δ6 | PRD 9.1 定时任务：Spring Scheduler 单实例、不要求分布式锁 | `@Scheduled` + **Redis 分布式锁** + MySQL 唯一约束双保险 | 允许后续水平扩容，避免重复提醒（见 6.1） |
| Δ7 | PRD 17 章交付物：SQLite / PostgreSQL 通用 schema 脚本 | MySQL 8 schema + Flyway 脚本 | 文档交付物相应改写（见 4.8） |
| **Δ8** | V1.0 沿用 PRD 9.1 的 **MyBatis-Plus**（国内项目） | 方案 A 默认改为 **MyBatis 官方 `mybatis-spring-boot-starter`**（国际社区） | 满足 C10；租户拦截、分页、ID 生成改为自实现（见 3.8、5.1、5.5）；若选方案 B 则回退，见 Q11 |
| **Δ9** | V1.0 选 **Ant Design 5 + dayjs**（国内项目） | **shadcn/ui（MIT，海外）+ Tailwind + Radix UI + Lucide + TanStack Table**；日期优先浏览器原生 `Intl` | 满足 C10；视觉风格重新定义（见 8.6），备选 MUI |
| **Δ10** | PRD / V1.0 未指定参考框架 | 主参考 **JHipster**（海外、Apache-2.0），补充 Spring 官方 Modulith / Security、OWASP | 见 3.8；**明确排除国内脚手架**（若依 / JeecgBoot / Pig / Guns / renren-fast / BladeX 等） |
| **Δ11** | PRD 11.4 仅列基础安全项；V1.0 用 BCrypt | 按 **OWASP ASVS 5.0.0 + Cheat Sheet** 建立全量安全需求；密码首选 **Argon2id**（`DelegatingPasswordEncoder` 支持升级） | 见第 9 章；Spring Security 官方确认 `Argon2PasswordEncoder` 可用（需 BouncyCastle） |
| **Δ12** | PRD 9.3 / 11.2 只要求「后端返回错误码、前端渲染文案」；V1.1 主要覆盖前端 i18n | **后端也多语言**：`MessageSource` + Locale 解析；通知正文、邮件模板（P1）、CSV 表头与错误报告、字典/枚举/内置模板名称、校验提示全部按语言渲染；错误响应仍以 `code + params` 为准（不冲突） | 见 3.9；新增 C11、F-25/F-26、S-21 与 Q15–Q17 |

**PRD 中继续生效的决策**：D1 不做通用任务管理、D2 不做完整 CLM、D3 Workspace 统一容器、D4 双日期、D5 模板+实例、D6 数据归属组织、D7 UTC + Workspace 时区、D9 站内通知 P0 / SMTP P1、D10 附件走鉴权接口、D12 MIT；第 3 章六大场景、第 4 章业务模型、第 6 章权限、第 7 章业务规则、第 12 章 P0 范围、第 13 章验收标准全部保留。

### 1.3 已明确、无需再确认的内容

- 产品定位、目标用户、边界（PRD 1.3）；
- Workspace / Department / DueItem / Occurrence / 双日期 / 状态机 / 责任关系（PRD 4）；
- P0 / P1 / P2 范围（PRD 12）；
- 角色与数据隔离规则（PRD 6）；
- 后端 Java 21 + MySQL 8 + Redis、前端 React 的技术方向；
- 参考框架与组件来源必须面向海外开源，不使用国内项目（C10）。

### 1.4 待确认项（开发前必须逐项确认）

> 以下均已给出「默认设计」，文档按默认值编写；确认后如有不同，先修订本文档再开发。

| 编号 | 待确认问题 | 本文档默认方案 |
| --- | --- | --- |
| Q1 | MySQL 8 与 Redis 由本机已装实例提供，还是 Docker 容器提供？ | **Docker Compose 容器**（本地开发只起中间件容器，应用本机跑）；本次不做任何连接操作 |
| Q2 | 前端是「一套 React SPA 响应式适配移动 Web」，还是另建独立移动 Web 工程？是否需要 PWA？ | **一套 React SPA 工程 + 响应式移动 Web**；PWA 归 P1 |
| Q3 | 是否保留 PRD 的 GitHub Codespaces 一键运行入口？ | **保留为可选**，但需 devcontainer 内附加 MySQL + Redis；主推 Docker Compose |
| Q4 | 认证形态？ | **Spring Security 有状态会话 + Spring Session(Redis) + HttpOnly/SameSite Cookie + CSRF Token**，预留 OIDC 扩展点 |
| Q5 | MVP 首轮实现范围？ | PRD **P0 全量**（12.1），按 11 章 5 个阶段推进 |
| Q6 | 附件存储？ | **本地磁盘 + 鉴权接口**，S3 兼容放 P1 |
| Q7 | 开源交付物（英文 README、CONTRIBUTING、静态 Demo 站、MIT）是否仍需？ | 按 PRD 17 章保留并补充 `SECURITY.md` / `CODE_OF_CONDUCT.md`；静态 Demo 站降为 P1 |
| Q8 | 是否允许开发阶段新增/修改配置文件（如 `application.yml`、`pom.xml`、compose 文件）？ | 本次**一律不改**；确认并输入「开始」后仅新增必要最小配置，不动既有环境与数据库连接 |
| Q9 | P1 的「外部联系人 / 多地点 / 延期审批 / SMTP / Webhook / SSO」是否需留扩展位？ | **只留扩展位与接口边界，不实现** |
| **Q10** | UI 风格选哪一套？ | **默认 A：shadcn/ui + Tailwind 的 Neutral 海外 B2B SaaS 风**（类 Linear / GitHub）；备选 B：MUI（Material Design，v9.x） |
| **Q11** | C10 的「不用国内」覆盖范围？ | **默认方案 A：全部替换**（MyBatis-Plus → MyBatis 官方 starter；Ant Design/dayjs → 海外方案）；方案 B：仅参考框架与 UI 换海外、保留 MyBatis-Plus |
| **Q12** | 是否**直接基于 JHipster 生成器**搭建工程？ | **默认否**：仅参考其工程结构与开源治理实践，不用生成器、不引入其运行时依赖（避免带入 Liquibase / 网关 / OAuth2 等不需要的组件） |
| **Q13** | 是否引入模块边界校验工具？ | **默认用 ArchUnit（测试范围）做模块边界断言**；Spring Modulith 仅作规范参考，不引入运行时依赖（符合 C5） |
| **Q14** | 安全基线等级？ | **OWASP ASVS 5.0.0 L1 全量 + L2 中与敏感附件 / 多租户相关的关键项**（Q14 可降为仅 L1） |
| **Q15** | 首版支持哪些语言？ | **English（默认/回退）+ 简体中文**（PRD MVP 双语）；架构预留第三语言，新增语言只需加资源文件 + 注册，不改业务代码；若首版就要 de/es/ja 等请明确指出 |
| **Q16** | 前后端语言包如何保持一致？ | **默认方案 A：仓库根 `i18n/` 单一事实源 + 构建期分发 + key 一致性校验**；方案 B：前后端各维护语言包、仅靠 CI 校验 key 一致（更简单但易漂移） |
| **Q17** | API 错误响应是否返回本地化 `message`？ | **默认返回 `code + params` 为主，并附按 Locale 解析的 `message` 便于第三方/CLI/CSV 使用；前端仍以 `code` 渲染，不得用 `message` 做逻辑判断**（保持 PRD 9.3） |

---

## 2. 需求规格

### 2.1 一句话需求

在 JDK 21 + Spring Boot + MySQL 8 + Redis + React 的技术栈上，实现 PRD 定义的「到期事项 + 周期责任」管理闭环：登记 → 指派 → 提醒 → 处理 → 确认 → 留痕 → 导出，且满足部门隔离、时区内聚、责任可追溯；工程实践与依赖面向海外开源，安全满足 ASVS 5.0.0 L1 基线。

### 2.2 角色与用例（继承 PRD 6.1）

| 角色 | 核心用例 | 资源范围 |
| --- | --- | --- |
| Workspace Admin | 建空间/部门/成员、全局看板、跨部门移交、全量导出、时区配置 | Workspace 全部 |
| Department Manager | 管本部门事项/成员、审批延期（P1）、确认完成、部门统计 | 本 Department |
| Member | 处理我的事项、提交结果、上传附件、申请延期 | 本人 + 本部门授权事项 |
| Viewer（P1 开放导出开关） | 只读查看被授权事项与历史 | 被授权范围 |

### 2.3 功能需求清单

| 需求 ID | 功能 | 优先级 | PRD 依据 | 设计落点 |
| --- | --- | --- | --- | --- |
| F-01 | Workspace 创建、企业/独立部门同一套表单、时区/语言/日期格式/周起始日配置 | P0 | 5.1 | 3.4 workspace / 5.3 / 8.2 |
| F-02 | Department 增删改归档、部门负责人、部门级默认确认人与提醒规则 | P0 | 5.2 | 3.4 department |
| F-03 | 成员邀请、四种角色、移除成员、成员名下事项数 | P0 | 5.1 / 5.11 | 3.4 member / 9 |
| F-04 | 事项分区表单（基本信息/时间/责任/提醒/附件）、6 个内置模板 | P0 | 5.3 | 6.4 / 8.2 |
| F-05 | 双日期模型 + `notice_period_days` 自动推算与手工覆盖 | P0 | 4.2 / 7.1 | 5.2 / 6.2 |
| F-06 | 列表筛选/排序/关键词搜索、表格视图、日历视图（双日期与逾期持续展示） | P0 | 5.3 | 7.2 / 8.2 |
| F-07 | 草稿删除、取消（填原因）、归档/恢复、禁止物理删除已生效事项 | P0 | 5.3 / 7.6 | 6.4 |
| F-08 | 状态流转 + 派生风险标记（Due Soon / Overdue / Unassigned） | P0 | 4.3 / 7.4 | 6.4 |
| F-09 | 提醒规则配置、提醒计划生成、幂等发送、失败可见 | P0 | 5.4 | 6.1 |
| F-10 | 站内通知中心 + 未读计数；SMTP / Webhook P1 | P0 / P1 | 5.5 | 6.1 / 7.2 |
| F-11 | 处理记录：进展、附件、提交完成、确认/退回、ItemActivity 留痕 | P0 | 5.6 | 6.4 / 5.3 |
| F-12 | 周期模板 + 实例（滚动生成 1–2 期）、跳过本期、暂停/恢复 | P0 | 4.5 / 5.7 / 7.5 | 6.3 |
| F-13 | 责任移交（P0 单条；P1 批量 + 接管确认） | P0 / P1 | 5.8 / 7.2 | 6.5 |
| F-14 | CSV 导入（错误行报告）、单事项/部门/全量导出 | P0 | 5.9 | 6.7 |
| F-15 | 工作台统计卡片、待办列表、部门分布、我的视图 | P0 | 5.10 | 8.2 / 5.7 |
| F-16 | 附件上传/下载鉴权、MIME 白名单、大小限制 | P0 | 5.3 / 9.3 / 11.4 | 6.6 / 9 |
| **F-17** | **前后端多语言**：前端界面全量 i18n；后端本地化内容生成（通知/邮件/CSV/字典/校验提示）；错误响应以 `code + params` 为准，可附本地化 `message` | P0 | 9.3 / 11.2 / 用户指令 3 | **3.9** / 7.3 / 8.4 |
| **F-25** | 后端 `MessageSource` + Locale 解析链路（用户偏好 → Workspace → `Accept-Language` → en），异步任务显式携带接收者语言 | P0 | 用户指令 3 | 3.9 |
| **F-26** | 前后端语言包单一事实源、key 命名规范、缺失 key 回退英文、构建期/CI key 一致性校验 | P0 | 用户指令 3 / C10 | 3.9 / 4.8 |
| F-18 | 登录、密码强度、失败锁定、会话超时、密码重置 | P0 | 11.4 | 6.8 / 9 |
| F-19 | 操作审计、账号删除保留业务历史人名文本 | P0 | 7.8 / 11.3 | 5.3 / 9 |
| F-20 | Docker Compose 部署、Flyway 迁移、备份与升级文档 | P0 | 10.3 / 17 | 10 |
| **F-23** | 海外开源工程治理：英文优先 README、`SECURITY.md`（漏洞披露）、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、Issue/PR 模板、依赖许可证与 CVE 检查 | P0 | 11.5 / 17（C10 补充） | 3.8.4 / 4.8 / 9.2 S-19 |
| **F-24** | UI 设计系统与响应式移动 Web 风格规范落地（设计 token、状态语义、无障碍） | P0 | 11.2 / 11.4（C10 补充） | 8.6 |
| F-21 | 延期申请审批、批量移交确认、外部联系人、地点、SMTP、Webhook、SSO、S3 | P1 | 12.2 | 仅预留扩展位 |
| F-22 | OCR / AI 条款分析 / 审批引擎 / 电子签名 / 原生 App / BI | P2 | 12.3 | 明确不做 |

### 2.4 核心业务规则（开发不可自行简化）

1. **五个日期互不混用**：`valid_from` / `expiry_date` / `action_deadline` / `due_date` / 派生提醒时点；`action_deadline` 未填时按 `expiry_date - notice_period_days` 推算，允许覆盖。
2. **逾期判定基准**：`action_deadline` → `due_date` → `expiry_date`（取第一个存在值）；已完成/已取消不参与逾期；Overdue 是标记不是状态。
3. **状态机**：`Draft → Not Started → In Progress → Pending Review → Completed → Archived`，`Not Started → Cancelled`，`Pending Review → In Progress`（退回必填原因）。
4. **责任**：owner 必填；backup_owner / reviewer / watcher 选填；事项归属 Workspace / Department，不归属个人；负责人移除后进入 `Unassigned` 并高亮告警。
5. **周期**：模板变更只影响未生成的未来实例；完成当期生成下一期；`template_id + period_key` 唯一；历史实例不可覆盖；Skip 必填原因。
6. **提醒幂等**：唯一键 `item_id + occurrence_id + rule_id + planned_at`；日期/负责人变更 → 旧计划 `Superseded`、重算新计划；事项关闭 → 未发计划 `Skipped`；每条写入 `ReminderLog`（含成功/失败与失败原因），失败在通知中心可见。
7. **时区**：库内时间点统一 UTC；纯业务日期按 Workspace 时区当日 23:59:59 展开；**禁止使用服务器 OS 时区**；Workspace 时区变更需人工确认后重算未发送提醒。
8. **数据隔离**：跨 Workspace 无任何读取路径；部门默认互不可见（Admin 除外）；附件下载每次重新鉴权；已完成事项历史普通成员不可改删；责任人/日期/状态变更必记操作人。
9. **删除与归档**：Draft 可物理删；其余只能取消或归档；归档不影响统计口径（提供含/不含归档开关）。

### 2.5 非功能需求

| 类别 | 目标 |
| --- | --- |
| 性能 | 列表/看板 P95 < 800 ms（1 万事项量级）；CSV 全量导出流式生成，内存不随行数线性增长；提醒扫描 5 分钟一轮、单轮可处理 10 万级计划记录 |
| 可靠性 | 提醒不重不漏；Redis 故障可降级（缓存失效直查 MySQL；锁不可用时跳过本轮并告警，MySQL 唯一键兜底幂等）；应用重启不丢数据 |
| 安全 | **OWASP ASVS 5.0.0 L1 全量 + L2 关键项**；Argon2id 密码哈希、失败锁定、会话超时、CSRF/XSS 防护、全入参服务端校验、附件鉴权、审计日志、依赖供应链检查（详见第 9 章） |
| 可移植 | 全量 CSV 可导出并在新实例还原主数据；Flyway 版本化迁移；配置全部环境变量化，不硬编码连接信息 |
| 国际化 | **前后端都多语言**：en（默认/回退）+ zh-CN，架构可扩展第三语言；前端 react-i18next，后端 `MessageSource`；错误响应 `code + params`（可附本地化 `message`）；状态/枚举/分类/通知/邮件/CSV 报告走 `i18n_key`；前后端语言包同源且 key 一致性校验；时区与语言解耦；不使用国内 CDN / 字体 / 图标服务（见 3.9） |
| 隐私 | 数据仅存自有实例、无遥测；删账号清凭证与邮箱，业务历史保留人名文本用于审计 |
| 无障碍 | WCAG 2.2 AA：键盘可达、对比度 ≥ 4.5:1、状态不只靠颜色、焦点可见（见 8.6） |
| 可运维 | Actuator 健康检查、结构化日志带 traceId、定时任务执行记录、提醒失败可查 |

### 2.6 需求追溯矩阵（PRD 13.1 验收项 → 设计章节）

| PRD 验收项 | 设计落点 |
| --- | --- |
| 一键运行 / 工作空间 / 部门 | 10.2、3.4、F-01~F-03 |
| 六类模板、事项录入 ≤ 1 分钟 | F-04、8.2 分区表单 |
| 双日期分别触发提醒 | F-05、5.2、6.2、6.1 |
| 提醒不重复、失败可见 | 6.1、5.4、F-09/F-10 |
| 逾期自动标记与重复提醒 | 2.4-2、6.1、F-08 |
| 责任移交、历史保留 | 6.5、F-13 |
| 处理闭环、附件上传下载 | 6.4、6.6、F-11/F-16 |
| 周期生成、历史不覆盖 | 6.3、5.4、F-12 |
| CSV 导入错误报告 / 全量导出可还原 | 6.7、F-14 |
| 权限与附件越权防护 | 5.5、6.6、9.2 S-03/S-06 |
| 时区切换展示/提醒随之变化且库内 UTC | 5.2、8.4、6.2 |
| Docker Compose 一次启动、重启数据不丢 | 10.2、5.6 |

> 以上为验收依据。**本阶段不执行任何测试**；是否执行、何时执行由用户另行要求。

---

## 3. 总体架构

### 3.1 架构原则

| 原则 | 说明 |
| --- | --- |
| P1 模块化单体 | 单 Spring Boot 应用、单进程、单库；按业务模块分包，模块间只通过应用服务接口调用，禁止跨模块直接访问他人 Mapper；不拆微服务（PRD 9.2 保留） |
| P2 MySQL 唯一真相源 | 所有业务状态、提醒计划、通知、审计落 MySQL；Redis 只做会话/锁/缓存/计数，可丢失、可降级 |
| P3 租户内聚 | 所有业务表带 `workspace_id`，拦截器 + 服务层双校验，附件与导出同样按租户过滤 |
| P4 时区内聚 | UTC 存储 + Workspace 时区展示/计算，仅一处转换入口 `TimeZoneService` |
| P5 幂等优先 | 提醒、实例生成、导入、移交全部有唯一约束或幂等键 |
| P6 无额外中间件 | 只用 MySQL 8 + Redis + 本地磁盘；不引入 MQ / ES / 对象存储 / 注册中心 / 独立调度中心（C5） |
| P7 前后端分离 | React SPA 通过 REST + JSON 交互；OpenAPI 3 作为契约源，生成前端 TS 类型 |
| P8 安全默认 | 附件不暴露静态直链；所有写操作审计；错误码不泄露内部信息 |
| **P9 海外开源优先** | 参考框架、组件库、工具链与规范来源均为国际项目/标准；License 与 MIT 兼容；英文优先；无国内服务依赖（C10） |
| **P10 B/S 单一形态** | 全系统只有**浏览器（B 端，含桌面与移动 Web）**一个入口；React SPA 是服务端下发的静态资源，不设独立 Client / 客户端层、不做原生 App 或桌面客户端；全部业务逻辑、权限判定、数据、附件与定时任务都在服务端（S 端）；前后端只通过 HTTP + REST/JSON 交互（C4、PRD 12.3） |

### 3.2 逻辑架构

**架构形态：B/S（Browser/Server）**。系统只有一个 B 端——浏览器（桌面与移动 Web 都是浏览器，无需安装任何客户端）；React SPA 由服务端下发为静态资源。S 端包含接入层、应用与数据基础设施，承载全部业务逻辑、权限判定、数据与定时任务。图中**不设独立 Client / 客户端层**，也不存在原生 App 或桌面客户端（P10、PRD 12.3）；前后端只通过 HTTP + REST/JSON 交互。

```mermaid
flowchart TB
  B["浏览器（B 端，含桌面 / 移动 Web）：React SPA 静态页面"]
  subgraph Edge["服务端 - 接入层"]
    NGINX["Nginx / 静态资源 + 反向代理（可选）"]
    SEC["Spring Security + Session(Redis) + CSRF + 租户上下文"]
  end
  subgraph App["服务端 - Spring Boot 3.5 模块化单体（JDK 21）"]
    API["interfaces：REST Controller / DTO / 参数校验"]
    APP["application：用例编排 / 事务 / 权限 / 事件"]
    DOM["domain：实体、状态机、双日期、周期规则、提醒规则"]
    INF["infrastructure：MyBatis 官方 starter / Redis / 文件存储 / 通知发送 / Scheduler"]
  end
  subgraph Data["服务端 - 基础设施"]
    MYSQL[("MySQL 8：业务主库 + Flyway 迁移")]
    REDIS[("Redis：会话 / 分布式锁 / 幂等窗口 / 热点缓存")]
    FS[("本地磁盘：附件（非 Web 根目录）")]
  end
  B --> NGINX --> SEC --> API --> APP --> DOM
  APP --> INF
  INF --> MYSQL
  INF --> REDIS
  INF --> FS
```

### 3.3 分层与依赖规则

| 层 | 职责 | 允许依赖 | 禁止 |
| --- | --- | --- | --- |
| `interfaces` | REST 控制器、DTO、Bean Validation、错误码映射、OpenAPI 注解 | `application` | 直接访问 Mapper / Redis / 写业务逻辑 |
| `application` | 用例编排、事务边界、权限判定、跨模块协调、发布领域事件 | `domain` | 拼 SQL、处理 HTTP 细节 |
| `domain` | 实体、值对象（日期规则、提醒偏移）、状态机、领域服务 | 仅 JDK / 少量抽象接口 | 依赖 Spring / MyBatis / Redis 具体实现 |
| `infrastructure` | Mapper/DAO、Redis 操作、文件存储、SMTP/Webhook 适配器、定时任务、租户拦截器 | `domain` 接口实现 | 承载业务规则 |

模块内按 `interfaces / application / domain / infrastructure` 四层组织；跨模块调用只允许 `模块A.application → 模块B.application 接口`，避免网状耦合。公共能力（`common`：错误码、i18n、时间、审计、统一响应、租户上下文）单独成包。

### 3.4 后端业务模块划分

| 模块 | 职责 | 主要对象 / API |
| --- | --- | --- |
| `workspace` | 空间、配置、时区、语言、日期格式 | Workspace, WorkspaceSetting |
| `department` | 部门、部门负责人、默认规则 | Department |
| `member` | 用户、成员、角色、邀请、移除 | User, WorkspaceMember |
| `auth` | 登录、会话、密码、失败锁定、CSRF、权限校验 | Session, Role |
| `item` | 事项 CRUD、双日期、状态机、分类、标签、列表查询 | DueItem, ItemCategory |
| `recurrence` | 周期模板、RRULE 简化解析、实例滚动生成、Skip | RecurrenceTemplate, DueItemOccurrence |
| `reminder` | 提醒规则、计划生成、重算、扫描与幂等发送 | ReminderRule, ReminderPlan, ReminderLog |
| `notification` | 站内通知中心、未读数、通知模板（P1 出站适配） | Notification |
| `activity` | 操作历史、审计日志、变更前后快照 | ItemActivity, AuditLog |
| `handover` | 单条/批量移交、接管确认（P1） | HandoverRecord |
| `extension` | 延期申请与审批（P1 启用） | ExtensionRequest |
| `attachment` | 附件元数据、上传、鉴权下载、MIME 白名单 | ItemAttachment |
| `io` | CSV 导入校验/错误报告、全量导出 | ImportTask, ExportTask |
| `report` | 工作台统计、我的视图、部门视图 | Dashboard DTO |
| `platform` | Flyway、Redis、Scheduler、租户拦截器、Actuator、异常与 i18n | 基础设施装配 |

### 3.5 部署架构（Docker Compose，草案）

同为 **B/S**：B 端仅浏览器（含移动 Web），无独立客户端；S 端由 Nginx、Spring Boot 应用、MySQL 8、Redis 7 与附件卷组成。

```mermaid
flowchart LR
  B["浏览器（B 端，含桌面 / 移动 Web）"] --> N["S 端 - Nginx：静态前端 + /api 反向代理"]
  N --> A["S 端 - duetrack-app：Spring Boot 3.5 + JDK 21（可多实例）"]
  A --> M[("S 端 - MySQL 8：命名卷持久化")]
  A --> R[("S 端 - Redis 7：会话 / 锁 / 缓存")]
  A --> V[("S 端 - 附件卷：持久化、非 Web 目录")]
```

- 本地开发：只起 `mysql` + `redis` 容器，应用用指定 JDK/Maven 本机运行；浏览器访问 Vite 代理或 Nginx；
- 生产/演示：`docker compose up -d` 起全部服务，前端静态资源由 Nginx 托管；
- 多实例时由 Redis 分布式锁保证定时任务单点执行，MySQL 唯一约束保证业务幂等；
- 组件与端口仅在此描述，**本次不创建 compose 文件、不启动任何容器**。

### 3.6 关键请求链路

1. `浏览器（B 端）→ GET/POST /api/v1/**`（Cookie + CSRF Token / 或按 Q4 确认后的方案）；SPA 只是静态页面，业务能力全在 S 端；
2. `Security Filter`：认证 → 解析 `workspace_id` → 装载角色/部门 → 写入 `TenantContext`（ThreadLocal，请求结束必须清理）；
3. `Controller`：DTO 校验 → 调用 `ApplicationService`；
4. `ApplicationService`：权限矩阵判定 → 事务 → 领域规则计算 → 落库 → 写 `ItemActivity` → 失效相关 Redis 缓存；
5. `MyBatis` 租户拦截器对所有业务 SQL 追加 `workspace_id`，Mapper 层再做一次显式校验（双保险）；
6. 统一响应 `{code, message, params, data, traceId}`；异常由 `@RestControllerAdvice` 映射为错误码。

### 3.7 架构决策记录（ADR）

| ID | 决策 | 理由 | 代价 |
| --- | --- | --- | --- |
| A1 | 模块化单体，不拆微服务 | PRD 9.2 已定；MVP 范围不需要分布式复杂度 | 需靠包结构与评审守住模块边界 |
| A2 | MySQL 8 单库、共享表 + `workspace_id` 隔离 | 符合 C2/C5；运维简单、迁移与全量导出容易 | 单库容量成为上限；需强约束防越权 |
| A3 | Redis 不作为真相源 | Redis 可丢失；提醒、通知、审计必须可追溯 | 每次缓存需设计失效与降级路径 |
| A4 | 业务日期用 `DATE`，时间点用 `DATETIME(3)` UTC | 避免 MySQL `TIMESTAMP` 随会话时区隐式转换 | 需要统一 `TimeZoneService` |
| A5 | `@Scheduled` + Redis 锁 + MySQL 唯一键双保险 | 不引入 Quartz/XXL-Job（C5），但支持多实例不重复发送 | 锁失效时需告警与补扫 |
| A6 | Session + Redis + CSRF（Q4 默认） | 贴合 PRD「会话超时/CSRF/密码重置」，支持强制下线 | 需处理 Cookie/SameSite 与移动 Web 兼容 |
| A7 | 前端单工程 React SPA + 响应式移动 Web | 一套业务逻辑与一套 i18n；PRD 明确「不做原生 App」 | 移动端复杂表格需降级为卡片列表 |
| A8 | Flyway 版本化迁移 | 升级路径必须可重复、可回滚 | 脚本需严格递增、禁止改已发布脚本 |
| A9 | 附件本地磁盘 + 鉴权接口 | D10 硬性要求；C5 不引入对象存储 | 需自行处理备份、容量、路径安全 |
| A10 | JDK 21 虚拟线程默认不开启 | Spring Boot 3.5 支持虚拟线程，但同步 JDBC/连接池场景下收益需实测 | 后续压测后评估开启 |
| A11 | Spring Boot 3.5.x 而非 4.1.x | 官方 4.1.2 需 Java 17 起、兼容 JDK 21；但 4.x 第三方生态适配需额外验证，3.5 更贴合 PRD「Spring Boot 3」 | 后续可评估升级 |
| **A12** | **主参考框架 = JHipster（仅参考，不使用生成器）** | 海外主流、Apache-2.0、Spring Boot + React + SQL + 缓存 + Docker，自带安全/审计/i18n/测试/开源治理实践 | 需裁剪其微服务、网关、Liquibase、OAuth2 等不需要部分 |
| **A13** | **密码哈希 Argon2id + `DelegatingPasswordEncoder`** | OWASP 首选 Argon2id；Spring Security 官方支持 `Argon2PasswordEncoder` 与算法升级机制 | 需引入 BouncyCastle，参数需按目标机器压测调优 |
| **A14** | **国内来源依赖全部替换（方案 A）** | C10：开源给国外用，避免国内脚手架/组件带来的观感、治理与合规疑虑 | 租户拦截、分页、ID 生成需自实现 |
| **A15** | **UI 用 shadcn/ui（MIT）+ Tailwind + Radix，风格为 Neutral B2B SaaS** | 海外开源生态主流、源码可自行维护、可访问性好、MIT 与项目 License 兼容；避免国内后台视觉风格 | 表格/表单等复杂组件需自行组合，前期工作量高于成品组件库 |

### 3.8 Spring Boot 工程架构规范（参考框架与落地）

#### 3.8.1 主参考框架：JHipster

| 项 | 核实结果 |
| --- | --- |
| 定位 | 生成、开发、部署现代 Web 应用与微服务架构的开发平台（**不是运行时框架**） |
| 技术栈 | 后端 Spring Boot（Java/Kotlin）；前端支持 React / Angular / Vue；SQL 数据库 + 缓存；Docker / K8s 部署 |
| 版本验证 | 官方仓库 README 声明 Java 21/25 与 Node 22/24 组合由 GitHub Actions 验证，与本项目 JDK 21 一致 |
| 许可与社区 | **Apache-2.0**；约 22.5k stars / 4.2k forks / 600+ 贡献者；国际社区维护 |
| 开源治理 | 仓库含 `SECURITY.md`（漏洞披露）、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、`ARCHITECTURE.md`、Issue/PR 流程——海外开源项目标配 |
| UI 取向 | mobile-first UI + Bootstrap（CSS），与本项目「桌面 + 移动 Web」方向一致 |

**借鉴清单**（作为工程规范，不引入其运行时依赖）：

1. 分层与包结构（web / service / repository / domain / DTO / mapper）、Entity 不直接暴露为 API；
2. Spring Security 配置方式、账户管理、审计字段与审计事件；
3. i18n 资源组织、OpenAPI 契约、测试切片与示例数据；
4. Docker Compose 编排、健康检查、CI 与依赖自动更新（Renovate / Dependabot）；
5. 开源治理文件：`SECURITY.md` / `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / Issue & PR 模板。

**明确不照搬**：微服务与 API Gateway、OAuth2/JWT 默认方案、Liquibase（本项目用 Flyway）、Angular/Vue 选项、K8s、生成器本身的 Yeoman/Blueprint 依赖、 JHipster 自带的实体/用户中心 UI。保持 A1 模块化单体与 C5「无额外中间件」。

#### 3.8.2 明确排除的国内参考框架/脚手架

RuoYi（若依）、JeecgBoot、Pig、Guns、renren-fast、BladeX 等国内后台脚手架，以及国内 CDN / 字体 / 图标 / 统计 / 遥测服务，**均不作为参考或依赖**。原因：其代码风格、默认中文文案、权限模型、依赖生态与「面向海外开源、英文优先、ASVS 基线」目标不一致。

#### 3.8.3 Spring 官方与国际规范补充参考

| 参考 | 用途 |
| --- | --- |
| **Spring Modulith 2.1.1**（Spring 官方） | 模块化单体的模块边界、依赖校验、应用事件与模块文档规范；本项目按 Q13 默认只借鉴规范，用 ArchUnit 做断言，不引入其运行时依赖 |
| **Spring Boot 3.5 Reference / Spring Security Reference** | 自动配置、调度、Redis、密码编码、会话与 CSRF 的权威依据 |
| **Spring PetClinic**（Spring 官方示例） | 分层、测试与最小可运行样例 |
| **OWASP ASVS 5.0.0 / Cheat Sheet Series / Top 10** | 安全需求与验收依据（第 9 章） |
| **WCAG 2.2 / Material Design 3 / 海外 B2B SaaS 产品（Linear / GitHub / Stripe Dashboard）** | UI 风格与无障碍依据（8.6） |

#### 3.8.4 工程规范细则（开发阶段须遵守）

| 主题 | 规范 |
| --- | --- |
| 包结构 | `com.duetrack.<module>.{interfaces,application,domain,infrastructure}`；`common` 只放无业务依赖的横切能力；`platform` 只做基础设施装配 |
| 模块边界 | 跨模块只能调用对方 `application` 暴露的接口；禁止访问他人 `infrastructure` / Entity 直接关联查询；默认用 ArchUnit 在测试范围断言（Q13） |
| 对象映射 | Entity / DTO / VO 分离，MapStruct（国际，编译期生成）负责映射；禁止把持久化实体直接序列化到 API |
| 事务 | 事务边界在 `application` 层；一个用例一个事务；提醒计划重算、实例生成、移交与审计写入必须在同一事务内或明确补偿 |
| 事件 | 进程内 Spring Application Event + `@TransactionalEventListener(AFTER_COMMIT)` 处理「状态变更 → 缓存失效 / 通知」；**不引入 MQ**（C5） |
| 异常 | 领域异常 → 统一错误码 → `@RestControllerAdvice`；不向调用方（浏览器 / API 调用方）返回堆栈、SQL、内部路径 |
| 配置 | `application.yml` 只放占位，所有环境差异走环境变量；`dev / test / prod` 三种 profile；密钥、口令、SMTP 凭据不入库不入仓库 |
| API | `/api/v1` 前缀、OpenAPI 3 契约、分页上限、排序字段白名单、写接口幂等键与 CSRF Token |
| 数据访问 | MyBatis 官方 starter（方案 A）；Mapper XML 集中管理；全部参数化 SQL；租户条件由拦截器 + 显式参数双重保证；分页手写 `LIMIT/OFFSET` + count，不引入国内分页插件 |
| 定时任务 | 独立 `ThreadPoolTaskScheduler`、Redis 锁、执行开始/结束/跳过原因写日志与 `audit_log`；不引入 Quartz/XXL-Job |
| 可观测 | Actuator 仅暴露 `health / info / metrics`（生产按需收紧）、Micrometer traceId、结构化日志、日志脱敏（见 9.2 S-07） |
| 测试策略（仅设计，不执行） | JUnit 5 + Mockito 单元测试；Web/数据切片测试；ArchUnit 模块边界；PRD 13.2 五条端到端用例；权限与时区边界用例；依赖 CVE 与 License 检查 |
| 开源治理 | MIT、English-first README（30 秒跑起来 / 数据在哪 / 如何导出）、`SECURITY.md` 私报漏洞流程、`CONTRIBUTING.md`、`CODE_OF_CONDUCT.md`、Issue/PR 模板、Renovate/Dependabot、SBOM、示例数据脱敏、不提交真实证件/密钥 |
| **多语言** | 后端 `MessageSource` + Locale 解析，前端 react-i18next；语言包同源、key 一致性校验；英文默认与回退；详见 **3.9** |

### 3.9 前后端多语言（i18n）设计

> 本节为 V1.2 权威章节，覆盖并细化 2.5、3.6、4.x、5.3、6.x、7.x、8.4、9.2、11、12 中与 i18n 相关的条款；开发时按本节与「3.9.7 对既有章节的增量」合并执行。

#### 3.9.1 范围与分工

| 侧 | 负责渲染的内容 | 机制 |
| --- | --- | --- |
| **前端** | 页面文案、按钮、菜单、状态徽标、空态/错误态、表单校验提示、日期/数字格式、邮件预览（P1） | react-i18next + `Intl`，按用户语言渲染 |
| **后端** | 站内通知标题/正文、提醒内容、邮件模板（P1）、Webhook payload（P1）、CSV 导入模板说明与错误行原因、导出表头（可选）、字典/枚举/分类/内置模板名称、Bean Validation 提示、API 附带的本地化 `message` | Spring `MessageSource`，按接收者/操作者语言渲染 |
| **不翻译** | 业务枚举 code、状态机值、日期数值、人名快照、附件名、审计前后值、错误码 `code` | 保持机器可读，保证审计与数据可移植 |

**与 PRD 9.3 / 11.2 的关系**：PRD 要求「后端返回错误码而非中文提示、前端负责渲染文案」，本节**不推翻**该约束——API 仍以 `code + params` 为逻辑依据，前端仍按 `code` 渲染；新增的是「后端主动生成的文本内容也要按语言渲染」，以及可选的本地化 `message` 字段（Q17）。禁止任何一端硬编码中文或英文句子。

#### 3.9.2 语言与 Locale 解析

| 项 | 设计 |
| --- | --- |
| 支持语言 | `en`（默认 / 回退）、`zh-CN`（MVP）；架构预留第三语言（Q15） |
| 字段 | `app_user.locale`（个人偏好）、`workspace.locale`（空间默认语言，PRD 5.1 已有）；二者与时区 `timezone` 解耦，互不推断 |
| 请求链路优先级 | **① 用户个人 `locale` → ② Workspace `locale` → ③ `Accept-Language` → ④ `en`**；由 Security Filter 后、进入 Controller 前的 `LocaleResolver` 写入 `LocaleContextHolder`，与 `TenantContext` 同批清理（对 3.6 第 2 步的增量） |
| 白名单 | 只接受 `I18N_SUPPORTED_LOCALES` 中的值，其他一律回退 `en`；`locale` 参数不得用于拼接资源路径（防路径穿越，见 S-21） |
| **异步/定时任务** | 提醒扫描、通知生成、邮件发送不在请求线程内，**禁止依赖 `LocaleContextHolder`**；渲染服务显式接收 `recipient.locale`，按接收者逐个解析（负责人、备份负责人、关注人、确认人可能语言不同） |
| 语言切换 | 用户在设置页切换 → `PUT /api/v1/users/me/preferences` → 后端持久化 + 前端 localStorage；已生成的历史通知仍按 key 存储，展示时按当前语言渲染 |

#### 3.9.3 后端 i18n 架构

| 项 | 设计 | 依据 |
| --- | --- | --- |
| 机制 | Spring Boot 自动配置 `MessageSource`，classpath 根 `messages` 资源包；**必须存在默认 `messages.properties`（英文）**，否则不会自动配置；语言包 `messages_zh_CN.properties` 等 | Spring Boot 3.5 Internationalization 官方文档 |
| 配置（仅占位） | `spring.messages.basename`、`spring.messages.encoding=UTF-8`、`spring.messages.fallback-to-system-locale=false`（**禁止回退服务器系统语言/区域**，与「禁止服务器 OS 时区」同理）、`spring.messages.cache-duration` | 同上 + 3.8.4 配置规范 |
| 错误响应 | `{ "code": "...", "message": "...", "params": {...}, "data": ..., "traceId": "..." }`；`message` 按 Locale 由 `MessageSource` 解析；**前端与任何第三方不得用 `message` 做逻辑判断**，`code` 才是契约 | 7.1 / 7.3 / Q17 |
| 校验提示 | Bean Validation 的 `message` 用 `{validation.xxx}` key 由 `MessageSource` 解析，返回 `code + 字段名 + params` | 7.3 / S-05 |
| 字典与枚举 | 状态、分类、提醒类型、通知类型、内置模板名称只存 `i18n_key`；字典接口按 locale 返回 `{key, label}`；分类表 `item_category.i18n_key` 已满足 | 5.3 / PRD 9.3 |
| 通知与提醒 | `notification.payload_json` 存 `{i18nKey, params, ...}`，**不存渲染后的句子**；展示时按当前用户语言渲染；邮件/Webhook（P1）在发送时按接收者语言渲染，并把渲染结果写入 `reminder_log` 便于审计可读 | 6.1 / 5.3 / PRD 5.5 |
| 强制业务通知 | 不可退订，但仍需多语言（PRD 5.5 的退订规则与语言无关） | PRD 5.5 |
| CSV 与导出 | 导入模板说明、错误行报告（行号 + 本地化原因）按操作者 locale 渲染；**全量导出 CSV 表头默认使用稳定英文机器列名**（保证 PRD 13.1「可在新实例完整还原」），本地化表头作为可选开关（P1）并在导入端用列名映射表兼容 | 6.7 / PRD 13.1 |
| 日期数字本地化 | 时间点仍按 UTC 存储、按 Workspace 时区展示；`Locale` 只影响月份/星期名称、数字分组、复数规则，不改变 `date_format` 与 IANA 时区逻辑 | 5.2 / PRD 11.1 |
| 审计与语言解耦 | `ItemActivity.before_json / after_json` 存原始值与枚举 code，**不存翻译文本**；`actor_name_snapshot` 是人名文本，不翻译；历史记录不随语言切换而变化 | 5.3 / 6.4 / S-14 |

#### 3.9.4 前端 i18n 架构

| 项 | 设计 |
| --- | --- |
| 机制 | react-i18next（i18next 的 React 绑定），支持复数、插值、格式化、多翻译文件、`Trans` 组件与 TypeScript 类型 | 
| 语言包 | `en` / `zh-CN` 按命名空间拆分（`common` / `enum` / `error` / `notification` / `csv` / `validation`），按需懒加载；缺失 key 回退英文并记 warn |
| 语言来源 | 启动顺序：用户偏好（后端）→ localStorage → `navigator.language` → `en`；语言包与字典接口结果由 TanStack Query 缓存 |
| 错误码 | `code → i18n key` 映射表；后端 `message` 只作为兜底显示，不参与分支 |
| 日期数字 | `Intl.DateTimeFormat` / `Intl.NumberFormat`，同时传入 Workspace 时区与当前 locale；日期格式仍遵循 `date_format`（8.4） |
| 布局 | 弹性容器、不写死宽度、复数与插值规则完整、为德语/法语等长译文预留；不做 RTL（PRD 11.2），用逻辑属性预留（8.6） |
| 禁止 | 硬编码中文或英文句子、把用户可控内容当作 i18n key、接入第三方翻译托管/遥测服务（Locize 等不引入，符合无遥测与自托管原则） |

#### 3.9.5 语言包单一事实源与 key 规范（Q16 默认方案 A）

```
i18n/                              # 唯一事实源（随仓库版本化、英文优先）
├── en/
│   ├── common.json  enum.json  error.json
│   ├── notification.json  email.json  csv.json  validation.json
└── zh-CN/                         # 同结构、同 key 集合
scripts/
└── i18n-sync.mjs                  # 构建期/CI：生成后端 properties + 校验 key
```

| 规则 | 内容 |
| --- | --- |
| key 命名 | `<namespace>.<domain>.<semanticKey>`，如 `error.item.actionDeadlineBeforeExpiry`、`enum.status.pendingReview`、`notification.item.overdue`；全小写驼峰，禁止用译文当 key |
| 占位符 | 语言包统一用 `{{name}}` 命名占位符；生成后端 `messages*.properties` 时按参数顺序转换为 `{0}/{1}`；校验脚本检查各语言占位符集合一致（防插值错位） |
| 生成 | 构建期由脚本生成 `backend/src/main/resources/messages.properties`（英文默认，必须存在）与 `messages_zh_CN.properties`，前端直接 import JSON（Vite）；**不引入运行时服务**（C5） |
| 一致性校验 | CI 检查：各语言 key 集合完全一致、无空值、无硬编码中文、占位符一致、后端与前端 key 无孤儿；官方 `i18next-cli` 的 key 提取/locale 同步/类型生成能力可作为可选工具（P1），不接入其托管服务 |
| 缺失回退 | 任何缺失 key 一律回退 `en` 并输出 warn；**不允许出现空白文案或原始 key 直接展示给海外用户** |
| 新增语言 | 新增 `i18n/<locale>/` + 前端注册 + 生成 properties + 校验通过即可，**不改业务代码**；不做 RTL（PRD 11.2） |
| 方案 B（备选） | 后端 `messages*.properties` 与前端 JSON 各自维护，仅靠 CI 校验 key 一致；更简单但易漂移，需 Q16 明确选择 |

#### 3.9.6 API 契约增量（作为第 7 章的补充）

| 端点 / 结构 | 说明 |
| --- | --- |
| `GET /api/v1/i18n/dictionaries?locale=` | 状态/分类/提醒类型/通知类型/内置模板名称的 `{key, label}`；前端缓存，`locale` 白名单校验 |
| `GET /api/v1/i18n/{locale}`（方案 B 时启用） | 返回该语言全部命名空间文案；公开、可缓存、ETag；方案 A 下不需要 |
| `PUT /api/v1/users/me/preferences` | `locale`（+ 展示偏好），持久化到 `app_user.locale` |
| `GET /api/v1/users/me/preferences` | 返回当前语言、时区、日期格式、周起始日 |
| 错误响应 | `code` 不变；`message` 由 `MessageSource` 按 Locale 解析；`params` 供前端自行本地化（Q17） |
| 通知 payload | `{ "i18nKey": "notification.item.overdue", "params": { "itemTitle": "...", "days": 3 }, "occurredAt": "..." }`；不含渲染句子 |
| 导出 / 错误报告 | `Content-Disposition` 文件名含 locale；错误报告每行含 `rowNumber + errorCode + localizedReason` |

#### 3.9.7 对既有章节的增量（开发时合并执行）

| 章节 | 增量 |
| --- | --- |
| 4.1 技术栈 | 新增「后端 i18n：Spring Boot `MessageSource` + `messages*.properties`（UTF-8、英文默认包必须存在）」；「前端 i18n：react-i18next / i18next，多命名空间 JSON」 |
| 4.3 前端清单 | 新增「语言切换（用户设置 + 登录页）」与「缺失 key 回退提示（开发环境）」两个 P0 模块 |
| 4.5 目录 | 新增仓库根 `i18n/`（单一事实源）、`scripts/i18n-sync.mjs`；`backend/src/main/resources/i18n/` 存放生成的 `messages*.properties` |
| 4.6 配置 | 新增 `SPRING_MESSAGES_BASENAME` / `SPRING_MESSAGES_ENCODING=UTF-8` / `SPRING_MESSAGES_FALLBACK_TO_SYSTEM_LOCALE=false` / `I18N_DEFAULT_LOCALE=en` / `I18N_SUPPORTED_LOCALES=en,zh-CN`（全部为占位，本次不改配置） |
| 4.8 交付物 | 新增语言包 `i18n/en`、`i18n/zh-CN`、key 一致性校验脚本与 CI 检查、英文/中文界面截图 |
| 5.3 数据模型 | `app_user` 增 `locale`；`workspace.locale` 明确为「空间默认语言」；`notification.payload_json` 明确存 `i18nKey + params`；`reminder_log` 增 `rendered_content`（P1 出站渲染快照，便于审计） |
| 6.1 / 6.7 / 6.8 | 提醒按接收者 locale 渲染；CSV 错误报告按操作者 locale 渲染、导出默认稳定英文列名；登录成功后装载用户 `locale` 到会话 |
| 3.6 请求链路 | 第 2 步扩展为「认证 → Locale 解析 → workspace_id → 角色/部门 → TenantContext + LocaleContext」 |
| 9.2 安全 | 新增 **S-21 多语言内容一致性**（见下） |
| 11 计划 | 阶段 1 增加 i18n 骨架与语言包生成/校验；阶段 5 增加双语端到端与缺失 key 用例 |
| 12 风险 | 新增 R16–R18（见下） |

#### 3.9.8 验收清单（仅作为验收依据，本阶段不执行）

1. 切换 `en / zh-CN` 后：前端界面、站内通知、CSV 错误报告、字典名称、后端 `message` 全部同步变化；
2. 同一事项的多位接收者语言不同时，各自收到对应语言的通知（异步任务不串语言）；
3. 全量 CSV 导出仍可在新实例完整还原主数据（表头稳定英文列名）；
4. 缺失 key 回退英文且不出现空白/原始 key；
5. 新增一个第三语言只需加资源文件与注册、不改业务代码；
6. `ItemActivity` 历史记录不随语言切换变化；前后端 key 集合校验通过。

#### 3.9.9 主要风险（详见 12 章 R16–R18）

- 前后端语言包漂移（R16）→ 单一事实源 + CI 校验；
- 定时任务/异步通知无请求 Locale 上下文导致串语言（R17）→ 显式按接收者传参；
- 长译文破坏布局、RTL 需求后期出现（R18）→ 弹性布局、逻辑属性、PRD 明确不做 RTL。

---

## 4. 架构清单（重点）

### 4.1 技术栈清单

| 层次 | 组件 | 版本 / 坐标 | 依据与说明 |
| --- | --- | --- | --- |
| **参考框架** | **JHipster（仅参考）** | 官网 / `jhipster/generator-jhipster`，**Apache-2.0** | 海外 Spring Boot + React 全栈工程实践与开源治理参考；不使用生成器、不引入运行时依赖（3.8） |
| 运行时 | OpenJDK | **21.0.2** | C1/C6；JHipster CI 亦验证 Java 21 |
| 构建 | Maven | **3.9.16** | C7；Spring Boot 3.5 官方要求 Maven ≥ 3.6.3 |
| 本地仓库 | Maven local repo | `D:\maven-lib-ali` | C8；使用 Maven 自带 `conf/settings.xml`，不改配置、不假定 `~/.m2` |
| 后端框架 | Spring Boot | **3.5.x（3.5.16 稳定线）** | 官方 3.5 系统要求：Java 17 起、兼容至 Java 25；Maven ≥ 3.6.3 |
| 后端基础 | Spring Framework 6.2.x / Spring Security 6.x / Spring Session | 由 Boot BOM 管理 | 随 Boot 3.5 BOM 对齐 |
| 模块边界 | ArchUnit（测试范围） / Spring Modulith 2.1.1（仅规范参考） | 开发阶段锁定 | Q13 默认；不引入运行时中间件 |
| **数据访问（方案 A 默认）** | **MyBatis 官方 `org.mybatis.spring.boot:mybatis-spring-boot-starter`** | **3.0.x** | 官方文档：3.0 对应 MyBatis-Spring 3.0、Spring Boot **3.2–3.5**、Java 17+，与 JDK 21 / Boot 3.5 匹配；国际社区维护，替代国内 MyBatis-Plus |
| 数据访问（方案 B 备选） | MyBatis-Plus `mybatis-plus-spring-boot3-starter` | 3.5.18 | 仅当 Q11 选「保留国内 ORM」时启用；官方文档区分 Boot2/3/4 starter |
| 数据库 | MySQL | **8.0.x / 8.4 LTS（Q1 确认小版本）** | C2；InnoDB + `utf8mb4` |
| JDBC 驱动 | MySQL Connector/J | 8.x（由 Boot BOM 管理或显式对齐） | 连接参数固定 UTC（见 5.2） |
| 迁移 | Flyway | Boot 3.5 BOM 管理版本 | 版本化 DDL，MySQL 方言 |
| 缓存/协调 | Redis **7.x** + `spring-boot-starter-data-redis`（Lettuce 默认） | — | 官方：Boot 自动配置 Lettuce/Jedis、`StringRedisTemplate`、`spring.data.redis.*` |
| 定时任务 | `@Scheduled` + `ThreadPoolTaskScheduler` | Spring Boot 3.5 内置 | 官方 Task Execution and Scheduling；不引入 Quartz |
| 会话 | Spring Session (Redis) | 由 Boot BOM 管理 | Q4 默认 |
| **安全** | Spring Security `DelegatingPasswordEncoder` + `Argon2PasswordEncoder`（需 BouncyCastle） | 由 Boot BOM 管理 | OWASP 首选 Argon2id；官方文档确认 Argon2 / bcrypt / scrypt / PBKDF2 编码器与升级机制 |
| **安全基线** | OWASP ASVS **5.0.0** L1（+ L2 关键项）、Cheat Sheet Series、Top 10 | — | 第 9 章需求来源；ASVS 需求编号格式 `v5.0.0-<章节>.<小节>.<条目>` |
| API 契约 | springdoc-openapi 2.x + OpenAPI 3 | 与 Boot 3.5 对齐后锁定 | 生成前端 TS 类型 |
| 文件/CSV | 本地磁盘 + Commons CSV（或等价流式解析） | 轻量库 | C5 |
| 可观测 | Spring Boot Actuator + Micrometer + 结构化日志 | Boot 内置 | 不部署 Prometheus/ELK |
| 前端运行时 | Node.js LTS（20/22，待确认） | 与 Vite 版本对齐 | 环境未指定 |
| 前端框架 | **React 19 + TypeScript 5.x + Vite** | React 官方当前 v19.x 版本线 | 替换 PRD 的 Vue 3 |
| 前端路由/数据 | React Router 7、TanStack Query 5、Axios/fetch 封装 | 服务端状态 / 浏览器端（B 端）本地状态分离 | 替代 Pinia |
| **前端 UI（默认 A）** | **shadcn/ui（MIT）+ Tailwind CSS + Radix UI + Lucide + TanStack Table** | shadcn/ui 仓库 `LICENSE.md` 已核实为 **MIT** | 源码可复制到自有仓库、可访问组件、海外开源生态主流；视觉规范见 8.6 |
| 前端 UI（备选 B） | MUI（Material UI，v9.x） | 官网：开源 React 组件库、实现 Material Design、2500+ 贡献者；**License 需开发前复核** | 若 Q10 选 Material 风格 |
| 前端日期 | **优先浏览器原生 `Intl.DateTimeFormat`（IANA 时区，零依赖）**；如需计算/日期选择器，`date-fns` + `@date-fns/tz` 或 Luxon（国际项目） | 相关 License 开发前复核 | 替换 dayjs（国内项目）；后端才是日期计算主入口 |
| **后端 i18n** | **Spring Boot `MessageSource` + `messages.properties` / `messages_zh_CN.properties`** | Boot 3.5 自动配置 | 官方文档：classpath 根 `messages` 资源包，默认英文包必须存在，否则不自动配置；`spring.messages.fallback-to-system-locale=false`；见 3.9 |
| 前端 i18n | react-i18next / i18next（en 默认 / zh-CN，多命名空间 JSON） | 国际项目 | 复数、插值、`Trans`、TypeScript；与后端 `code + params` 配合；语言包同源（3.9.5） |
| i18n 工程化 | 仓库根 `i18n/` 单一事实源 + 构建期生成脚本 + key 一致性校验 | Q16 方案 A 默认 | 不引入第三方翻译托管服务、不引入运行时中间件 |
| 前端测试 | Vitest / Playwright（P1） | 仅工具清单，本阶段不执行测试 | — |
| 无障碍 | WCAG 2.2 AA | W3C 标准 | 8.6 |

> 说明：Spring Boot 官方当前最新稳定线为 4.1.x（Java 17 起，兼容 JDK 21），但 4.x 的第三方生态（MyBatis 官方 starter、springdoc 等）适配需额外验证；本项目选 3.5.x 以匹配 PRD「Spring Boot 3」与 JDK 21。此选择为 A11，可在确认后调整。

### 4.2 后端模块清单

见 3.4（14 个业务/平台模块）。每个模块固定四层目录：`interfaces`、`application`、`domain`、`infrastructure`，公共能力集中在 `common` / `platform`；边界规则见 3.8.4。

### 4.3 前端模块与页面清单

| 分组 | 页面 / 模块 | 优先级 |
| --- | --- | --- |
| 认证 | 登录、密码重置、会话过期提示 | P0 |
| 空间 | 空间创建向导、空间设置（时区/语言/日期格式/周起始日）、成员管理、部门管理 | P0 |
| 事项 | 事项列表（筛选/排序/搜索）、分区表单创建编辑、事项详情（时间轴 + 附件 + 责任关系）、6 个内置模板选择 | P0 |
| 处理 | 开始处理、更新进展、提交完成、确认/退回、延期申请（P1） | P0 / P1 |
| 周期 | 模板列表、实例列表、下钻单期、Skip、暂停/恢复 | P0 |
| 提醒 | 提醒规则配置、通知中心、未读计数、发送失败原因展示 | P0 |
| 看板 | 工作台统计卡片、待办、我的视图、部门视图 | P0 |
| 数据 | CSV 导入（错误行报告下载）、单事项/部门/全量导出 | P0 |
| 移交 | 单条移交、批量移交与接管确认（P1） | P0 / P1 |
| 移动 Web | 响应式布局、卡片式列表、触控友好表单、底部导航 | P0（适配）/ P1（PWA） |
| 设计系统 | design tokens（CSS 变量）、状态徽标、空态/错误态、组件文档 | P0 |
| 公共 | i18n、错误码映射、权限路由守卫、日期时区工具、统一请求层 | P0 |

### 4.4 中间件 / 基础设施清单

| 组件 | 用途 | 必需 | 备注 |
| --- | --- | --- | --- |
| MySQL 8 | 业务主库、提醒计划、通知、审计 | 是 | 唯一真相源；命名卷持久化 |
| Redis 7 | 会话、分布式锁、幂等短窗口、热点缓存、失败锁定计数 | 是 | 可丢失、可降级 |
| 本地磁盘 | 附件二进制 | 是 | 非 Web 根目录，随容器卷持久化 |
| Nginx | 前端静态资源 + API 反向代理 + HTTPS 终止 + 安全响应头 | 建议 | 本地开发可用 Vite 代理替代 |
| Docker Compose | 编排与一键启动 | 是（部署） | 本次不创建文件 |
| Flyway | 版本化迁移 | 是（库内） | 非独立服务 |
| GitHub Actions（可选） | CI：构建、测试、依赖/许可证检查、CVE 扫描 | 建议（P1） | 平台服务，非运行时中间件 |

**明确不引入清单（C5 / C10）**：消息队列（Kafka/RabbitMQ/RocketMQ）、Elasticsearch、MinIO/S3（P1 再评估）、注册中心 / 配置中心 / 网关、Quartz / XXL-Job、Prometheus + Grafana + ELK 成套观测、微服务拆分、原生移动 App、SSO 身份服务（P1 预留接口）、第二套前端工程、**国内脚手架与国内组件库 / CDN / 字体 / 图标 / 统计 / 遥测服务**。

### 4.5 工程目录结构清单（规划，本次不创建）

```
duetrack/
├── backend/
│   ├── pom.xml                        # 单模块 Maven，Spring Boot 3.5 parent / BOM
│   └── src/main/
│       ├── java/com/duetrack/
│       │   ├── DueTrackApplication.java
│       │   ├── common/                # 响应体、错误码、i18n、时间、审计、租户上下文
│       │   ├── platform/              # Security、Redis、MyBatis 拦截器、Scheduler、Flyway、Actuator 装配
│       │   ├── workspace/  department/  member/  auth/
│       │   ├── item/  recurrence/  reminder/  notification/
│       │   ├── activity/  handover/  extension/  attachment/
│       │   └── io/  report/
│       └── resources/
│           ├── application.yml        # 仅占位配置，值全部来自环境变量
│           ├── db/migration/          # Flyway V1__init.sql ...
│           └── i18n/                  # 错误码文案资源（en / zh-CN）
├── frontend/
│   ├── package.json  vite.config.ts  tsconfig.json  tailwind.config.ts
│   └── src/
│       ├── app/        # 路由、Provider、权限守卫
│       ├── api/        # OpenAPI 生成的类型 + 请求封装
│       ├── features/   # 按业务域分组的页面与组件
│       ├── components/ # 通用组件（桌面表格 / 移动卡片 / 状态徽标）
│       ├── styles/     # design tokens（颜色/间距/字号/状态色）
│       ├── locales/    # en / zh-CN
│       └── lib/        # Intl 时区格式化、错误码映射、常量
├── docs/               # PRD、本 SDD、部署 / 隐私 / API / 设计系统文档
├── deploy/             # docker-compose.yml、nginx.conf、Dockerfile（待开发阶段）
├── SECURITY.md  CONTRIBUTING.md  CODE_OF_CONDUCT.md  LICENSE  README.md  README_zh.md
└── demo/               # 静态 UI 演示（P1）
```

### 4.6 配置项清单（占位，本次不新增/不修改任何配置）

| 配置键（环境变量） | 用途 | 备注 |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | 环境切换 | dev / test / prod |
| `MYSQL_HOST` / `MYSQL_PORT` / `MYSQL_DB` / `MYSQL_USER` / `MYSQL_PASSWORD` | 数据源 | **不写真实值、本次不连接**；禁止修改已有数据库连接配置 |
| `MYSQL_JDBC_PARAMS` | 固定 UTC 与时区参数 | 见 5.2 |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` / `REDIS_DATABASE` | Redis 连接 | 同上 |
| `APP_SESSION_TIMEOUT` / `APP_CSRF_ENABLED` / `APP_COOKIE_SAMESITE` | 会话与 CSRF | Q4 默认方案 |
| `APP_PASSWORD_ENCODER` / `APP_ARGON2_*` | 密码编码器与 Argon2id 参数 | 默认 `argon2`，参数按目标机压测（9.2 S-01） |
| `APP_RATE_LIMIT_*` | 登录 / 导入 / 导出限流阈值 | Redis 计数（9.2 S-10） |
| `STORAGE_PATH` / `MAX_UPLOAD_SIZE` / `ALLOWED_MIME_TYPES` | 附件 | 本地磁盘、白名单 |
| `WORKSPACE_DEFAULT_TIMEZONE` | 默认时区 | PRD 10.3 |
| `REMINDER_SCAN_CRON` / `REMINDER_LOCK_TTL` | 提醒扫描与锁 | 见 6.1 |
| `APP_CORS_ALLOWED_ORIGINS` / `APP_SWAGGER_ENABLED` | CORS 白名单 / 生产关闭 API 文档 | 9.2 S-09 / S-12 |
| `SMTP_*` / `WEBHOOK_*` | P1 通道 | 默认关闭 |
| `I18N_DEFAULT_LOCALE` / `I18N_SUPPORTED_LOCALES` | 默认语言 / 允许语言白名单 | `en` / `en,zh-CN`；其他值一律回退 `en`（3.9.2） |
| `SPRING_MESSAGES_BASENAME` / `SPRING_MESSAGES_ENCODING` / `SPRING_MESSAGES_FALLBACK_TO_SYSTEM_LOCALE` | 后端语言包位置 / 编码 / 禁止回退系统区域 | `messages` / `UTF-8` / `false`；仅占位，本次不改配置（3.9.3） |
| `JAVA_HOME` / `M2_HOME` / MAVEN_OPTS | 本机工具链 | 指向 10.1 指定路径，命令行显式传入，不改系统配置 |

### 4.7 依赖与 BOM 清单（开发阶段锁定）

- 父 POM / BOM：`spring-boot-dependencies:3.5.x`，统一管 Spring Framework、Security、Session、Jackson、Validation、Actuator、Micrometer、Flyway、Lettuce、Connector/J；
- 显式版本需评审：`mybatis-spring-boot-starter:3.0.x`（方案 A）、`springdoc-openapi-starter-webmvc-ui:2.x`、BouncyCastle（Argon2 所需）、Commons CSV、MapStruct、ArchUnit（test）、Lombok（可选）；
- 前端依赖由 `package.json` 锁版本并提交 lockfile；第三方组件 License 需与 MIT 兼容，逐项复核（shadcn/ui 已核实 MIT；MUI、date-fns / Luxon 待复核）；
- **禁止**：GPL/AGPL 等与 MIT 分发冲突的依赖、国内 CDN 引用、内置遥测 SDK；
- **构建约定**：使用 C6/C7 指定 JDK 与 Maven，Maven 读取其自身 `conf/settings.xml`，依赖解析到 `D:\maven-lib-ali`；不得依赖 `~/.m2/repository`；本阶段不执行任何构建命令。

### 4.8 交付物清单（PRD 17 章，按新栈与 C10 修订）

| 交付物 | 变化 |
| --- | --- |
| 前后端源码 + 工程文件 | 前端 React 替换 Vue；后端按 3.8 分层规范 |
| `docs/DueTrack-SDD-v1.0.md`（内容 V1.1） | 本文档（本阶段唯一交付物） |
| MySQL 8 schema + Flyway 迁移脚本 | 替代「SQLite / PostgreSQL 通用脚本」 |
| REST API 契约（OpenAPI 3） | 不变 |
| `docker-compose.yml` / `Dockerfile` / `nginx.conf` | 增加 MySQL 8 + Redis 服务、安全响应头 |
| `README.md`（英文首屏）/ `README_zh.md` / `deployment.md` / `privacy.md` | 英文优先；运行方式含 MySQL/Redis |
| **`SECURITY.md` / `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / Issue & PR 模板 / MIT** | 按 JHipster 治理实践补齐（F-23） |
| **UI 设计 token 与组件文档 / 英文界面截图** | 8.6 落地（F-24） |
| 依赖许可证清单 / SBOM / 脱敏示例数据 | 9.2 S-11 / S-19 |
| **语言包与校验** | 新增 `i18n/en`、`i18n/zh-CN`、`scripts/i18n-sync.mjs`（生成后端 properties + key/占位符一致性校验）、英文与中文界面截图（3.9.5 / F-26） |
| 静态 Demo 站 | 降级 P1 |

---

## 5. 数据设计（MySQL 8）

### 5.1 存储策略

- 引擎 `InnoDB`，字符集 `utf8mb4` + `utf8mb4_0900_ai_ci`（MySQL 8 默认排序规则，兼容多语言）；
- 主键统一 `BIGINT` 分布式 ID：**自实现轻量雪花 ID 或国际 ULID/UUIDv7 库**（方案 A 不再使用 MyBatis-Plus `ASSIGN_ID`），避免自增在导入/迁移时冲突；
- 逻辑删除仅用于配置类数据；业务事项按状态机取消/归档，不物理删除（PRD 7.6）；
- 所有业务表含 `workspace_id`、`created_at`、`updated_at`；关键写操作另写 `ItemActivity`；
- 附件二进制不入库，只存 `storage_key`。

### 5.2 时间与时区方案（关键）

| 语义 | 字段类型 | 值 | 说明 |
| --- | --- | --- | --- |
| 业务日期（生效日、到期日、行动截止日、执行日） | `DATE` | `2027-04-01` | 无时区，按 Workspace 时区解释；到期时点展开为当日 `23:59:59`（PRD 7.7） |
| 时间点（提醒计划时间、发送时间、创建/更新/完成时间） | `DATETIME(3)` | UTC | 统一 `Instant` → UTC `LocalDateTime` 写入，避免 `TIMESTAMP` 随会话时区隐式转换 |
| Workspace 时区 | `VARCHAR(64)` | `America/New_York` 等 IANA 名 | 不使用固定偏移，正确处理夏令时 |
| 日期格式 / 周起始日 | 配置字段 | `MM/DD/YYYY` 等 / Monday | 仅影响展示 |

实现约定：

1. JDBC 连接固定 UTC（连接参数显式声明，禁止依赖服务器 OS 时区），JVM 默认时区不参与业务计算；
2. `TimeZoneService` 是唯一转换入口：`DATE + Workspace TZ` → `Instant`；`Instant` → `Workspace TZ` 展示；
3. 提醒 `planned_at` 存 UTC，扫描按 UTC 窗口查询，发送前按 Workspace 时区判断业务日；
4. Workspace 时区变更：提供「按新时区重算未发送提醒」确认操作，旧计划 `Superseded`；
5. **验证项**：MySQL 官方文档页本次访问超时，`TIMESTAMP`/`DATETIME` 与 Connector/J 时区参数的行为需在开发启动前用最小样例验证一次（不连现有业务库、不修改数据库配置），并把结论写回本文档。

### 5.3 表清单（PRD 8.1 → MySQL 表名）

| 表名 | 用途 | 关键字段 | 租户列 |
| --- | --- | --- | --- |
| `workspace` | 企业/独立部门容器 | name, timezone, locale, date_format, week_start, default_reminder_rule, status | 自身 |
| `department` | 部门 | name, manager_user_id, default_reviewer_id, default_reminder_rule, status | workspace_id |
| `app_user` | 用户账号 | email(唯一), password_hash, display_name, status, deleted_at | 全局 |
| `workspace_member` | 成员与角色 | user_id, department_id, role, status | workspace_id |
| `item_category` | 分类 | name, i18n_key, sort | workspace_id |
| `due_item` | 事项主记录 | title, category_id, dept_id, owner_user_id, backup_owner_user_id, reviewer_user_id, status, valid_from(DATE), expiry_date(DATE), action_deadline(DATE), notice_period_days, auto_renew, location_id(预留), recurrence_template_id, predecessor_item_id(延续关系), cancelled_reason | workspace_id |
| `due_item_watcher` | 关注人（多对多） | item_id, user_id | workspace_id |
| `due_item_tag` / `tag` | 标签 | name, item_id | workspace_id |
| `recurrence_template` | 周期模板 | rrule, default_owner_user_id, default_reviewer_id, next_generate_at(UTC), status | workspace_id |
| `due_item_occurrence` | 周期实例 | template_id, item_id, period_key, due_date(DATE), status, completed_at(UTC), skipped_reason | workspace_id |
| `reminder_rule` | 提醒规则 | scope(item/template), offsets_json, targets_json, overdue_repeat_days, channel | workspace_id |
| `reminder_plan` | 提醒计划（显式建表便于重算） | item_id, occurrence_id, rule_id, planned_at(UTC), targets_json, status(Planned/Sent/Failed/Retried/Skipped/Superseded), idempotency_key | workspace_id |
| `reminder_log` | 发送结果 | plan_id, item_id, occurrence_id, rule_id, planned_at, sent_at, channel, result, error_code, error_msg | workspace_id |
| `item_attachment` | 附件元数据 | item_id, file_name, mime, size, storage_key, sha256, uploaded_by, uploaded_at | workspace_id |
| `item_activity` | 操作历史 | item_id, actor_user_id, actor_name_snapshot, action, before_json, after_json, remark, created_at | workspace_id |
| `notification` | 站内通知 | user_id, type, payload_json, read_at, created_at | workspace_id |
| `handover_record` | 移交记录 | from_user_id, to_user_id, reason, notified, confirmed_at, created_at, item_count | workspace_id |
| `handover_item` | 移交明细 | handover_id, item_id | workspace_id |
| `extension_request` | 延期申请（P1 启用） | item_id, old_deadline, new_deadline, reason, requester_user_id, approver_user_id, status, decided_at | workspace_id |
| `location` | 地点（P1 启用，P0 预留 ID） | name, country, state, address | workspace_id |
| `external_contact` | 外部联系人（P1 启用） | name, email, workspace_id | workspace_id |
| `import_task` / `export_task` | CSV 任务状态与错误报告路径 | file_name, status, total, success, failed, report_key, created_at | workspace_id |
| `audit_log` | 安全审计（登录、权限拒绝、配置变更） | actor_user_id, action, ip, user_agent, detail_json, created_at | workspace_id |

> 表数量为设计规划，非建库脚本；**本阶段不创建、不连接、不操作数据库**。

### 5.4 索引与唯一约束清单

| 对象 | 约束 / 索引 | 目的 |
| --- | --- | --- |
| `due_item` | `idx_ws_dept_status_deadline(workspace_id, dept_id, status, action_deadline)` | 列表与逾期扫描主路径（PRD 8.3） |
| `due_item` | `idx_ws_owner_status(workspace_id, owner_user_id, status)` | 我的视图 |
| `due_item` | `idx_ws_expiry(workspace_id, expiry_date)` | 到期筛选 |
| `due_item` | `idx_ws_category / idx_ws_updated` | 分类筛选、导出增量 |
| `reminder_plan` | `uk_idempotency_key(idempotency_key)` **唯一** | 提醒幂等最终防线 |
| `reminder_plan` | `idx_status_planned(status, planned_at)` | 定时扫描窗口 |
| `reminder_log` | `idx_item_planned(item_id, planned_at)` | 详情时间轴 |
| `due_item_occurrence` | `uk_template_period(template_id, period_key)` **唯一** | 防重复生成实例 |
| `workspace_member` | `uk_ws_user(workspace_id, user_id)` **唯一** | 防重复成员 |
| `app_user` | `uk_email(email)` 唯一（删除账号后置空/脱敏） | 登录唯一性 + GDPR 口径 |
| 通用 | 所有业务表 `idx_ws(workspace_id)` | 租户过滤 |

### 5.5 多租户隔离实现

1. `TenantContext` 由认证过滤器写入，只取自会话中的成员关系，**不接受前端传入 `workspace_id`**；
2. **方案 A**：自实现 MyBatis `Interceptor` 租户拦截器，对所有业务表 SQL 追加 `workspace_id = ?`，并在 Mapper 参数里显式带 `workspaceId`（双保险）；**方案 B**：MyBatis-Plus 内置租户插件；
3. Application 层对跨部门/跨空间操作做角色矩阵断言（Admin / Manager / Member / Viewer × Workspace / Department / Self，PRD 6.3）；
4. 附件下载、CSV 导出、通知查询、统计看板全部走同一租户上下文；
5. 集成用例需覆盖「不同部门成员无法越权查看或下载对方附件」（PRD 13.1，本阶段仅列为验收依据）。

### 5.6 迁移与备份

- Flyway `V1__init.sql` → `Vn__*.sql` 单向递增，禁止修改已发布脚本；
- 备份：MySQL `mysqldump`（或卷快照）+ 附件卷 + 配置文件；升级前先备份再执行迁移；
- 数据带走：全量 CSV 导出作为「不被锁定」的产品级保障（PRD 1.2）；
- 恢复演练与升级文档写入 `docs/deployment.md`（开发阶段交付）。

### 5.7 Redis 数据设计

| Key 模式 | 类型 | TTL | 用途 | 失效/降级 |
| --- | --- | --- | --- | --- |
| `dt:sess:{sessionId}` | Hash/String | 会话超时（滑动） | Spring Session | Redis 不可用 → 登录不可用，需明确告警（非静默） |
| `dt:lock:reminder-scan` | String（SET NX PX） | 锁 TTL（略大于单轮扫描时长） | 定时任务单点 | 抢锁失败 → 本轮跳过并记录；MySQL 唯一键兜底 |
| `dt:lock:occurrence-gen:{templateId}` | String | 短 TTL | 实例生成防并发 | 同上 |
| `dt:idem:reminder:{idempotencyKey}` | String（SET NX EX） | 与提醒窗口一致 | 发送前短窗口抢占 | 不替代 MySQL 唯一索引 |
| `dt:ws:{workspaceId}:config` | Hash | 10–30 min | 时区/语言/日期格式/默认规则 | 配置变更主动删除 |
| `dt:ws:{workspaceId}:dict` | Hash | 30 min | 分类、枚举、i18n 字典 | 字典变更主动删除 |
| `dt:user:{userId}:unread` | String | 5 min | 未读计数 | 读写通知时失效 |
| `dt:dash:{workspaceId}:{scope}` | String(JSON) | 1–5 min | 看板统计 | 事项状态/日期变更主动删除 |
| `dt:auth:fail:{emailHash}` | String | 锁定窗口 | 登录失败计数 | 成功登录清零 |
| `dt:rate:{scope}:{key}` | String | 限流窗口 | 登录/导出/导入限流 | 到期自动失效 |
| `dt:io:task:{taskId}` | Hash | 24 h | 导入/导出任务进度 | 任务结束写终态 |

**原则**：缓存一律可重建；任何业务状态判定的最终依据都是 MySQL；Redis 里不存附件、不存凭证、不存审计结论；缓存与事务顺序采用「先落库、后删缓存」。

---

## 6. 关键流程设计

### 6.1 提醒生成与发送（核心）

```mermaid
sequenceDiagram
  participant S as Scheduler(@Scheduled 5min)
  participant L as Redis 分布式锁
  participant DB as MySQL 8
  participant N as 站内通知
  participant U as 用户/通知中心
  S->>L: SET NX PX dt:lock:reminder-scan
  alt 抢锁成功
    S->>DB: 查询 status=Planned 且 planned_at 在窗口内
    S->>DB: 幂等键插入 reminder_plan(uk_idempotency_key)
    alt 唯一键冲突
      DB-->>S: 跳过（已计划/已发送）
    else 插入成功
      S->>N: 生成 notification（负责人/备份/关注人/确认人）
      S->>DB: 写 reminder_log(success/failed + error_msg)
      S->>DB: 更新 reminder_plan.status / item 派生标记
      S->>U: 通知中心可见（含发送失败原因）
    end
    S->>L: DEL（带 owner 校验）
  else 抢锁失败
    S->>DB: 记录本轮跳过原因（告警日志）
  end
```

要点：

- 唯一键 `item_id + occurrence_id + rule_id + planned_at` 与 `reminder_plan.uk_idempotency_key` 一致；
- 计划状态机 `Planned → Sent → Failed → Retried → Skipped`，另有 `Superseded`（重算作废）；
- 逾期重复提醒按 `overdue_repeat_days` 生成新的 `planned_at`，因此天然不重复；
- 事项完成/取消 → 批量把未发送计划置 `Skipped`；
- 失败重试有上限与退避，失败原因必须写入 `ReminderLog` 并在通知中心可见；
- 单实例也能正确工作，多实例靠 Redis 锁；Redis 不可用时跳过本轮而非乱发。

### 6.2 日期 / 负责人变更重算

`保存原值快照 → 校验（含缩短到过去日期的确认提示）→ 写 ItemActivity(前后值 + 操作人 + 原因) → 事务内：旧 Planned 计划置 Superseded → 按新日期/负责人重算计划 → 删相关 Redis 缓存 → 若新截止日已过，立即生成一次「已逾期」通知`。缩短到过去日期时按 PRD 7.1 触发确认。

### 6.3 周期实例滚动生成

- 模板保存简化 RRULE（每天/每周/每月/每季度/每年 + 自定义子集），只滚动生成 1–2 期，不预生成未来几十年（PRD 4.5）；
- 完成当期 → 事务内：写实例终态 → 计算下一 `period_key` → `uk_template_period` 防重 → 生成下一实例（继承模板默认值，允许单独覆盖负责人/日期）→ 生成对应提醒计划；
- Skip 必填原因；暂停模板不再生成新实例，历史实例保留；
- 模板修改不影响已生成实例。

### 6.4 状态机与处理闭环

- 领域层集中实现状态流转白名单，非法流转抛业务错误码；
- 提交完成要求说明 + 凭证附件（可按模板配置是否必需）；确认人可确认或退回（退回必填原因）；
- 每次操作写 `ItemActivity`（前后值快照 + `actor_name_snapshot` 文本，满足账号删除后审计可读）；
- `Overdue / Due Soon / Unassigned` 为查询时派生标记，不落状态字段；工作台置顶与红色标记由该派生值驱动。

### 6.5 责任移交

单条（P0）：校验目标成员属于同一 Workspace → 事务内更新 owner → 写 `handover_record` + `handover_item` → 写 ItemActivity → 生成「责任移交」通知 → 重算提醒对象 → 失效缓存。批量（P1）在此基础上加分批事务与接管确认；拒绝接管 → `Unassigned` + 告警。历史处理记录完整保留。

### 6.6 附件上传 / 下载

- 上传：MIME 白名单 + 魔数校验 + 大小上限 → 生成随机 `storage_key`（禁止使用原始文件名拼路径）→ 写本地磁盘（非 Web 根）→ 写 `item_attachment` 元数据 + `ItemActivity`；
- 下载：`GET /api/v1/attachments/{id}` → 重新认证 + 租户/部门/授权校验 → 流式读取并设置 `Content-Disposition` / `X-Content-Type-Options: nosniff`，不做静态直链（D10）；
- 备份包含附件卷；全量 CSV 导出不含附件二进制（PRD 5.9）。

### 6.7 CSV 导入 / 导出

- 导入：流式解析 → 逐行校验（日期格式、必填、负责人邮箱存在、部门存在）→ 分批事务写入 → 生成错误报告（行号 + 原因，可下载）→ `import_task` 记录状态；
- 导出：按租户/部门/单事项三种范围，流式生成 CSV，主数据 + 状态 + 负责人 + 日期 + 最近处理结论；大结果集不整表载入内存；**导出单元格防 CSV 公式注入**（以 `= + - @` 开头的文本加前缀转义）；
- 所有导入导出同样受角色与租户约束，Viewer 导出开关 P1。

### 6.8 登录与会话（Q4 默认）

`Spring Security 表单/JSON 登录 → DelegatingPasswordEncoder（默认 Argon2id）校验 → 失败计数(Redis) 与锁定/退避 → 成功写 Spring Session(Redis) + 会话固定防护 → HttpOnly + Secure + SameSite Cookie → CSRF Token 下发 → 每次请求装载 TenantContext → 会话超时/管理员重置密码`。密码编码格式 `{id}encodedPassword` 支持未来平滑升级；OIDC/OAuth2（Azure AD / Okta）在 P1 通过 `AuthenticationProvider` 扩展点接入。详见 9.2 S-01/S-02。

---

## 7. API 契约设计

### 7.1 通用约定

- 前缀 `/api/v1`，REST + JSON，分页统一 `page / size / sort`，时间字段统一 ISO-8601 UTC 或 `YYYY-MM-DD`（业务日期）；
- 统一响应：`{ "code": "OK|ERR_*", "message": "...", "params": {}, "data": {}, "traceId": "..." }`；HTTP 状态码表达传输层结果，业务错误用 `code`；
- 所有写接口要求 CSRF Token（Session 方案）、幂等键（提醒/移交/导入类）、服务端参数校验；
- OpenAPI 3 文件为契约源，前端用其生成 TS 类型；后端返回码不返回中文文案（PRD 9.3 / 11.2）。

### 7.2 接口分组清单

> **实现为准**：下表已按仓库内 `duetrack-web` 的 Controller 实际路径回写（2026-11）。代码与本表冲突时以代码为准，改代码时同步改本节。

| 分组 | 实际端点 | 说明 |
| --- | --- | --- |
| auth | `GET /auth/csrf`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/password/reset` | 公开重置：凭 `password_reset_token`（V11）一次性令牌设新密码，60 分钟有效 |
| workspaces | `GET /workspaces`, `POST /workspaces/{id}/switch` | 我的空间列表与切换；选择结果存 session，`Actor` 每请求解析，非活跃成员关系不可选 |
| account | `GET /account`, `PUT /account`, `PUT /account/password`, `GET /me/permissions` | 个人资料、语言、改密、权限集合 |
| dictionaries | `GET /dictionaries` | 一次返回状态/风险/分类/部门/用户/标签/地点/联系人/模板 |
| dashboard | `GET /dashboard` | 统计 + 待办 + 分布 + 未读通知 |
| my-work | `GET /my-work?relation=owner\|reviewer\|watcher\|pending` | 我的视图 |
| items | `GET /items`（`page/size/sort/query/status/risk/categoryId/departmentId/ownerId/locationId/excludeArchived`）、`POST /items`、`GET/PUT /items/{id}`、`DELETE /items/{id}` | 列表与主数据 |
| item-process | `POST /items/{id}/transition`（`activate/start/submit/confirm/reject/complete/cancel/archive/restore`）+ `GET /items/{id}/activities` | 统一状态迁移，不再分散为多个动词端点 |
| item-trash | `GET /items/trash`, `POST /items/{id}/recover`, `DELETE /items/{id}/purge` | 回收站 |
| attachments | `POST /items/{id}/attachments`, `GET /attachments/{id}/download`, `GET /attachments/{id}/preview`, `DELETE /attachments/{id}` | 上传与鉴权下载 |
| recurrence | `GET /recurring/templates`, `POST /recurring/templates`, `PUT /recurring/templates/{id}`, `GET /recurring/occurrences` | 周期模板与实例 |
| reminders | `GET/POST/PUT/DELETE /reminder-rules`, `GET /reminder-plans?itemId=`, `POST /reminder-plans/rebuild`, `GET /reminder-logs` | 规则、计划、失败可见 |
| notifications | `GET /notifications`（含 `unread` 计数）、`POST /notifications/{id}/read`, `POST /notifications/read-all` | 无独立 unread-count 端点 |
| org | `GET/POST/PUT /departments`, `GET/POST/PUT/DELETE /members`, `POST /members/{userId}/invite-link`, `GET/POST/PUT /users`, `POST /users/{id}/password`, `POST /users/{id}/reset-link`, `GET /users/{id}/items` | 组织与账号；邀请链接复用 `password_reset_token`，兑换后账号与成员关系自动置 ACTIVE |
| roles | `GET /roles`, `GET/POST/PUT/DELETE /roles`, `PUT /roles/{id}/permissions`, `GET /permissions` | 内置 + 自定义角色 |
| handovers | `GET/POST /handovers`, `GET /handovers/{id}/items` | 移交 |
| extensions | `GET/POST /extensions`, `POST /extensions/{id}/decide` | 延期（权限码 `extension:*`，见 `V9` 迁移） |
| io | `POST /items/import`, `GET /import/tasks`, `GET /items/export`, `GET /export/tasks` | CSV 导入导出与任务历史 |
| reports | `GET /reports/departments`, `GET /reports/overview?period=` | 部门报表 |
| settings | `GET/PUT /settings/workspace`, `GET/PUT /settings/security`, `GET /audit-logs` | 空间设置与审计 |
| mail | `GET/PUT /mail/settings`, `GET/PUT /mail/templates` | SMTP 通道与模板 |
| files | `GET /attachments`（分页/按分类）、`DELETE /attachments/{id}` | 附件集中管理，与事项附件共用一套接口 |
| calendar | `GET /calendar?month=` | 月视图，返回 `weekStart` / `today` / 每日事项 |

### 7.3 错误码与 i18n

- 错误码分类：`AUTH_*` / `PERM_*` / `TENANT_*` / `VALIDATION_*` / `ITEM_STATE_*` / `REMINDER_*` / `IO_*` / `STORAGE_*` / `SYSTEM_*`；
- 后端只返回 `code + params`，前端 `react-i18next` 渲染 en / zh-CN（英文默认）；状态、分类、通知类型走 `i18n_key`；
- 校验错误需带字段名，便于表单定位；
- 认证失败统一文案与响应时延，避免用户枚举（9.2 S-01）。

---

## 8. 前端设计

### 8.1 形态与选型（Q2 / Q10 默认）

**一套 React 19 + TypeScript + Vite 的 SPA，响应式适配桌面与移动 Web**，不做第二套前端工程、不做原生 App（PRD 12.3）。

> **实现为准（2026-11 回写）**：仓库当前只依赖 `react` / `react-dom` / `react-router-dom`，UI、i18n、请求层均为自研轻量实现，不引入 Tailwind / shadcn / Radix / TanStack / Zustand / react-i18next。下表左列是"现状"，即代码事实。

| 关注点 | 现状实现 |
| --- | --- |
| 路由 | `react-router-dom` v7，`App.tsx` 里按权限码包裹 `<Guard>`；菜单在 `navigation.ts` 用 `perm` 字段声明，渲染前按 `me.permissions` 过滤 |
| 服务端状态 | 自研 `useLoad` hook（依赖数组变化即重新请求，返回 `data/loading/error/reload`）+ `api.ts` 内单例化字典缓存（`dictionariesOnce()`，写操作后 `invalidateDictionaries()` 失效） |
| 浏览器端状态 | `store.tsx` 的 React Context：语言、主题、Toast 队列；登录态在 `App.tsx` 的 `Me` |
| UI | 自研组件集 `components/ui.tsx`（Button / Field / Modal / DataTable / Pager / Badge / Tabs / ConfirmDialog）+ `styles.css` 的 CSS 变量 token（`--accent`、`--panel`、`--border`、`--r-md` 等），无第三方组件库 |
| 图标 | 自研 `Icon` 组件内联 SVG 路径集，不引用外部图标 CDN |
| 日期时区 | 业务日期以 `YYYY-MM-DD` 字符串传输；展示统一走 `utils.dateOnly/dateTime`，按 Workspace `dateFormat` 输出（`setDateFormat` 在登录后从 `GET /settings/workspace` 注入）；不使用 `Intl` 做本地化格式，避免与服务端约定不一致 |
| i18n | 自研 `i18n.ts`：单文件词典，`en` / `zh-CN` 两套**键完全对齐**（696+ keys，重复键由 TS `TS1117` 拦截）；`t(lang, key, vars)` 支持 `{name}` 插值，缺 key 原样返回，UI 层按"返回 key 即缺失"回落；语言存 `localStorage: dt.lang` |
| 错误文案 | `api.ts` 抛 `ApiError { code, message, traceId }`；`utils.errorText(failure, tr)` 先查 `error.<CODE>` 词条，缺失才用服务端 message 兜底 |
| 请求层 | 原生 `fetch` 封装：`credentials: 'include'`、CSRF 双提交（`GET /auth/csrf` + `X-XSRF-TOKEN`，命中 CSRF 错误自动重取一次）、统一解包 `{code, message, data, traceId}` |
| 类型 | 手写 DTO（`Row` + 页面内断言）；无 OpenAPI 代码生成 |
| 移动 Web | `<640px` 底部导航（工作台 / 事项 / 通知 / 我的 + 更多）、表格转卡片（`DataTable` 在卡片底部固定操作区）、表单单列 |
| 无障碍 | Modal 焦点陷阱 + Esc + 关闭后焦点归位；日历事件为原生 `button`；状态徽标带文本，不只依赖颜色 |

### 8.2 页面/路由清单

见 4.3。核心信息架构：登录后默认落地工作台 → 事项列表 / 我的视图 → 事项详情（时间轴 + 附件 + 责任 + 提醒计划）→ 通知中心 → 空间设置与成员/部门 → 导入导出。

### 8.3 状态与数据流

`API 响应 → useLoad（依赖数组即查询 key）→ 页面渲染`；写操作成功后由页面显式 `reload()` 重新取数，字典类数据由 `api.ts` 内部缓存并在相关写操作后自动失效；401 / `AUTH_*` 统一回到登录页。后端缓存（5.7）与前端缓存分层，不互相假设。

### 8.4 日期 / 时区 / i18n（前端落点；完整设计见 3.9）

- 业务日期以 `YYYY-MM-DD` 字符串传输，前端不在无时区上下文里用 `new Date()` 解析；
- 时间点由服务端直接返回 `yyyy-MM-dd HH:mm:ss`（UTC），前端只做字符串裁剪展示，不做二次时区换算；业务日期按 Workspace `date_format` 输出（`YYYY-MM-DD` / `MM/DD/YYYY` / `DD/MM/YYYY`）；**时区与语言是两个独立维度，互不推断**；
- 日历视图（P0）遵循 `week_start`；
- 所有文案、状态、枚举、空态、校验错误走 i18n key，禁止硬编码中文或英文句子（PRD 9.3）；英文为默认与回退语言，界面截图与 README 使用英文；
- 错误响应以 `code` 渲染（`utils.errorText` 查 `error.<CODE>`），后端 `message` 仅作兜底显示，不参与逻辑分支（Q17）；字典/枚举名称来自 `GET /api/v1/dictionaries`；
- 语言切换入口在用户设置与登录页，偏好持久化到 `app_user.locale` + localStorage；语言包按需懒加载；
- 文案容器使用弹性布局，为德语/法语等更长译文预留空间；复数与插值规则完整；不做 RTL（PRD 11.2），但用逻辑属性为未来预留；
- 不接入第三方翻译托管/遥测服务，语言包随仓库自托管；前后端 key 集合由构建期/CI 校验（3.9.5）。

### 8.5 权限与路由守卫

前端按角色隐藏入口仅作体验优化，**后端必须独立鉴权**；路由守卫只负责未登录跳转与无权限提示，不作为安全边界（PRD 6.2）。

### 8.6 UI 风格规范（面向海外开源）

#### 8.6.1 定位与参考

| 项 | 定义 |
| --- | --- |
| 风格定位 | **克制、专业的海外 B2B SaaS 工具风**：信息密度高、低饱和中性色、单一强调色、极少装饰；参考 Linear / GitHub / Stripe Dashboard 的排版与层级，而非国内后台常见的多级彩色卡片、渐变与密集图标 |
| 设计系统来源 | shadcn/ui 的 composable/accessible 组件 + Tailwind 的 token 体系；备选 MUI（Material Design 2/3 语言） |
| 关键词 | `quiet` / `dense but readable` / `status-first` / `keyboard-friendly` / `English-first` |
| 品牌 | 单色 Logo（可 SVG 自绘）、不使用国内图库/字体/CDN；字体用系统 UI 栈或开源 Inter（自托管，不依赖第三方 CDN） |

#### 8.6.2 Design Tokens

| Token 组 | 约定 |
| --- | --- |
| 中性色 | CSS 变量定义 `background / surface / border / muted / foreground`，浅色为主，深色模式 P1（同一套变量切换） |
| 强调色 | **单一**品牌强调色，仅用于主按钮、当前选中、链接；不用多色渐变 |
| 状态语义色 | `Overdue = red`、`Due Soon = amber`、`Completed = green`、`Pending Review = blue`、`Archived / Cancelled = gray`、`Unassigned = violet`；**状态必须同时带图标 + 英文文本，不能只靠颜色**（WCAG） |
| 字号 | 12 / 14 / 16 / 20 / 24，正文 14–16，表格 13–14；行高 1.4–1.6 |
| 间距 | 4 px 基准（4/8/12/16/24/32），组件内紧凑、区块间宽松 |
| 圆角 / 边框 / 阴影 | 圆角 6–8 px；1 px 边框为主；阴影极弱，仅浮层使用 |
| 图标 | Lucide（线性、统一 1.5–2 px 描边、16/20 px），语义一致，不混用多套图标 |
| 动效 | 过渡 100–200 ms；尊重 `prefers-reduced-motion` |

#### 8.6.3 布局与响应式

| 断点 | 布局 |
| --- | --- |
| 桌面 ≥ 1024 px | 左侧导航（Workspace / 事项 / 周期 / 通知 / 设置）+ 顶部栏（空间切换、语言、用户）+ 主内容区；事项用高密度表格，支持列配置与筛选 |
| 平板 640–1023 px | 导航收为图标栏，表格保留关键列，其余折叠进详情 |
| 移动 Web < 640 px | 底部导航（工作台 / 事项 / 通知 / 我的）、单列表单、事项列表降为**卡片**（名称 + 状态徽标 + 截止日 + 负责人），详情分节折叠，日期选择器与上传控件触控友好；无横向滚动 |
| 通用 | 危险操作（取消、删除草稿、批量移交）二次确认；错误内联展示 + Toast；空态给下一步动作；加载用骨架屏 |

#### 8.6.4 核心组件规范

| 组件 | 规范 |
| --- | --- |
| 状态徽标 | 颜色 + 图标 + 英文文本（`Overdue` / `Due soon` / `In progress` …），i18n key 驱动 |
| 日期展示 | 一律按 Workspace 时区和 `date_format` 格式化；同时提供「相对剩余天数」；过期日突出但不刺眼 |
| 双日期区 | 事项详情页把 `Expiry date` 与 `Action deadline` 并列展示并标注语义差异，避免用户混淆（D4） |
| 时间轴 | `ItemActivity` 按 UTC → 本地时间倒序，展示操作人、动作、前后值摘要、附件 |
| 表格 / 卡片 | 同一数据源两套渲染；筛选、排序、分页状态在 URL 可分享（海外用户常见习惯） |
| 通知中心 | 未读计数、类型图标、发送失败原因（含错误码）可直接跳到对应事项 |
| 表单 | 分区（基本信息/时间/责任/提醒/附件）、字段级校验与错误码文案、草稿自动保存 |
| 无障碍 | 键盘可达、焦点可见、ARIA 标签、对比度 ≥ 4.5:1、表格有表头语义、表单有 label |

#### 8.6.5 交付与验收

- 交付：`styles/design-tokens.css` + Tailwind 配置 + 组件清单与英文用法说明 + 英文界面截图（README 首屏）；
- 验收：桌面/移动两端跑通 PRD 13.1 功能验收；WCAG 2.2 AA 自检；切换 `en / zh-CN` 无硬编码文案与布局溢出；无国内 CDN / 字体 / 图标请求。

---

## 9. 安全需求（全量清单）

### 9.1 基线与依据

| 依据 | 用途 |
| --- | --- |
| **OWASP ASVS 5.0.0**（2025-05-30 稳定版，Flagship project） | 安全需求与验收的主基线；默认 **L1 全量 + L2 中与敏感附件/多租户相关项**（Q14）；需求编号按 `v5.0.0-<章节>.<小节>.<条目>` 引用 |
| OWASP Cheat Sheet Series（Password Storage / File Upload / CSRF / Session Management / REST / Logging / Injection / Secrets Management） | 各控制点的具体落地参数 |
| OWASP Top 10 / Proactive Controls | 风险覆盖自检 |
| Spring Security Reference（Password Storage、CSRF、Session Management） | 框架能力依据 |
| NIST SP 800-63B、GDPR、WCAG 2.2 | 密码、隐私、无障碍补充依据 |
| PRD 11.3 / 11.4 / 6.2 | 项目自身的隐私、安全基线、数据隔离要求 |

> 安全需求按「默认拒绝、服务端强制、可审计、可验证」四原则编写。以下 S-01–S-21 均为 **P0 设计要求**；P1 项单独标注。
>
> **核实边界**：本次只取得 ASVS 官网 Overview（确认 5.0.0 稳定版、2025-05-30 发布、编号格式与 PDF/DOCX/CSV 下载入口），**未取得分级与逐条要求全文**。因此 9.2 是按 ASVS 领域与 OWASP Cheat Sheet 编写的设计清单，开发启动前须下载 ASVS 5.0.0 正式版逐条映射编号与 L1/L2 归属，再把结论写回本节；届时才声称「满足 ASVS L1」。

### 9.2 安全需求清单

| ID | 领域 | 要求 | 落点 / 依据 |
| --- | --- | --- | --- |
| **S-01** | 认证与密码存储 | 本地账号 + 密码强度校验（长度优先、支持 Unicode、不粗暴限制字符）；**Argon2id** 为默认哈希（OWASP 最低配置 m=19 MiB, t=2, p=1 起，按目标机调优使单次校验 < 1 s）；使用 `DelegatingPasswordEncoder` 支持算法升级；`bcrypt` 仅作兼容回退（work factor ≥ 10、72 字节限制）；密码永不明文/可逆加密存储；管理员重置入口 | Spring Security `Argon2PasswordEncoder`（需 BouncyCastle）、OWASP Password Storage Cheat Sheet、6.8 |
| **S-02** | 会话管理 | Spring Session(Redis)；Cookie `HttpOnly + Secure + SameSite`；登录成功轮换会话 ID 防固定攻击；空闲 + 绝对超时；登出全端失效；**CSRF Token 覆盖所有写接口**（SameSite 不替代 CSRF）；会话数据不含密码/敏感附件 | Spring Security / OWASP Session & CSRF Cheat Sheet、Q4 |
| **S-03** | 授权与访问控制 | 默认拒绝；角色 × 资源范围矩阵在**服务端每次**判定；不信任前端传入的 `workspace_id` / `role`；所有对象级访问做归属校验（防 IDOR）；已完成事项历史普通成员不可改删；Viewer 导出开关（P1） | PRD 6.2/6.3、3.6、9.2 S-04 |
| **S-04** | 多租户隔离 | 所有业务表带 `workspace_id`；租户拦截器 + Mapper 显式参数双保险；跨 Workspace 无任何读取路径；附件、导出、通知、看板同样过滤；权限拒绝写 `audit_log` | 5.5、PRD 6.2 |
| **S-05** | 输入校验与注入防护 | 全入参 Bean Validation + 白名单（枚举、日期格式、排序字段、分页上限、CSV 行）；**全部参数化 SQL**，禁止字符串拼接 SQL；输出编码防 XSS；禁止渲染富文本 HTML；防路径穿越与命令注入 | 3.8.4、6.7、OWASP Injection/Cheat Sheet |
| **S-06** | 文件上传与下载 | MIME 白名单 + 文件魔数校验 + 大小上限 + 随机 `storage_key` + 非 Web 根目录存储；下载每次重新鉴权并归属校验；`Content-Disposition: attachment`、`X-Content-Type-Options: nosniff`；**禁止静态直链**（D10）；病毒扫描列为 P1 或明确写入限制说明 | 6.6、PRD 9.3 / D10、OWASP File Upload Cheat Sheet |
| **S-07** | 错误处理与日志 | 统一错误码，不返回堆栈/SQL/内部路径/密钥；日志脱敏（密码、token、会话 ID、邮箱局部、附件内容）；结构化日志带 `traceId`；关键安全事件（登录失败、权限拒绝、配置变更）写 `audit_log`；日志不可被普通成员篡改 | 3.8.4、7.3、OWASP Logging Cheat Sheet |
| **S-08** | 密码学与密钥 | 全站 HTTPS / TLS 1.2+；密钥、数据库口令、SMTP 凭据仅由环境变量/密钥库提供，**不入库不入仓库**；随机数用 `SecureRandom`；备份文件建议加密并限制访问；Cookie/CSRF Token 使用安全随机值 | 4.6、10.2、OWASP Cryptographic/Secrets Cheat Sheet |
| **S-09** | 通信安全与响应头 | HSTS、`Content-Security-Policy`、`X-Content-Type-Options`、`X-Frame-Options` / `frame-ancestors`、`Referrer-Policy`、`Permissions-Policy`；**CORS 显式白名单，禁止 `*` + credentials**；反向代理终止 HTTPS | Nginx / Spring Security、4.6 |
| **S-10** | API 与滥用防护 | 登录、密码重置、导入、导出接口限流（Redis 计数 + 退避）；请求体大小限制、分页上限、写接口幂等键、超时控制；认证失败统一响应防用户枚举；登录失败锁定（Redis） | 6.8、5.7、7.1、OWASP REST Cheat Sheet |
| **S-11** | 依赖与供应链 | 锁版本 + lockfile；SBOM；Dependabot/Renovate；CVE 扫描；**仅用国际可自由分发依赖，License 与 MIT 兼容，禁止 GPL/AGPL 冲突组件**；不引用国内 CDN/字体/图标/统计/遥测 | 4.7、C10、F-23 |
| **S-12** | 配置与暴露面 | `application.yml` 仅占位；profile 隔离；生产**关闭 Swagger UI** 或加鉴权；Actuator 仅 `health/info/metrics` 且内网可达；禁用默认口令与示例密钥；示例数据脱敏；错误页不暴露版本信息 | 4.6、3.8.4 |
| **S-13** | 数据保护与隐私 | 数据最小化、无遥测、数据只存用户自有实例；`docs/privacy.md` 明确项目为软件提供方、部署方为数据控制者；账号删除清凭证/邮箱但保留业务历史人名文本；全量 CSV 数据可携带；个人数据导出（P1）；备份含附件卷并限制权限 | PRD 11.3、2.5、5.6 |
| **S-14** | 审计与责任追溯 | `ItemActivity` 记录操作人、UTC 时间、动作、变更前后值、人名快照；`audit_log` 记录安全事件；审计记录追加写、普通成员不可改删；责任人/日期/状态变更必留痕（PRD 7.8 / 6.2） | 5.3、6.4、PRD 7 |
| **S-15** | 导入导出安全 | CSV 导入逐行校验、错误行报告不含他人数据；导出按租户/角色过滤且流式生成；**防 CSV 公式注入**（`= + - @` 前缀转义）；导入/导出任务状态与操作人留痕；导出频率限流 | 6.7、S-10 |
| **S-16** | 通知与出站安全（P1 实现时） | 强制业务通知不可退订、可选通知可退订（PRD 5.5）；SMTP/Webhook 出站地址白名单防 SSRF；邮件模板防模板注入；发送失败原因可见但不泄露凭据；默认关闭外部通道 | PRD 5.5 / D9、6.1 |
| **S-17** | 容器与部署安全 | 镜像最小化、非 root 运行、只读根文件系统（可行时）；MySQL/Redis **不暴露公网**、仅内网；卷权限最小化；compose 不硬编码口令；基础镜像定期更新；生产启用 HTTPS | 10.2、S-08 |
| **S-18** | 时区与业务完整性安全 | 时区只由 `TimeZoneService` 处理，禁止 OS 时区参与；提醒计划幂等且不因日期变更重复发送；Workspace 时区变更需确认后重算，避免「提醒全错」造成业务风险 | 5.2、6.1/6.2、PRD 7.7 |
| **S-19** | 开源治理 | `SECURITY.md` 提供**私密漏洞披露**渠道与响应时限；`CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` / Issue & PR 模板；不提交真实企业数据、证件扫描件、密钥；发布前安全自查清单；English-first | 3.8.1 / 3.8.4、4.8、PRD 11.5 |
| **S-20** | 无障碍与国际化安全 | WCAG 2.2 AA；状态不只靠颜色；错误码 + i18n（英文默认）；不因中文硬编码导致海外用户误操作；表单错误明确可定位 | 8.6、7.3、2.5 |
| **S-21** | **多语言内容一致性** | `locale` 参数白名单校验并禁止用于拼接资源路径（防路径穿越）；i18n key 与插值参数服务端校验、用户可控内容不得作为 key 或模板；模板插值转义防注入；缺失 key 回退英文并告警；审计记录存枚举 code 与原始值，不存翻译文本；异步通知按接收者语言渲染且不串语言 | 3.9、PRD 9.3、S-05 / S-14 |

### 9.3 安全验收清单（仅作为验收依据，本阶段不执行）

1. PRD 13.1「不同部门成员无法越权查看或下载对方附件」；
2. ASVS 5.0.0 L1 自检逐条通过（按 `v5.0.0-x.y.z` 编号留痕），Q14 确认的 L2 关键项通过；
3. 密码哈希为 Argon2id（或经确认的回退值），库中无明文/可逆口令；
4. 登录失败锁定、CSRF、CORS、安全响应头、Actuator 暴露面逐项验证；
5. 附件越权下载、路径穿越、CSV 公式注入、SQL 注入、XSS 的负向用例；
6. 依赖 CVE 扫描与 License 兼容性检查（不得引入国内组件 / 冲突许可）；
7. `SECURITY.md` 与英文 README 首屏三问（是什么 / 30 秒跑起来 / 数据在哪）齐备。

---

## 10. 部署、环境与运行

### 10.1 本机工具链（用户指定，仅记录）

| 项 | 路径 / 版本 |
| --- | --- |
| JDK | `D:\ProgramFiles\openjdk-21.0.2_windows-x64_bin\jdk-21.0.2`（JDK 21 / openjdk-21.0.2） |
| Maven | `D:\soft\java\apache-maven-3.9.16-bin\apache-maven-3.9.16`（3.9.16） |
| 本地仓库 | `D:\maven-lib-ali`，使用 Maven 自带 `conf/settings.xml`，**不是** `~/.m2/repository` |
| 操作系统 | Windows / PowerShell |

> 用户规则要求启动时先看根目录 `agents.md`：仓库根目录当前**不存在** `agents.md`，整个仓库只有 `docs/DueTrack-PRD-v1.0.md`（本次新增本 SDD）。因此 JDK 等信息以本需求中的显式指定为准。本阶段不编译、不启动、不改环境变量、不改 `settings.xml`、不碰数据库配置。

### 10.2 Docker Compose 编排（草案，本次不创建）

| 服务 | 镜像/构建 | 持久化 | 说明 |
| --- | --- | --- | --- |
| `mysql` | `mysql:8.0`（或 8.4 LTS，Q1 确认） | 命名卷 | `utf8mb4`、UTC 会话、健康检查、仅内网 |
| `redis` | `redis:7-alpine` | 可选 AOF | 会话/锁/缓存，仅内网 |
| `app` | 由 JDK 21 基础镜像构建 Spring Boot 可执行 JAR | 附件卷 | 依赖 mysql/redis 健康检查、非 root 运行 |
| `nginx` | `nginx:alpine` | 前端静态构建产物 | `/` 静态资源、`/api` 反代、HTTPS + 安全响应头 |

启动顺序：`mysql/redis healthy → Flyway 迁移 → app → nginx`。备份：MySQL dump + 附件卷 + 配置；升级：先备份再迁移。

### 10.3 与 PRD 三种运行入口的差异

| PRD 入口 | 调整后 |
| --- | --- |
| Static Demo（GitHub Pages） | 保留但降为 P1（Q7 默认） |
| One-click Run（Codespaces / SQLite 零依赖） | **不再零依赖**：devcontainer 需附加 MySQL + Redis；首次进入仍需「临时环境数据会丢失、请导出全量 CSV」提示 |
| Production（Docker Compose） | 主推；数据库固定 MySQL 8，缓存固定 Redis，卷持久化 |

免责条款沿用 PRD 10.4，并补充：Codespaces 内需附加两个服务，启动时间与资源占用上升；出站邮件/Webhook 不保证可用。

### 10.4 本阶段禁止事项（复核）

不写代码 / 不建工程 / 不编译 / 不启动服务 / 不连接或操作数据库 / 不修改数据库连接与任何配置 / 不使用 git 或 svn 做代码分析对比 / 不执行任何测试 / 不部署。

---

## 11. 开发计划（待确认并输入「开始」后才启动）

| 阶段 | 内容（适配新栈与海外开源要求） | PRD 估算 |
| --- | --- | --- |
| 1 基础设施 | 工程骨架（3.8 分层 + 模块边界）、MySQL 8 + Flyway、Redis、Security/Session + Argon2id、CSRF/CORS/安全头、租户上下文、Workspace/Department/Member、**前后端 i18n 骨架 + 语言包生成/校验脚本（3.9）**、UTC 时间模型、compose 草案 | 3–4 天 |
| 2 事项管理 | 分类、双日期、责任人、状态机、事项详情、附件鉴权、React 分区表单与列表、**UI token 与响应式移动 Web 骨架**、语言切换入口 | 3–4 天 |
| 3 提醒与通知 | 规则、计划、定时扫描 + Redis 锁、幂等、站内通知、ReminderLog、失败可见、**通知按接收者 locale 渲染** | 3–4 天 |
| 4 周期与交接 | 模板/实例滚动生成、单条移交、延期（P1）、ItemActivity、看板 | 3–4 天 |
| 5 交付与验证 | CSV 导入导出（多语言错误报告/稳定列名）、Docker Compose、**安全清单 9.2 落地与自查**、英文 README / `SECURITY.md` / 部署与隐私文档、权限与时区边界用例、**en / zh-CN 双语端到端 + 缺失 key 回退 + 前后端 key 一致性校验**、端到端用例 | 3–4 天 |

合计约 **15–20 个工作日**（沿用 PRD 14 判断；前端由 Vue 换 React、数据库换 MySQL + Redis、国内依赖替换与安全基线补齐会增加前期适配量，排期需在确认后重新校准）。**估算不是承诺工期，且本阶段不启动。**

---

## 12. 风险、验证项与待决事项

| 编号 | 风险 / 验证项 | 应对 |
| --- | --- | --- |
| R1 | PRD 决策 D11 / 9.1 与用户指令冲突 | 已在 1.2 列差异，以用户指令为准；需 Q1–Q3 确认后锁定 |
| R2 | MySQL `TIMESTAMP` 隐式时区转换导致提醒错时 | `DATE` + `DATETIME(3) UTC`（5.2）；官方文档本次抓取超时，开发启动前用最小样例验证 Connector/J 时区参数（不连业务库），结论写回本文档 |
| R3 | Redis 被当成真相源或缓存脏读 | 5.7 明确可丢失、先落库后删缓存、MySQL 唯一键兜底 |
| R4 | 多实例定时任务重复发送 | Redis 锁 + `uk_idempotency_key` 双保险 |
| R5 | Codespaces 零依赖卖点失效 | 10.3 明确调整，主推 Docker Compose |
| R6 | React 生态版本与 Boot 3.5 / springdoc 适配 | 4.7 版本锁定机制；开发前先做依赖解析验证（不执行构建，除非获准） |
| R7 | 前端双端形态误解 | Q2 明确「一套 SPA + 响应式移动 Web」 |
| R8 | 时区/DST 边界（跨美欧亚、夏令时） | 统一 `TimeZoneService`、IANA 时区名、变更需确认后重算 |
| R9 | 附件直链泄露 / 越权下载 | D10 + 9.2 S-06 双重校验 |
| R10 | 需求范围膨胀到 CLM / 审批引擎 | 用 PRD 1.3 边界清单与 F-22 明确不做 |
| **R11** | 「不要用国内的」范围理解不一致 | Q11 提供方案 A（全部替换）/ 方案 B（仅参考框架与 UI）两种口径，需用户明确；文档默认方案 A |
| **R12** | 把 JHipster 生成器整套引入，带入不需要组件 | Q12 默认「仅参考、不生成、不引入运行时依赖」；3.8.1 列出不照搬清单 |
| **R13** | 海外 UI 组件/日期库 License 未逐项核实 | shadcn/ui 已核实 MIT；MUI、date-fns / Luxon 的 License 页面本次未取得或未核实，开发前逐项复核（4.7、13 章） |
| **R14** | 安全基线等级过高导致 MVP 延期 | Q14 默认 L1 全量 + L2 关键项；9.1 允许降为仅 L1；P1 通道安全项（S-16）随功能实现 |
| **R15** | Argon2id 参数在目标机器过慢 / 需 BouncyCastle | 按 OWASP 最低配置起、按目标机压测调优（单次 < 1 s）；`DelegatingPasswordEncoder` 支持后续升级；若确认回退 bcrypt 则 work factor ≥ 10 且限制 72 字节 |
| **R16** | 前后端语言包漂移、译文缺失或插值错位 | 3.9.5 单一事实源 + 构建期生成 + CI 校验 key 集合/占位符/空值；缺失回退英文并告警；不出现空白或原始 key |
| **R17** | 定时任务 / 异步通知无请求 Locale 上下文，导致多接收者串语言 | 3.9.2 显式按接收者 `locale` 传参渲染，禁止依赖 `LocaleContextHolder`；通知存 `i18nKey + params`，展示时按当前语言渲染 |
| **R18** | 本地化 CSV 表头破坏「全量导出可还原」，长译文破坏布局 | 导出默认稳定英文机器列名、本地化表头为 P1 可选并用列名映射表兼容；弹性布局与逻辑属性、复数规则；不做 RTL（PRD 11.2） |

---

## 13. 参考资料

| 来源 | 用途 | 链接 |
| --- | --- | --- |
| **JHipster 官网** | 主参考框架：Spring Boot + React/Angular/Vue、SQL、缓存、Docker/K8s、mobile-first UI、国际社区 | https://www.jhipster.tech/ |
| **JHipster GitHub 仓库** | **Apache-2.0**、22.5k stars / 600+ 贡献者、Java 21/25 + Node 22/24 CI 验证、`SECURITY.md` / `CONTRIBUTING.md` / `CODE_OF_CONDUCT.md` | https://github.com/jhipster/generator-jhipster |
| **Spring Modulith 2.1.1 官方文档** | 模块化单体：模块边界、结构验证、应用事件、模块文档 | https://docs.spring.io/spring-modulith/reference/ |
| **OWASP ASVS 5.0.0** | 安全需求主基线，2025-05-30 稳定版，Flagship project，需求编号格式 | https://asvs.owasp.org/ |
| **OWASP Password Storage Cheat Sheet** | Argon2id 首选（19 MiB / t=2 / p=1 起）、scrypt、bcrypt ≥10、PBKDF2 FIPS | https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html |
| **Spring Security Password Storage** | `DelegatingPasswordEncoder`、`Argon2PasswordEncoder`（需 BouncyCastle）、bcrypt/scrypt/PBKDF2 与算法升级 | https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html |
| **shadcn/ui** | 可组合可访问组件、自建设计系统、源码在 GitHub | https://ui.shadcn.com/ |
| **shadcn/ui LICENSE** | 已核实 **MIT**（`Copyright (c) 2023 shadcn`） | https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md |
| **MUI Overview** | 备选 UI：开源 React 组件库、实现 Material Design、2500+ 贡献者、v9.5.0（License 待复核） | https://mui.com/material-ui/getting-started/overview/ |
| **MyBatis Spring Boot Starter 官方文档** | 方案 A 的 ORM：3.0 对应 Boot 3.2–3.5 / Java 17+，4.0 对应 Boot 4.0+ | https://mybatis.org/spring-boot-starter/mybatis-spring-boot-autoconfigure/ |
| Spring Boot 3.5.16 系统要求 | Java 17 起、兼容至 Java 25；Maven ≥ 3.6.3 → JDK 21 / Maven 3.9.16 可用 | https://docs.spring.io/spring-boot/3.5/system-requirements.html |
| Spring Boot 4.1.2 系统要求 | 最新稳定线（Java 17 起、兼容至 Java 27），用于 A11 决策 | https://docs.spring.io/spring-boot/system-requirements.html |
| Spring Boot 3.5 Working with NoSQL → Redis | `spring-boot-starter-data-redis`、Lettuce 默认、`spring.data.redis.*` | https://docs.spring.io/spring-boot/3.5/reference/data/nosql.html |
| Spring Boot 3.5 Task Execution and Scheduling | `@Scheduled`、调度线程池、JDK 21 虚拟线程可选 | https://docs.spring.io/spring-boot/3.5/reference/features/task-execution-and-scheduling.html |
| **Spring Boot 3.5 Internationalization** | 后端多语言依据：classpath 根 `messages` 资源包自动配置 `MessageSource`；**默认 `messages.properties` 必须存在**；`spring.messages.basename` / `common-messages` / `fallback-to-system-locale=false` | https://docs.spring.io/spring-boot/3.5/reference/features/internationalization.html |
| **react-i18next 官方文档** | 前端多语言依据：i18next 的 React 绑定，支持复数/插值/格式化、多翻译文件、`Trans` 组件、TypeScript；官方 CLI 可做 key 提取与语言包同步（本项目不接入其托管服务） | https://react.i18next.com/ |
| MyBatis-Plus Quick Start | 方案 B 备选：Boot 3 必须用 `mybatis-plus-spring-boot3-starter`（3.5.18） | https://baomidou.com/en/getting-started/ |
| React 官方 Quick Start | React v19.x 版本线；TypeScript / 构建工具属 Setup 可选能力 | https://react.dev/learn |
| Luxon 官方文档 | 备选日期库：页面仅确认「immutable date wrapper」，**IANA 时区与 License 未从该页取得证据**，开发前复核 | https://moment.github.io/luxon/#/ |
| MySQL 8.0 日期时间类型官方文档 | 本次两次请求超时，**未取得内容**；相关结论列为 R2 待验证 | https://dev.mysql.com/doc/refman/8.0/en/date-and-time-types.html |
| 项目内 PRD | 产品定义、业务规则、验收标准 | `docs/DueTrack-PRD-v1.0.md` |

---

## 附录 A：术语

沿用 PRD 18.1，补充：`TenantContext`（请求级租户上下文）、`Superseded`（提醒计划因重算作废）、`Unassigned`（负责人退出后的未指派标记）、`period_key`（周期实例唯一期次）、`idempotency_key`（提醒幂等键）、`ASVS`（OWASP Application Security Verification Standard）、`design token`（UI 设计变量）、`MessageSource`（Spring 后端本地化资源解析）、`i18nKey + params`（通知等内容的语言无关存储形态）、`locale`（用户/空间语言，与时区 `timezone` 独立）、**B/S（Browser/Server）**（B 端仅浏览器含移动 Web，S 端为接入层 + Spring Boot 应用 + MySQL/Redis/附件卷；无独立 Client 层、无原生 App 或桌面客户端）。

## 附录 B：开发准入条件（Checklist）

- [ ] 第 1.4 节 **Q1–Q17** 全部确认，差异项（1.2）无异议；特别是 **Q11（国内依赖替换范围）**、**Q10（UI 风格）**、**Q12（是否用 JHipster 生成器）**、**Q15（首版语言范围）**、**Q16（语言包是否同源）**、**Q17（错误响应是否带本地化 message）**；
- [ ] 前后端多语言方案按 **3.9** 确认：后端 `MessageSource` 与 Locale 解析、通知/CSV 本地化、异步任务按接收者语言、语言包同源与 key 校验；
- [ ] 用户明确输入「开始」；
- [ ] 确认后才允许创建工程 / 配置文件 / 数据库迁移脚本；
- [ ] 确认后才允许使用 C6–C8 指定的 JDK、Maven 与本地仓库进行构建；
- [ ] 数据库与 Redis 的连接、启动、测试动作，须另行获得明确要求；
- [ ] 第三方依赖的 License（MUI / date-fns / Luxon 等）与 MySQL 时区行为，按 R2 / R13 完成开发前复核；
- [ ] 本 SDD 作为开发依据，如与 PRD 冲突，按 1.2 差异表执行；业务规则冲突时以 PRD 为准。

---

## 附录 C：架构增量决策（Δ13~Δ20，本轮已确认）

> 用户在后续轮次给出的指令覆盖本文正文相关条款。正文未逐处改写，**冲突时以本附录为准**。本阶段只交付可编译的架构骨架，业务逻辑须在用户确认架构后才开始。

| 编号 | 覆盖条款 | 已确认决策 |
| --- | --- | --- |
| Δ13 | A5 / 4.4 / 6.1 定时任务 | 集成国外开源 **Quartz + `spring-boot-starter-quartz`**，JDBC JobStore（MySQL 8）集群模式；移除自研 `@Scheduled` + Redis 分布式锁；`QRTZ_*` 建表由 Flyway V2（官方 `tables_mysql_innodb.sql`）管理；`uk_idempotency_key` 仍兜底业务幂等 |
| Δ14 | 4.3 / 8.x 前端 | 前端本期不做，不建 `frontend/`、不动 `demo/`；后端 `MessageSource` + `messages*.properties` 保留，`i18n/` 单一事实源、前端语言包与 key 一致性校验随前端一起延后 |
| Δ15 | 10.2 / 4.5 部署 | Docker Compose / Dockerfile / nginx.conf 前期不做；Nginx 承担的安全响应头移到 Spring Security `headers()`，HTTPS 终止与反向代理后期补 |
| Δ16 | 9.2 安全基线 | 主安全框架明确为 **Spring Security 6**（FilterChain + Method Security + 自定义 `PermissionEvaluator` + Spring Session(Redis) + CSRF + Argon2id/BouncyCastle）；基线取 **ASVS 5.0.0 L1 + L2 关键项** |
| Δ17 | 4.5 工程结构 | 改为 **Maven 多模块**：父 POM + `common` + `platform` + `scheduler` + 13 个 `service-*` + 唯一对外 `web`；模块内 `api/application/domain/infrastructure` 四层；启动类仅在 `web`；仍是单进程、单库、模块化单体 |
| Δ18 | 3.8.4 / 9.2 S-07、S-14 | 日志与用户行为采集用 **Spring AOP**（`spring-boot-starter-aop`）+ SLF4J/Logback + MDC traceId + Spring Application Events；`platform` 放切面/过滤器/脱敏，`service-activity` 落 `item_activity` / `audit_log`；不新增独立 audit 模块（方案 A）；不引 AspectJ 织入 / MQ / ELK |
| Δ19 | FSD D-02 / D-04 / 6.1 | 权限采用**方案 2：可配置建表**（`permission`、`role`、`role_permission`、`role_data_scope`），自定义角色与 Viewer 导出开关提前到 P0；按钮 / 接口 / 数据三层共用 `feature:operation` 权限码；前端未做，本期只交付权限码字典与 `/me/permissions` 下发 |
| Δ20 | 10.4 阶段边界 | MySQL 8 / Redis 7 前期**只写代码、不连库、不启动**；不执行任何测试；不修改既有数据库连接与配置文件；`application.yml` 仅环境变量占位 |

**环境与编译**：根目录仍无 `agents.md`；按 10.1 使用 JDK 21.0.2、Maven 3.9.16、`D:\maven-lib-ali`（其自带 `conf/settings.xml`）。Spring Boot 锁定 **3.5.15**（3.5.x 线，本地仓库缓存最全）。执行 `mvn -B -ntp -DskipTests clean compile`，18 个模块全部 `SUCCESS`，`BUILD SUCCESS`（退出码 0）。

**本阶段明确未做**：任何业务规则与业务表（除权限配置表）、登录/Session 上下文装载、权限表 seed 数据、审计事件落库监听器、MyBatis 数据范围 SQL 改写、ArchUnit 边界断言、JSON 日志 encoder、前端、Docker、启动与连库、测试执行。FSD 中 D-02 / D-04 正文暂未改写，待用户确认架构后统一修订。
