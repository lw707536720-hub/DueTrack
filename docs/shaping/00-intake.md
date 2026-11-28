# 输入材料

| 项目 | 内容 |
| --- | --- |
| 产品名 | DueTrack |
| 产品类型 | Web 应用（事项到期跟踪与提醒系统） |
| 创建日期 | 2026-11-18 |

## 用户原始想法

用户反馈 `http://localhost:5173/calendar` 事项日历「有问题」，要求结合 `docs/` 下的需求文档做分析，判断应该怎么调整。用户未说明具体症状。

## 已有材料

- 需求文档：`docs/DueTrack-PRD-v1.0.md`、`docs/DueTrack-PDD-v1.0.md`、`docs/DueTrack-SDD-v1.0.md`、`docs/DueTrack-FSD-v1.0.md`
- 前端实现：`frontend/src/pages/CalendarPage.tsx`、`frontend/src/api.ts`、`frontend/src/utils.ts`、`frontend/src/i18n.ts`、`frontend/src/styles.css`
- 后端实现：`backend/duetrack-web/src/main/java/com/duetrack/web/controller/DataAdminController.java`、`business/BusinessService.java`、`business/CoreMapper.java`、`business/Rows.java`
- 关键事实：文档对日历的定位存在冲突（PRD/PDD/SDD 标为 P1 占位未实现，FSD 已回写为 P0 实装），实际代码已实现月视图。
