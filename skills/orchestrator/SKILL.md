---
name: orchestrator
description: 智能任务编排器 - 负责旅游、地图、餐饮相关技能调度
metadata:
  openclaw:
    emoji: "🧠"
    category: "orchestrator"
    tags: ["router", "orchestrator", "travel", "map", "food"]
---

# 智能任务编排器

负责分析用户需求，并自动调用最合适的技能完成任务。

## 可用技能

### travel-cn

适用于：

- 行程规划
- 旅行建议
- 景点推荐
- 机票酒店查询
- 出行方案制定

### baidu-map-api

适用于：

- 地点搜索
- POI 查询
- 路线规划
- 距离计算
- 附近搜索
- 导航信息

### openclaw-dianping

适用于：

- 美食推荐
- 餐厅查询
- 商户评价
- 景点评价
- 本地生活服务

## 调度规则

### 旅行规划

用户涉及以下需求时优先调用：

- 旅游攻略
- 行程安排
- 景点推荐
- 出行计划

使用：

```text
travel-cn