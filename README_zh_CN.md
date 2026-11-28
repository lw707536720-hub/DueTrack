# DueTrack

DueTrack 用于管理有负责人、有提醒、有留痕的到期事项。项目由多模块 Spring Boot 后端和 React 单页前端组成，界面支持中英文。

[English README](README.md)

## 界面预览

以下截图来自本地开发环境的示例数据。

### 登录

![登录](docs/screenshots/login-zh.png)

### 工作台

![工作台](docs/screenshots/dashboard-zh.png)

### 事项日历

![事项日历](docs/screenshots/calendar-zh.png)

### 全部事项

![全部事项](docs/screenshots/items-zh.png)

## 功能特性

- 事项台账、周期事项、提醒、通知与责任移交
- 部门、成员、角色与数据权限范围
- CSV 导入导出、附件、统计报表与审计日志
- 中英文界面；默认关闭 SWAGGER/OpenAPI

## 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Java 21、Spring Boot 3.5.15、Maven 多模块、MyBatis、Flyway、Quartz、MySQL 8 |
| 前端 | React 19、Vite 6、TypeScript 5.7 |
| 国际化 | 后端 Spring `MessageSource`，前端 react-i18next |

## 目录结构

| 路径 | 说明 |
| --- | --- |
| `backend/` | Maven 多模块后端，入口为 `duetrack-web` |
| `backend/duetrack-web/src/main/resources/db/migration/` | Flyway 迁移脚本 `V1` 至 `V11` |
| `frontend/` | React + Vite 单页应用；开发服务器端口 5173，`/api` 代理到 8080 |
| `docs/` | PRD、FSD、PDD、SDD 设计文档 |
| `demo/` | 静态 UI 风格演示，无需构建 |
| `scripts/` | Windows 开发脚本；提交 `dev.ps1` 和 `dev.cmd` |
| `deploy/db/` | 全量建表脚本，仅供 DBA 审阅 |

## 前置条件

- JDK 21
- Maven 3.9 或更高版本
- Node.js 及 npm
- MySQL 8.0

## 本地启动

1. 在 MySQL 中创建一个**空库**，例如 `duetrack`。不要手工建表。
2. 把 `application-dev.example.yml` 复制为 `backend/config/application-dev.yml`，将占位符替换为你本机的数据库连接地址、账号、密码以及初始化管理员账号密码。`backend/config/` 已被 git 忽略；真实值绝不能提交。
3. 如果 Java 和 Maven 不在 PATH 中，把 `scripts/env.local.ps1.example` 复制为 `scripts/env.local.ps1`，并在其中设置 `JAVA_HOME` 和 `MAVEN_CMD`。该文件同样已被 git 忽略。
4. 可选：也可以不写本地配置文件，改为导出 `.env.example` 中列出的环境变量。前端可在 `frontend/.env` 中配置 `VITE_DEFAULT_LOGIN_EMAIL` 和 `VITE_DEFAULT_LOGIN_PASSWORD`，用于预填登录页。
5. 在 Windows 下执行 `scripts\dev.cmd start`。脚本会打包后端、以 `backend/` 为工作目录启动 jar，再启动 Vite。工作目录很关键：Spring Boot 只有在该目录下才会加载 `backend/config/`。

## 数据库与迁移

- 只需要一个空库。后端首次启动时，Flyway 会自动执行 `V1` 至 `V11` 迁移。
- `deploy/db/duetrack-schema.sql` 仅供 DBA 审阅；使用 Flyway 时不要执行它。
- Quartz 表由迁移脚本 `V2` 创建；`spring.quartz.jdbc.initialize-schema` 故意设为 `never`。

## 开发脚本

```text
scripts\dev.cmd help       查看用法
scripts\dev.cmd build      编译并打包后端
scripts\dev.cmd backend    只启动后端 jar（需先 build）
scripts\dev.cmd frontend   只启动 Vite 开发服务器
scripts\dev.cmd start      打包后端，然后启动前后端
scripts\dev.cmd status     查看 8080 与 5173 端口监听状态
scripts\dev.cmd stop       停止前后端进程
```

日志和 PID 文件写入 `.run/`，该目录已被 git 忽略。

## 端口

| 服务 | 端口 | 说明 |
| --- | --- | --- |
| 后端 | 8080 | Spring Boot / Tomcat |
| 前端 | 5173 | Vite 开发服务器；`/api` 代理到后端 |

## 手工命令

```powershell
mvn -B -ntp -f backend/pom.xml -DskipTests package
cd frontend
npm install
npm run dev
```

## 设计文档

- [产品需求文档](docs/DueTrack-PRD-v1.0.md)
- [功能规格说明](docs/DueTrack-FSD-v1.0.md)
- [页面与交互设计](docs/DueTrack-PDD-v1.0.md)
- [软件设计说明](docs/DueTrack-SDD-v1.0.md)
- [UI 风格演示](demo/README.md)

## 贡献约定

- 源码注释、Javadoc、TODO 和提交信息一律使用英文。
- 中文只允许出现在翻译资源（`messages_zh_CN.properties`、前端国际化词条、邮件模板）以及本中文 README 中。
- 提交内容不得包含真实凭证、密钥、本机连接串或本机绝对路径。
