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
| S1 | projectBlocks thinking 分支 | `case 'thinking'` → 守卫形（v1.2）：`typeof block.thinking === 'string' && block.thinking.length > 0` → `blocks.push({ kind:'thinking', text: block.thinking })`；**映射钉：`text` 取 `block.thinking`（源字段名非 `text`）**；`signature` **零外泄**（不出 projectBlocks 输出、不入 wire）；**空串/非 string 不投影（对齐 :72 pushText 既有守卫惯例，消 web-code 注记噪音）** | 单测：thinking 块 → `{kind:'thinking', text}` 且输出 deep-equal **不含 signature 键**；空串/undefined 不产生块（判据 v1.2 同翻） |
| S2 | BlockSchema 第三块型 | `ThinkingBlockSchema = z.strictObject({ kind: z.literal('thinking'), text: z.string() })` 入判别联合（:129）；**wire 无 signature 字段**（strict 拒收即隔离的 wire 级断言）；text 无界同 TextBlockSchema 形（resourceLimit 面自然覆盖） | 契约测试（AtlasCode 侧可判）：合法 thinking 块 parse PASS；`{kind:'thinking', text, signature:'…'}` strict **拒收**；ProjectionMessageSchema.blocks 数组含 thinking 块全 schema round-trip |
| S3 | ~~E2E-10 契约腿同步~~ **v1.2 归属重划** | **E2E-10 真身 = AtlasWeb 侧** `apps/atlasweb/test/e2e/e2e-10-contract-validation.test.ts`（按 carrier pin 版本 strict parse 活流量）——AtlasCode gate 不可评估，**移入 §5 后链**（AtlasWeb 0.1.9 gate 评估）；AtlasCode 本波判据面 = S2 schema 单测 | 本波 gate 判据 = S1+S2+S4 全可判（判据预注册可判性修复）；E2E-10 引用双锚：文件名小写 `e2e-10-…` + describe 大写 `E2E-10`（单锚 grep 会漏） |
| S4 | 零回归 + 注释群同步 + **S4-add 剥除臂（v1.3）** | 非 thinking 块投影行为逐字不变（text/tool_use/未知 type 既有路全不动）；**过时注记随手 sync（v1.2 注记 2）**：projection.ts:30 头注/:92 注 + replayScan.ts:76-79 剥除注（「其余块型只留 type」）增 thinking 形；**S4-add（v1.3，F4 裁定采）：`stripContent` 增 thinking 臂**——`case 'thinking': return { type:'thinking', thinking: (typeof rec.thinking === 'string' && rec.thinking.length > 0) ? '\u0000' : '' }`（占位法对齐 text 臂 :91-94 + 字符串臂 :84 同款 \u0000 空性守恒；消 S1 入场引发的分页/全量页序漂移——replayPaging.ts:241 effective 链过滤在 skeleton 上跑 `projectBlocks(m).length>0`，:23-25 渲染 parity 契约明文） | 全 suite + tsc 零回归；未知 type 行为（现状静默丢）不变——本波不扩 unknown 块语义；**S4-add 判别测试**（tests/unit/web-session-replay-paging.test.ts 域）：skeleton thinking-only 消息 effective 链不丢位 + **占位零原文泄漏断言**（skeleton 面占位值恒 `'\u0000'`，任何路径不得携带原文 thinking 字段值出 skeleton；渲染面零占位——:25 skeleton 只用于链/可渲染性判定） |

## §3 约束与自决

1. **投影层转写原则（v1.2 勘定）**：carrier 只做块型映射（thinking→text 转写），**有值即转写、空值不投影**（对齐 :72 pushText 守卫惯例——空串无内容可忠实，照发只会造 web-code 注记噪音；Atlas-reveiw 建议 1 采讫）；下游 web-code fail-closed 钉保持为纵深防御，不冲突。
2. **signature 隔离三层钉**：projectBlocks 输出无 signature 键（单测 deep-equal）+ wire schema 无 signature 字段（strict 拒收腿）+ 下游永不可得（前两层合成保证）。signature 系引擎验签 token 非用户内容（Atlas-reveiw W-USE-3 v1.1 建议 2 直证钉）。
3. **未知块语义不动**：本波只增 thinking 分支，unknown type 现状（静默丢）维持——扩语义另行立波。
4. **S4-add 占位法（v1.3）**：stripContent thinking 臂用 `\u0000` 占位保块数守恒——非新设计，系既有空性守恒法（text 臂 + 字符串臂）延拓到 thinking 块；占位只进序数计算面（replayPaging :25 明文 skeleton 只用于链/可渲染性判定），渲染面零占位。
5. 报裁项：无（判据面自洽；授权面见 §4）。

## §4 版本与授权

