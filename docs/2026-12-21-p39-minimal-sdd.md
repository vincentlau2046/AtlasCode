# W-P39-1（0.1.39 候）日常工作台与配置 · C 配套最小 SDD v1.0（审计必改 2 + 落钉 3 折入；候复核闭）

- 出单：atlas-mainline-f4 · 2026-12-21 · 源 = 联合手册 P39（A01/A02/A03/G03 C 配配面）+ 预研档 `docs/2026-12-21-p39-presurvey.md` @32ec12fd + readiness `docs/2026-12-21-mac-acceptance-readiness.md` @57760ffd
- 触发：Atlasweb-F4 2026-12-21「P39 最小 SDD 草案触发——G1 c 形 + G2 薄 SDD；实施落码候 0.1.38 发布后信号」
- 状态：**v1.0——审计必改 2（两形单源对齐 Resolution/回执对象形 + 失败拆分/闭集表）+ 落钉 3（哨兵扩面/锁模型运行时实证/判定单并腿）折入；候 Atlas-reveiw 复核闭 → 实施候 0.1.38 发布后触发（0.1.158 候，配对 Web 0.1.39）**
- 裁定包（Atlasweb-F4 2026-12-21）：G1 = **c 形**（v1 不含 effort——不为可能不用的面扩 settings-update 白名单与 revision 绑定面；需求出现再 a 形 v2 协商）；G2 = **采纳**（B v1.1 --session-id 同面）；G3 = **缓议不做 v1**

## 0. 交付面（极薄——预研六表全绿后的增量仅 G2）

**引擎侧新码 = 仅 G2 续轮模型回执（B v1.1 扩展）**，其余全为 Web 侧消费在役契约。

### G2：`permissions capabilities --json --version-contract 1 --session-id <uuid>`

- B 卡 v1 已裁 `--session-id` 移 v1.1（读会话持久态的副作用与宿主授权 scope 链未勘察）——本 SDD = 该勘察结论 + 定形
- **勘察义务（实施 W0 先行）**：会话持久态读取路径（transcript/settings 消费面）副作用审计——只读投影 or 需宿主 scope 面；旧消费者（无 --session-id 调用）逐字段零变；**跨域归属 outcome**（--session-id 现无归属判定面——跨工作区/跨用户会话探测：scope_denied 或并入 session_not_found〔A 卡 S04 防存在性探针同形先例〕——勘察未钉形前该面不放行实施）；**首解析锁模型运行时实证**（落钉 2——resume 带 --model 显式参时行为：锁模型胜出抑或重解析，静态读面结论不代运行时；P-T01 判据依赖此）
- **输出形（v1.0 审计必改 1 折入——两形单源对齐）**：v1 六键全兼容 + 新增可选键 `session`（仅 --session-id 在场时出现）：
  ```
  "session": {
    "session_id": "<uuid>",
    "model": <契约 v1 Resolution 逐字复用>,
    "permission_mode": {"requested": "…", "effective": "…"} | null
  }
  ```
  - **model = 契约 v1 Resolution 单源逐字复用**（`{status:'resolved', ref, reasonCode, credentialStatus} | {status:'unavailable', reasonCode}`——docs/model-config-schema-v1.md:10 既有形，零自创第二形；credentialStatus 三源并集在役现成——续轮核对恰需凭据现态）
  - **permission_mode = 回执 v1 对象形逐字复用** `{requested, effective}` 双字段（无记录 → null——fail-closed 不猜）
  - **披露门拒行为钉（必改 1b）**：session.model 投影经 resolve 同一披露门——门拒时 `status:'unavailable', reasonCode:'policy_denied'`（ref 不发——与 resolve 披露门同形）
- **版本协商**：additive optional 参 → version-contract 1 不动（B 卡 --model 同先例）；session 键仅显式参在场出现 = 旧消费者零破坏（P-T04 承载）
- **失败面（v1.0 审计必改 2 折入）**：
  - session_id 格式非法（语义违规）→ rc0 invalid_request
  - **uuid 合法但无记录 → `session_not_found` rc0**（防存在性探针——跨域归属候 W0 勘察钉〔scope_denied 或并入〕）
  - **有记录但读/解析失败 → `read_failed` rc0**（拆分归位：与 session_not_found 互斥——「不可读」不再混映两值）
  - **capabilities 命令族失败枚举闭集表（必改 2b，与 A 卡 §2.4 成族）**：`invalid_request | session_not_found | read_failed`（全域 rc0 业务形；argv 语法形 rc2；内部 rc1——三形分界与 A 卡 §2.4 同文）
