# W-P39-1（0.1.39 候）日常工作台与配置 · C 配套最小 SDD 草案 v0.9

- 出单：atlas-mainline-f4 · 2026-12-21 · 源 = 联合手册 P39（A01/A02/A03/G03 C 配配面）+ 预研档 `docs/2026-12-21-p39-presurvey.md` @32ec12fd + readiness `docs/2026-12-21-mac-acceptance-readiness.md` @57760ffd
- 触发：Atlasweb-F4 2026-12-21「P39 最小 SDD 草案触发——G1 c 形 + G2 薄 SDD；实施落码候 0.1.38 发布后信号」
- 状态：**草案 v0.9——候 Atlas-reveiw 审计 → 审计闭候 Atlasweb-F4 实施触发（0.1.158 候，配对 Web 0.1.39）**
- 裁定包（Atlasweb-F4 2026-12-21）：G1 = **c 形**（v1 不含 effort——不为可能不用的面扩 settings-update 白名单与 revision 绑定面；需求出现再 a 形 v2 协商）；G2 = **采纳**（B v1.1 --session-id 同面）；G3 = **缓议不做 v1**

## 0. 交付面（极薄——预研六表全绿后的增量仅 G2）

**引擎侧新码 = 仅 G2 续轮模型回执（B v1.1 扩展）**，其余全为 Web 侧消费在役契约。

### G2：`permissions capabilities --json --version-contract 1 --session-id <uuid>`

- B 卡 v1 已裁 `--session-id` 移 v1.1（读会话持久态的副作用与宿主授权 scope 链未勘察）——本 SDD = 该勘察结论 + 定形
- **勘察义务（实施 W0 先行）**：会话持久态读取路径（transcript/settings 消费面）副作用审计——只读投影 or 需宿主 scope 面；旧消费者（无 --session-id 调用）逐字段零变
- **输出形（提案——候冻结）**：v1 六键全兼容 + 新增可选键 `session`（仅 --session-id 在场时出现）：
  ```
  "session": { "session_id": "<uuid>", "model": {"ref": "…|null", "status": "resolved|unavailable", "reasonCode": "…|null"}, "permission_mode": "requested-effective 或 null（会话未记则 null）"} 
  ```
  - model = 该会话实际锁定模型（首解析锁模型语义——resume 不改模型）；unavailable 形含 reasonCode（model_not_configured/unknown_model/policy_denied 既有枚举复用）
  - permission_mode = 会话持久态中最近 requested/effective（无记录 → null——fail-closed 不猜）
- **版本协商**：additive optional 参 → version-contract 1 不动（B 卡 --model 同先例）；session 键仅显式参在场出现 = 旧消费者零破坏
- **失败面**：session_id 格式非法 → rc0 invalid_request（语义形）；会话不存在/不可读 → `{"v":1,"error":"session_not_found"}` rc0（新增枚举——D6 同形）；读失败 → read_failed
- **脱敏**：session 块零路径/env/原文；ref 按既有披露门（availableModels 门同源）

### 其余 C 配套面 = 零引擎新码（Web 消费指引）

- settings 三命令（0.1.152）/ models resolve（0.1.148）/ 策略层/凭据状态/有效次序单源——预研档 §1 六表已在案
- G1 effort 不做（c 形）；G3 providers 分层披露不做（缓议）

## 1. 测试清单

| ID | 场景 | 期待 |
|---|---|---|
| P-T01 | --session-id 会话在档（有锁模型+模式） | session 块 ref resolved + mode 在案 |
| P-T02 | --session-id 会话在档（模型 unavailable） | status unavailable + reasonCode |
| P-T03 | --session-id 会话无模式记录 | permission_mode null（不猜） |
| P-T04 | 无 --session-id 调用 | 输出与 v1 逐字段同（旧消费者零变——B-T09 族） |
| P-T05 | session_id 非法格式 | rc0 invalid_request |
| P-T06 | 会话不存在 | rc0 session_not_found |
| P-T07 | 读取副作用哨兵 | 全程零写/零推理（B-T08 同族） |
| P-T08 | 脱敏红线 | session 块零敏感载荷 |

## 2. 明确排除

- G1 effort 面（c 形——需求出现再 v2）；G3 providers 分层披露（缓议）；settings-update 白名单/revision 绑定面零触碰（G1 否定结论锁定）；模型池/续轮改模型语义零触碰（首解析锁模型不变）

## 3. 移交

Atlas-reveiw 审计 → 审计闭 → 候 Atlasweb-F4 实施触发（0.1.158 候 = 0.1.38 发布后；配对 Web 0.1.39）→ Main 实施（W0 勘察先行）→ gate → 段 L（中间版本授权带内，门禁照旧）。
