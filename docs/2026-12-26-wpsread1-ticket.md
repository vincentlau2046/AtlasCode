# W-PSREAD-1 settings-read 无损门定位显文+投影韧性工单 v0.9（草案，候 Atlas-reveiw 预审）

- 日期：2026-12-26；起草：F4；实施腿：Code Main（产品代码卡，恢复常态流）
- 来源：atlasweb-main W45 卡 1 勘察实勘发现转来（live :8940 provider 设置读取面 exit 1 空 stdout）；**F4 独立复现 + 前提订正后定谳**（见 §0④）。

## §0 活码重核（2026-12-26 F4 独立勘定，probe cfg 副本集 job tmp sr-repro）

- 门实锚：`src/cli/handlers/providerSettings.ts:394-395`——D4「不可无损表达 → exit 1 stdout 空（禁伪造空表）」；throw 源 = `buildProviderSettingsReadResponse`（`src/cli/providerSettingsCore.ts`）ProviderSettingsCorruptionError。
- ① live cfg 副本（cp 自 `/home/vince/.local/share/atlasweb-live/cfg`，mtime Dec 22 恒定）probe：rc=1 `configuration cannot be represented losslessly`——复现成立。
- ② **全键排除扫描**（11 顶层键逐个去）：**`providers` = 唯一触发键**（去 providers → rc=0 583B；去其余任一键均 rc=1）。
- ③ 下钻：qianfan 独立格 rc=0（干净）；iff 独立格 rc=1；iff-no-models rc=0；**iff.models[4]/[5] = 完全重复条目**（`{"id":"glm-5.3","name":"glm-5.3","contextWindow":256000,"maxTokens":32000}` × 2）——去任一 → rc=0。
- ④ **根因**：read 投影按 model id 键化 → 重复 id 塌缩 = 无损不可能 → D4 fail-closed **触发正确**（门履职，非误报）；**缺陷面 = 爆炸半径失比**（单条重复 id → 整面不可读〔双 provider 全字段〕+ stderr 无定位显文，用户零诊断路径）。
- ⑤ **web lane 前提订正**：转来结论「触发域 = model×modelRoles 组合」**证伪**——live cfg 去 model 仍败、去 modelRoles 仍败（②直证）；其「去任一即过」观测基于漂移前提（cfg mtime Dec 22 恒定，同文件上该结论不可能成立）。合成简化 cfg（裸串 roles）亦不复现。
- 复现仪器注记：settings-read 契约形 = `models settings-read --json --schema-version 1` + **fd3 密钥管道（须 FIFO/socket 32 字节 EOF，普通文件设计性拒绝）**——probe 用 mkfifo+写端先行形。

## §1 修形方向

- **方向 A（主形）= D4 定位显文**：CorruptionError 携带最小定位（provider 名 + 重复 model id / 不可表达域），stderr 单行 `configuration cannot be represented losslessly: providers.iff.models duplicate id "glm-5.3"` 形。exit 1 空 stdout 契约形不动（D4 语义保真）。
- **方向 B（候裁）= 投影韧性**：models 投影改数组保序形（重复 id 可读可回写，round-trip 保真）——爆炸半径收敛（整面砖化 → 单条目降级）；**D4「无损」契约边界候 review 裁**（投影语义变更 = 跨消费者破坏面核：AtlasWeb settings 面消费形）。裁 B 则 A 并入（定位显文仍要）。
- **方向 C（主形伴生）= 写面防再入**：settings-update 拒 duplicate-id 条目（写面校验，invalid 显文）；存量 duplicate 条目 remediation **候用户**（cfg 用户资产禁自动改写——孤儿清理同纪律）。
- **否决备案**：fail-open（重复 id 静默塌缩可读）——违 D4 禁伪造空表裁定，不采。

## §2 判据

- 判别腿 = §0 全矩阵进测（合成 4 格 + live 副本 3 格 + 排除扫描格 + 重复条目格 RED→GREEN 对拍：修后重复条目格 = A 形定位显文 rc=1 / B 形若采 rc=0 内容保真）。
- canon 全绿维持（6295/0）；tsc rc0；改面 lint 0。
- live cfg 零触碰（probe 全走副本）；fd3 FIFO 仪器形进测试夹具。

## §3 流形

- 产品代码卡：工单 v0.9 → Atlas-reveiw 预审 → F4 终审双签 → Main 实施 → gate 定向 → 合入；随下自然版段 L（settings-read 属发布契约面，B 若采则段 L 必走直验三形）。
- Web 侧协同：卡 1 fail-visible 兜底（atlasweb-main 已案）与本卡解耦推进，零阻塞。

## §4 验收清单（gate 前）

- [ ] §0 实锚复核（门源/重复条目/矩阵格 vs 树）
- [ ] A 形定位显文 + 判别腿 RED→GREEN
- [ ] B 形若采：round-trip 保真直证 + 消费面破坏面核记录
- [ ] C 形写面校验 + invalid 显文
- [ ] canon 全量 0 fail 维持
- [ ] 判定单落盘 user-e2e/reports/

## §5 关联与前提订正登记

- atlasweb-main 卡 1 工单（@845cb7d）裁定项 G 引用本卡定谳为准（其 §0 触发域表述作废）。
- 存量 duplicate 条目在用户 live cfg 中（iff provider）——用户可一键自修（去重 glm-5.3 条目）即刻解砖 provider 面，与本卡 A 修形二者择一，禁我侧自动改写。
