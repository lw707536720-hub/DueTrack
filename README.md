# DueTrack

DueTrack manages due items with clear owners, reminders and an audit trail. It consists of a multi-module Spring Boot backend and a React single-page frontend, with English and Chinese UI locales.

[中文文档](README_zh_CN.md)

## Screenshots

Captured from a local development run with sample data. For the Chinese UI, see [README_zh_CN.md](README_zh_CN.md).

### Sign in

![Sign in](docs/screenshots/login.png)

### Dashboard

![Dashboard](docs/screenshots/dashboard.png)

### Item calendar

![Item calendar](docs/screenshots/calendar.png)

### Item detail

![Item detail](docs/screenshots/item-detail.png)

## Features

- Item records, recurrence schedules, reminders, notifications and responsibility handovers
- Departments, members, roles and permission scopes
- CSV import/export, attachments, reports and audit logs
- English and Chinese UI, SWAGGER/OpenAPI disabled by default

## Technology stack

| Layer | Stack |
| --- | --- |
| Backend | Java 21, Spring Boot 3.5.15, Maven multi-module, MyBatis, Flyway, Quartz, MySQL 8 |
| Frontend | React 19, Vite 6, TypeScript 5.7 |
| i18n | Spring `MessageSource` on the backend, react-i18next on the frontend |

## Repository layout

| Path | Purpose |
| --- | --- |
| `backend/` | Maven multi-module backend; entry point is `duetrack-web` |
| `backend/duetrack-web/src/main/resources/db/migration/` | Flyway migrations `V1` to `V11` |
| `frontend/` | React + Vite SPA; dev server on port 5173, `/api` proxied to 8080 |
| `docs/` | PRD, FSD, PDD and SDD design documents |
| `demo/` | Static UI style demo, no build step required |
| `scripts/` | Windows development helpers; `dev.ps1` and `dev.cmd` are committed |
| `deploy/db/` | Full schema script for DBA review only |

## Prerequisites

- JDK 21
- Maven 3.9 or newer
- Node.js with npm
- MySQL 8.0

## Local setup

1. Create one **empty** database in MySQL, for example `duetrack`. Do not create tables manually.
2. Copy `application-dev.example.yml` to `backend/config/application-dev.yml` and replace the placeholders with your local database URL, username, password and bootstrap admin credentials. `backend/config/` is git-ignored; never commit real values.
3. If Java and Maven are not on your PATH, copy `scripts/env.local.ps1.example` to `scripts/env.local.ps1` and set `JAVA_HOME` and `MAVEN_CMD` there. This file is also git-ignored.
4. Optional: export the environment variables listed in `.env.example` instead of using a local config file. The frontend accepts `VITE_DEFAULT_LOGIN_EMAIL` and `VITE_DEFAULT_LOGIN_PASSWORD` in `frontend/.env` to pre-fill the sign-in page.
5. Start everything with `scripts\dev.cmd start` on Windows. The script builds the backend, starts the jar with `backend/` as the working directory, then starts Vite. The working directory matters: Spring Boot loads `backend/config/` only from there.

## Database and migrations

- Only an empty database is required. On the first backend start, Flyway applies migrations `V1` to `V11`.
- `deploy/db/duetrack-schema.sql` is for DBA review only. Do not run it when using Flyway.
- Quartz tables are created by migration `V2`; `spring.quartz.jdbc.initialize-schema` is deliberately `never`.

## Development scripts

```text
scripts\dev.cmd help       Show usage
scripts\dev.cmd build      Compile and package the backend
scripts\dev.cmd backend    Start only the backend jar (requires a prior build)
scripts\dev.cmd frontend   Start only the Vite dev server
scripts\dev.cmd start      Build the backend, then start backend and frontend
scripts\dev.cmd status     Show whether ports 8080 and 5173 are listening
scripts\dev.cmd stop       Stop backend and frontend processes
```

Logs and PID files are written to `.run/`, which is git-ignored.

## Ports

| Service | Port | Note |
| --- | --- | --- |
| Backend | 8080 | Spring Boot / Tomcat |
| Frontend | 5173 | Vite dev server; `/api` is proxied to the backend |

## Manual commands

```powershell
mvn -B -ntp -f backend/pom.xml -DskipTests package
cd frontend
npm install
npm run dev
```

## Documentation

- [Product requirements](docs/DueTrack-PRD-v1.0.md)
- [Functional specification](docs/DueTrack-FSD-v1.0.md)
- [Page and interaction design](docs/DueTrack-PDD-v1.0.md)
- [Software design](docs/DueTrack-SDD-v1.0.md)
- [UI style demo](demo/README.md)

## Contribution conventions

- Source comments, Javadoc, TODOs and commit messages are written in English.
- Chinese text belongs in translation resources (`messages_zh_CN.properties`, frontend i18n dictionaries, mail templates) and in the Chinese README.
- No real credentials, secrets, local connection strings or machine-specific paths are allowed in committed files.
