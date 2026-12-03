# 跨仓工单：carrier thinking 块投影缝位波（AtlasWeb W-USE-3 S1/S2 缝位修复）

出稿 = Atlasweb-F4（2026-12-03，跨仓需求发起方）。落码 = AtlasCode 架构实施Main；gate 照跑；Atlas-reveiw 并行审计。
驱动面：AtlasWeb W-USE-3 工单（`AtlasWeb docs/2026-12-03-wuse3-thinking-regen-ticket.md` @7fe0e96 v1.2）——S1 思考面板 / S2 思考直播缝位于本波，双仓同源。

## §0 活码重核（F4 已实证三点，2026-12-03 @ master）

1. **carrier projectBlocks 零 thinking 处理**：`src/atlascode/web/projection.ts:68` projectBlocks 仅映射 `type==='text'`→`{kind:'text'}`（:73）与 `type==='tool_use'`→`{kind:'activity'}`（:90）；**全文件 grep thinking = 0**——thinking 块（kernel `ThinkingBlock = {type:'thinking'; thinking; signature}`，`src/kernel/types/message.ts:31`）被**静默丢弃**（连 unsupported 注记都无）。
2. **wire contract 零第三块型**：`src/kernel/protocol/webSessionV0.ts:129` `BlockSchema = z.discriminatedUnion('kind',[TextBlockSchema, ActivityBlockSchema])`——host 侧注入 thinking 块会被 zod strict parse（E2E-10 腿）拒收。
3. **共享源双路丢弃**：execution kernel 与 replay 共享同一 projectBlocks 源——replay 与 follow/turn-completed replacement 两条路在同一点丢 thinking。下游消费方 AtlasWeb web-host（pin carrier 0.1.131，registry 最新 0.1.140 同形）全程收不到思考内容。

## §1 规格设计

| # | 能力 | 规格 | 验收判据 |
|---|---|---|---|
| S1 | projectBlocks thinking 分支 | `case 'thinking'` → `blocks.push({ kind:'thinking', text: block.thinking })`；**映射钉：`text` 取 `block.thinking`（源字段名非 `text`）**；`signature` **零外泄**（不出 projectBlocks 输出、不入 wire） | 单测：thinking 块 → `{kind:'thinking', text}` 且输出 deep-equal **不含 signature 键**；空串照发原样（投影层忠实转写，呈现策略归下游） |
| S2 | BlockSchema 第三块型 | `ThinkingBlockSchema = z.strictObject({ kind: z.literal('thinking'), text: z.string() })` 入判别联合（:129）；**wire 无 signature 字段**（strict 拒收即隔离的 wire 级断言）；text 无界同 TextBlockSchema 形（resourceLimit 面自然覆盖） | 契约测试：合法 thinking 块 parse PASS；`{kind:'thinking', text, signature:'…'}` strict **拒收**；ProjectionMessageSchema.blocks 数组含 thinking 块全 schema round-trip |
| S3 | E2E-10 契约腿同步 | 契约腿样例集增 thinking 块（含拒收样例） | E2E-10 全绿含新样例 |
| S4 | 零回归 | 非 thinking 块投影行为逐字不变（text/tool_use/未知 type 既有路全不动） | 全 suite + tsc 零回归；未知 type 行为（现状静默丢）不变——本波不扩 unknown 块语义 |

## §3 约束与自决

1. **投影层忠实转写原则**：carrier 只做块型映射（thinking→text 转写），不裁剪内容、不做呈现策略（空串/折叠归下游 AtlasWeb web-code，其 v1.1 已钉空串 fail-closed 回退）。
2. **signature 隔离三层钉**：projectBlocks 输出无 signature 键（单测 deep-equal）+ wire schema 无 signature 字段（strict 拒收腿）+ 下游永不可得（前两层合成保证）。signature 系引擎验签 token 非用户内容（Atlas-reveiw W-USE-3 v1.1 建议 2 直证钉）。
3. **未知块语义不动**：本波只增 thinking 分支，unknown type 现状（静默丢）维持——扩语义另行立波。
4. 报裁项：无（判据面自洽；授权面见 §4）。

## §4 版本与授权

- 版本 = **AtlasCode 0.1.141**（bump 先行，V1 先例；候选自 bump 后树建）。
- **授权面（v1.1 勘正）**：0.1.141 在 **pre-0150 带状授权**内（用户 2026-12-03 03:36Z 亲键「在150 patch版本之前发布你执行处理，我直接授权」= 0.1.141–0.1.149 发布步 Main 直接执行；0.1.150 起恢复新鲜亲署）——**发布步不停点候签**；**授权非跳门维持**：gate 判定单回票 Atlasweb-F4 复核 + 采认双在案后方可发布。
- gate 照跑（release-governance）；判定单回票 Atlasweb-F4 复核（发起方判据点核）。

## §5 跨仓后链（AtlasWeb 侧，归 atlasweb-main，Atlasweb-F4 调度）

AtlasCode 0.1.141 npm 发布 → AtlasWeb web-host carrier pin bump（0.1.131→0.1.141）+ W-USE-3 S1/S2 pw 验收腿补（合成 fixture 直写转录种子，v1.1 钉）→ AtlasWeb 0.1.9（带内授权）→ live :8940 升级 → 思考面板点亮。

## §6 审视记录

| 点 | 自决 | 理由 |
|---|---|---|
| 1 | 映射钉在 carrier 落（VM.text=block.thinking） | 缝位根因在 carrier；钉在缝位修复点最稳，下游零重译 |
| 2 | signature 不入 wire（schema 层隔离） | 验签 token 非用户内容；strict 拒收 = 可执行断言，优于约定 |
| 3 | 空串照发（carrier 忠实转写） | 分层职责：carrier=转写，web-code=呈现策略（fail-closed 已钉） |
| 4 | 0.1.141 发布步按 pre-0150 带执行（v1.1 勘正） | 用户 2026-12-03 亲键 pre-0150 带状授权在案（l4-auth 账）；授权非跳门——gate 回票 F4 复核维持 |

## §7 变更记录

- 2026-12-03 v1 出稿（Atlasweb-F4）→ AtlasCode 架构实施Main 落码开工 + Atlas-reveiw 并行审计（Critical 折 gate 前）+ atlas-mainline-f4 知会。
- 2026-12-03 v1.1：§4 授权面勘正——出稿时 pre-0150 带状授权（用户 2026-12-03 03:36Z 亲键）已确立而我引用滞后；0.1.141 在带内（0.1.141–0.1.149），发布步不停点候签，gate 回票 F4 复核 + 采认双在案照旧。