- 版本 = **AtlasCode 0.1.141**（bump 先行，V1 先例；候选自 bump 后树建）。
- **授权面（v1.1 勘正）**：0.1.141 在 **pre-0150 带状授权**内（用户 2026-12-03 03:36Z 亲键「在150 patch版本之前发布你执行处理，我直接授权」= 0.1.141–0.1.149 发布步 Main 直接执行；0.1.150 起恢复新鲜亲署）——**发布步不停点候签**；**授权非跳门维持**：gate 判定单回票 Atlasweb-F4 复核 + 采认双在案后方可发布。
- gate 照跑（release-governance）；判定单回票 Atlasweb-F4 复核（发起方判据点核）。

## §5 跨仓后链（AtlasWeb 侧，归 atlasweb-main，Atlasweb-F4 调度）

AtlasCode 0.1.141 npm 发布 → AtlasWeb web-host carrier pin bump（0.1.131→0.1.141）+ W-USE-3 S1/S2 pw 验收腿补（合成 fixture 直写转录种子，v1.1 钉）+ **E2E-10 契约腿同步（v1.2 移入）：样例集增 thinking 块 + wire 级 signature 缺席断言腿**（seed 转录含 `{type:'thinking',thinking,signature}` 块 → replay strict parse PASS → **响应字节零 `signature` 子串**——layer 1 端到端积分证明，比拒收样例更强且可执行；集成级无 signature 注入路径：layer 1 构造层即丢弃，恰是被测性质）→ AtlasWeb 0.1.9（带内授权）→ live :8940 升级 → 思考面板点亮。

## §6 审视记录

| 点 | 自决 | 理由 |
|---|---|---|
| 1 | 映射钉在 carrier 落（VM.text=block.thinking） | 缝位根因在 carrier；钉在缝位修复点最稳，下游零重译 |
| 2 | signature 不入 wire（schema 层隔离） | 验签 token 非用户内容；strict 拒收 = 可执行断言，优于约定 |
| 3 | 空值不投影守卫形（v1.2 勘定，原「空串照发」否决） | Atlas-reveiw 建议 1 采讫——对齐 :72 pushText 惯例 + 消 web-code 注记噪音 + 消 undefined 变体；忠实转写限于有值面 |
| 4 | 0.1.141 发布步按 pre-0150 带执行（v1.1 勘正） | 用户 2026-12-03 亲键 pre-0150 带状授权在案（l4-auth 账）；授权非跳门——gate 回票 F4 复核维持 |
| 5（v1.2） | S3 归属重划：E2E-10 移后链，本波判据 = S1+S2+S4 全可判 | Atlas-reveiw 必改 1 采讫——判据预注册可判性（E2E-10 真身 AtlasWeb 侧，AtlasCode gate 不可评估） |
| 6（v1.2） | E2E-10 新腿 = wire 级 signature 缺席断言 | Atlas-reveiw 必改 1(b)——集成级无 signature 注入路径（layer 1 即丢弃），缺席断言是 layer 1 的端到端积分证明 |
| 7（v1.3） | S4-add stripContent thinking 剥除臂（占位法） | 实施Main 预注册外发现，F4 三点点核成立（S1 入场破坏 replayPaging :23-25 渲染 parity 契约：thinking-only 消息全量路 1 块 vs 分页 skeleton 路 0 块滤出链→页序漂移用户可见）；修形=既有占位法延拓非新设计；纪律样本：候回票未擅动 |

## §7 变更记录

- 2026-12-03 v1 出稿（Atlasweb-F4）→ AtlasCode 架构实施Main 落码开工 + Atlas-reveiw 并行审计（Critical 折 gate 前）+ atlas-mainline-f4 知会。
- 2026-12-03 v1.1：§4 授权面勘正——出稿时 pre-0150 带状授权（用户 2026-12-03 03:36Z 亲键）已确立而我引用滞后；0.1.141 在带内（0.1.141–0.1.149），发布步不停点候签，gate 回票 F4 复核 + 采认双在案照旧。
- 2026-12-03 v1.2：Atlas-reveiw 跨仓审计折入（**方向 PASS**；兼容面担忧定谳=成立：producer/schema 同包同版 + AtlasWeb 运行时零 zod parse，strict 仅 gate/测试面，无整投影拒收生产风险）——**必改 1** S3 归属重划（E2E-10 真身 AtlasWeb 侧 → 移 §5 后链 + wire 级 signature 缺席断言腿）+ **建议 1** 空值不投影守卫形（S1 判据同翻）+ 注记 2 注释群同步入 S4 + 注记 3 E2E-10 双锚。建议 2（授权账）v1.1 已毕。
- 2026-12-03 v1.3：**S4-add 折入（实施Main 预注册外发现，F4 裁定采）**——stripContent 增 thinking 剥除臂（`\u0000` 占位法对齐 text 臂/字符串臂先例），消 S1 入场引发的 replay 分页/全量页序漂移（渲染 parity 契约 replayPaging.ts:23-25 明文）；判别测试 + 占位零原文泄漏断言入 S4 判据。
