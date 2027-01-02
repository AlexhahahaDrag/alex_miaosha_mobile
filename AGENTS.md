## ⚡ 分级执行指令（Execution Modes - 最高优先级）

本项目采用**双轨分级执行机制**，默认开启极速模式以保证敏捷开发响应速度：

1. **极速模式（Fast Execution — 默认行为）**
   - **适用范围**：常规页面样式调整、单点 Bug 修复、局部逻辑修改、组件细节微调、明确的单文件或小范围需求。
   - **执行规范**：
     - **直接修改代码**：精准定位后立即修改目标代码，**禁止**先生成 Implementation Plan Artifact 并停下等待 `Proceed`。
     - **免自动全量跑测**：**不要**自动运行全量 Vitest 或 Maven 测试（仅在涉及复杂核心算法或用户明确要求时，按需只跑单个受影响的测试文件）。
     - **免同步知识库**：**不要**自动读写 `my_alex_brain` 知识库。
     - **免浏览器自动走查**：**不要**强制启动浏览器（`chrome-devtools-mcp`）进行截屏走查。
     - **代码红线不降级**：极速模式下仍须严格遵守代码工程红线（ID 字符串防精度丢失、响应解构、禁止重复手动 `import`、`DateUtils` 时区安全等）。

2. **完整流程（Full Workflow — 仅按需显式触发）**
   - **触发条件**：仅当用户明确指令**「完整流程」**、**「规划方案」**、**「先出方案」**、**「/plan」**，或任务涉及**全新独立大模块开发 / 数据库表结构设计 / 跨端重大 API 契约重构**时触发。
   - **执行规范**：严格执行「输出 Plan Artifact 停下等待 `Proceed` ➔ 按测试金字塔执行测试验证 ➔ 同步更新 `my_alex_brain` 知识库 ➔ 浏览器工具视觉走查」。

---

## Learned User Preferences

- 用户说「git提交代码」时，默认执行 **commit + push 到 GitHub (`origin`)**（推送到当前分支的 remote tracking branch，不推 `gitee`）；仅当用户明确说「只 commit / 不要 push」时才跳过 push。
- 用户说「git提交代码并发布版本」时，默认执行 **commit + push 当前分支到 GitHub (`origin`) → 切换到 `master` 合并当前分支（先同步 `origin/master` 与 `gitee/master` 避免冲突/分叉）→ 同时推送 `origin/master`（GitHub）与 `gitee/master`（Gitee）→ 切回原分支 → 自动校验并兜底触发 Drone CI**（推完 `gitee/master` 后检查服务器 Drone 是否已为最新提交生成构建；若 Gitee Webhook 异常未触发，则通过服务器 `127.0.0.1:8612` Drone API 自动触发对应仓库 `master` 构建并汇报构建号，严禁打印任何凭据）。三端 Gitee remote 均为 `gitee`（移动端 `https://gitee.com/AlexhahahaDrug/alex_miaosha_mobile.git`）。

---

## Knowledge Base (my_alex_brain)
- 本项目在专属全栈知识库 `F:\workplace\project\myself\my_alex_brain` 中维护了完整的工程规约（`01-Standards/移动端开发规则与适配规约.md`）与各垂直业务功能包（`02-Features/` 下各模块的 PRD、TechSpec 与避坑SOP）。
- **【完整流程触发】**仅在完整流程或发生重大业务契约、核心交互范式变更时，同步更新 `F:\workplace\project\myself\my_alex_brain` 对应功能包或规范文档；常规极速修改免自动更新。