- **脱敏**：session 块零路径/env/原文；ref 按既有披露门（availableModels 门同源——行为已钉上）

### 其余 C 配套面 = 零引擎新码（Web 消费指引）

- settings 三命令（0.1.152）/ models resolve（0.1.148）/ 策略层/凭据状态/有效次序单源——预研档 §1 六表已在案
- G1 effort 不做（c 形）；G3 providers 分层披露不做（缓议）

## 1. 测试清单（v1.0 审计折入后形）

| ID | 场景 | 期待 |
|---|---|---|
| P-T01 | --session-id 会话在档（有锁模型+模式；resume 带 --model 运行时实证后钉判据） | session.model = 契约 v1 Resolution resolved 形（ref/reasonCode/credentialStatus）+ permission_mode {requested,effective} 在案 |
| P-T02 | --session-id 会话在档（模型 unavailable） | status unavailable + reasonCode（contract v1 枚举复用，无 ref） |
| P-T02b | 披露门拒（会话模型在 allowlist 外） | status unavailable + reasonCode policy_denied（ref 不发——必改 1b 行为钉） |
| P-T03 | --session-id 会话无模式记录 | permission_mode null（不猜） |
| P-T04 | 无 --session-id 调用 | 输出与 v1 逐字段同（旧消费者零变——B-T09 族） |
| P-T05 | session_id 非法格式（语义违规） | rc0 invalid_request |
| P-T06 | uuid 合法无记录 | rc0 session_not_found（防存在性探针形） |
| P-T06b | 有记录但读/解析失败 | rc0 read_failed（与 session_not_found 互斥拆分） |
| P-T07 | 读取副作用哨兵（落钉 1 扩面） | 六计数哨兵（fs/会话/模型/工具/MCP/Hooks/网络）+ **锁文件零创建 + transcript/config mtime 不变**（读会话态路径副作用实证腿） |
| P-T08 | 脱敏红线 | session 块零敏感载荷 |

## 2. 明确排除

- G1 effort 面（c 形——需求出现再 v2）；G3 providers 分层披露（缓议）；settings-update 白名单/revision 绑定面零触碰（G1 否定结论锁定）；模型池/续轮改模型语义零触碰（首解析锁模型不变）

## 3. 移交与判定单并腿（落钉 3）

Atlas-reveiw 审计 → 审计闭 → 候 Atlasweb-F4 实施触发（0.1.158 候 = 0.1.38 发布后；配对 Web 0.1.39）→ Main 实施（W0 勘察先行：副作用审计 + 跨域归属 outcome 钉形 + 锁模型运行时实证）→ gate（**判定单并腿：help Δ=--session-id 进 help、session 键 schema、失败枚举族表与 A/B 卡同单对账——0.1.158 各版各单**）→ 段 L（中间版本授权带内，门禁照旧）。

## 4. 审计记录（Atlas-reveiw 2026-12-21：有条件通过——必改 2 + 落钉 3，v1.0 折入）

- **必改 1（已折 §0-G2 输出形）**：① session.model = 契约 v1 Resolution 单源逐字复用（`{status:'resolved', ref, reasonCode, credentialStatus} | {status:'unavailable', reasonCode}`——零自创第二形）+ permission_mode = 回执 v1 对象形复用 + **披露门拒行为钉**（门拒 → unavailable/policy_denied，ref 不发）
- **必改 2（已折 §0-G2 失败面）**：a「不可读」拆分归位（无记录 session_not_found vs 读/解析失败 read_failed 互斥）+ b capabilities 命令族失败枚举闭集表（invalid_request|session_not_found|read_failed，rc0/rc2/rc1 三形与 A 卡同文）；**跨域归属 outcome 预留**（scope_denied 或并入 session_not_found 防存在性探针——W0 勘察钉形前不放行）
- **落钉 1（已折 P-T07）**：哨兵面扩 = 六计数 + 锁文件存在性 + transcript/config mtime 不变
- **落钉 2（已折 §0-G2 勘察义务）**：首解析锁模型语义运行时实证（resume 带 --model 显式参行为——P-T01 判据依赖）
- **落钉 3（已折 §3）**：判定单并腿（help Δ/session 键 schema/失败枚举族表——0.1.158 各版各单对账）
- 五焦点结论：①形漂移已修（单源对齐）②additive 协商成立 ③闭集表已落 ④哨兵面已扩 ⑤排除面零冲突（G1 否定锁定 = 保护性排除，维持 0.1.152 冻结闭集）
