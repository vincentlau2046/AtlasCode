# Web 0.1.x · AtlasCode 公共协议线规格 v1（共享事实源）

本文是 W44–W48 五张 Code 卡共同引用的协议线规格。各卡只写自己的差异面，argv、stdin/stdout、退出码、枚举、脱敏和旧端兼容一律以本文为准。各卡与本文冲突时，先停下登记，不允许单侧改写。

## 1 · 查询类命令退出码纪律（D6）

所有 `atlas <domain> ...` 新增公共查询或变更命令统一采用 D6 退出码表：

| 退出码 | 语义 | stdout | 消费判据 |
|---|---|---|---|
| 0 | 传输层成功，业务结果在 JSON 内 | 恰好一行 JSON，`{v:1, ...}` | 校验 `v===1` 且无 `error` 字段，`error` 在场即业务失败 |
| 2 | argv 语法错误（缺旗标、非法值、版本不支持） | 空 | stderr 单行人读信息，Web 视为调用代码错误 |
| 1 | 非预期内部错误 | 空 | stderr 单行人读信息，Web 显示失败并可重试 |

业务失败形：`{"v":1,"error":"<closed_code>", ...可选补充字段}`，`error` 取值来自各卡冻结的封闭枚举，禁止自由字符串。`atlas tasks executions get` 与 `list`（0.1.170 在役）按本表核对。

## 2 · stdin 与 fd 3 纪律

- 写操作 stdin：单条 JSON，≤256 KiB（checkpoint restore ≤64 KiB），5 秒未 EOF 即按业务失败处理。键集合封闭，未知键拒绝。
- 密钥面：涉及凭证的命令（`settings-test`、含密钥的 `settings-update`）密钥经 fd 3 传入（32 字节原始密钥字节），stdin、stdout、argv、env 均不得出现密钥明文。
- 只读命令不读 stdin、不写文件、不创建目录。

## 3 · 版本协商

- 每条公共命令带 `--json` 与 `--version-contract <n>`（必带）。不支持的未来版本号返回 rc2，stderr 说明支持值。
- stream-json 新事件走显式旗标协商（如 `--run-events-version 1`），默认关闭。未请求的新事件不得出现在旧消费者的流里。
- 契约版本写在文档头与响应 `v` 字段，两端文档引用同一版本号。

## 4 · 脱敏面（全部命令通用）

响应不得包含：apiKey 或其明文派生、完整配置文件路径、环境变量值、raw 诊断正文、私有推理。允许：`hasKey` 布尔、`credential_status: 'unverified'|'missing'`、来源类别、带 `truncated:true` 的截断摘要。凡未实测验证的凭证状态一律报 `unverified`，禁止虚构 `verified`。

## 5 · 域规则（cli 层）

- `cli` 域不得 import `tui` 域（DEP-3）。纯读取逻辑放 `engine`、`memory` 或 `kernel`，由 cli 薄适配调用。
- 新命令通过 `src/atlascode/cli.ts` 早期拦截分发（镜像 `mcp inventory` 与 `tasks list` 先例），在 TUI 和 headless 引导之前返回，保证零扩展、零 Hook、零 MCP 副作用。
- 封闭 `source` 枚举：`user|project|local|policy|plugin|builtin|unknown`；封闭 `scope` 枚举：`user|project|session|managed`。
- 列表类命令允许 `partial_errors:[{id, code}]` 表达局部失败，不因单条损坏失败整个列表。

## 6 · 测试与发布纪律

- 每步 RED 转 GREEN：先在 `tests/unit/` 写失败断言，再做最小实现，`bun test --isolate tests/unit/<file>.test.ts` 复跑。
- 发布按 [release-governance](release-governance.md) 段 L 硬门：e2e `GATE-PASS` 报告与 f4 验收信号齐备后才 bump、tag、目录内 `npm publish`（禁止 `npm publish <tgz>`），随后 `@atlaswork` 单组织清洁安装验收，commit 与 tag 推送 GitHub origin 和 GitCode gitcode 双远端。
- 每个配对版本发布后，锁定行写入 Web 仓 `docs/upstream-pairing.md`，内容为 Code 版本、发布 commit、tag、`dist.shasum`、`dist.integrity`、安装后 `cli.js` 的 sha256 与 size、Web 版本、联合验收报告路径。
