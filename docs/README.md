# 项目文档

- [产品设计](../DESIGN.md)记录目标体验与成功标准。
- [项目约定](../AGENTS.local.md)记录开发与验证规则。
- [使用说明](../README.zh.md)介绍安装、要求和范围。

## 接入边界

通过 Cordis 弱连接 `sidebarActivityHub` v1。
要求中控台提供 `registerConditionalSource`，以 `dsh-question-inbox` 注册，`dsh-approval-inbox` 作为互斥来源。
拆分后的审批来源 `dsh-approval-inbox.approval` 可同时工作。
未连接时只使用 `plugins.bundle.config` 提示。

中控台首个订阅接入 `uiSession.pendingInteractions`、会话标题和语言。
每个问题对象只订阅一次，按会话和对象身份校验有效性，通道为 `waterfall` 或 `rpc` 时进入列表。
退订清空展示快照、移除监听和计时器。弱引用保留同一对象的首次可答复时间及行号。
只在点击有效条目时调用 `uiWorkspace.openSession`。
不注册输入区插槽、提问答复器或审批通道。

## 验证

运行 `npm test` 和 `npm run check` 检查插件构建、类型与生命周期，使用 `npm pack --dry-run --json` 核对分发内容。
测试使用宿主服务替身，覆盖互斥停采、恢复、通道切换、时钟、失效入口、旧中控台和八语提示。
实机还需检查中控台与原生卡片跳转、详情页和深浅主题表现。
