# AtlasCode 0.1.185 合体发布门禁

冻结源提交 `798011ec5ae7ae2acfb407c243962142e26db82c`。归档 SHA-256 `56fb003d5f98314c1e2d9295c86101ffd751dfda6e2b8efb9a4aa60f6076531c`，安装 CLI SHA-256 `19b60b06ed678f5dafbfb3ad70be775f8d319983a8c0b188f0fb0d4ab2a5dbf8`。TUI 与 AtlasWeb 预发门禁使用同一个 AtlasCode 包，Web 内置载体也由该包重建。

| 范围 | 结果 |
| --- | --- |
| TUI 同包验收 | 20 格全部通过，追加审批 7 项、60×16 三类中断、100 任务执行历史、显式调试正控及 13 项既有判据通过。6 项真实会话与任务闭环通过。 |
| AtlasWeb 同包验收 | 严格 Chromium 20 项加工作区 29 项通过。包括续聊正文流式、可核对的普通 Agent 审批及手动停止、评审 UUID 绑定及真实检查退出码。 |
| AtlasCode 源码 | 597 个文件，离线 7,270 项通过、14 项跳过、0 失败。依赖安装 8 项与真实模型补验单独通过。类型、lint、发布载体和公开入口通过。 |
| 模型范围 | 所有 52 次真实转发均为 `glm-5.3-flash`，夹具在隔离网络内运行。 |

验证中将旧版 PTY 启动占位、沙箱嵌套和浏览器 npm 缓存调整为隔离环境可用的配置，原测试断言复验通过。放行前候选字节不变。CP1 和 AC06 继续暂停，AC16 调度隔离不在发布范围内。验收证据位于 `/home/vince/verification/AtlasCode/release-0.1.185-combined/` 与 `/home/vince/verification/AtlasWeb/atlascode-0.1.185-pairing/`。
