# W-PSREAD-1 settings-read 无损门定位显文+投影韧性工单 v1.0（双签定稿）

- 日期：2026-12-26；起草+F4 终审双签：F4；预审：Atlas-reveiw（放行：A 主形+B 采并入+C 伴生+否决备案不采+登记 1，双 lane 并集审计同文双送）
- 沿革：v0.9 @d5f41ee8 → 预审放行 → v1.0 折入
- 来源：atlasweb-main W45 卡 1 勘察实勘发现转来；F4 独立复现+前提订正后定谳。

## §0 活码重核（F4 独立勘定，预审①PASS）

- 门实锚：`src/cli/handlers/providerSettings.ts:394-395`——D4「不可无损表达 → exit 1 stdout 空（禁伪造空表）」；throw 源 = `buildProviderSettingsReadResponse`（`src/cli/providerSettingsCore.ts`）ProviderSettingsCorruptionError。
- 证据链：live cfg 副本复现（rc=1 同语）→ **全键排除扫描（11 顶层键逐去）= providers 唯一触发键** → iff.models[4]/[5] **完全重复条目**（`{"id":"glm-5.3",…}` ×2）→ **预审②对树实证投影形**：`providerSettingsCore.ts:226-243` 投影 = models: string[]（id 字符串数组）+ **显式重复 id 损坏类 :237**（`if (models.includes(mid)) throw CorruptionError(\`provider '${id}' has duplicate model id '${mid}'\`)`）。
- 根因/缺陷面定性（预审采认）：D4 fail-closed 触发正确（门履职非误报）；**缺陷真身 = 爆炸半径失比**（单条重复 id → 整面砖化〔双 provider 全字段〕+ handler 通用串覆盖定位显文 → 用户零诊断路径）。
- **web lane 前提订正（预审采认）**：「触发域 = model×modelRoles」证伪（live cfg 去 model/modelRoles 仍败 + mtime Dec 22 恒定直证）；合成简化 cfg 不复现。
- 复现仪器：`models settings-read --json --schema-version 1` + fd3 密钥管道（FIFO/socket 32 字节 EOF；probe = mkfifo+写端先行形）。

## §1 修形方向（预审定谳）

- **方向 A（主形）= handler 定位显文传播（登记 1 精化，最小 diff）**：定位消息**已存在**——各 corruption class 均携具体消息（:237 重复 id / :214/:219/:224/:232 其余类）；**真缺陷位 = handler :394-395 以通用串覆盖**。修形 = **传播既有 error.message**（`configuration cannot be represented losslessly: ${error.message}`），非新增检测。exit 1 空 stdout 契约形不动（D4 语义保真）。
- **方向 B（预审采，与 A 并入）= 去重复 id corruption class**：投影形状零变更（models 恒 string[]，仅重复 id 保留可读）——**非跨消费者破坏面**（预审对树核：AtlasWeb settings 面 = 数组迭代，重复 id 出现两次 = 诚实呈现；类型不变仅语义松弛）。**D4 语义边界变更显文**：duplicate id 从「不可无损表达」改判「可表达」；D4 仅对真不可表达域触发（providers 非 object / models 非 array / 缺 string id 等）= D4 语义履行而非违越。
- **方向 C（伴生采）= 写面防再入**：settings-update 拒 duplicate-id 条目（写面完整性门自读面移此；invalid 显文）；存量 duplicate remediation **候用户**（cfg 用户资产禁自动改写——孤儿清理同纪律）。
- **否决备案（预审确认不采）**：fail-open（重复 id 静默塌缩可读）违 D4 禁伪造空表裁定。

## §2 判据

- 判别腿 = §0 全矩阵进测（合成 4 格 + live 副本 3 格 + 排除扫描格 + **重复条目格 RED→GREEN 对拍**：修后 = rc=0 内容保真〔重复 id 两次诚实呈现〕+ A 形定位显文在 stderr/通用串拼接形）；其余 corruption class 定位显文同法覆盖各一腿。
- canon 全绿维持（6295/0）；tsc rc0；改面 lint 0；live cfg 零触碰（probe 全走副本）；fd3 FIFO 形进测试夹具。
- **B 采 → 段 L 必走直验三形**（settings-read 属发布契约面）。

## §3 流形

- 产品代码卡常态流：F4 双签 ✓ → **Main 实施** → gate 定向 → 合入；随下自然版段 L。
- Web 侧协同：卡 1 fail-visible 兜底解耦推进（已采认）；存量 duplicate 修后即自动解砖（重复 id 可读）——用户 cfg 手修降级为可选。

## §4 验收清单（gate 前）

- [ ] §0 实锚复核（投影形/损坏类/handler 覆盖点 vs 树）
- [ ] A 形 error.message 传播 + 其余 corruption class 定位腿
- [ ] B 形去重复 id 损坏类 + 重复条目格 RED→GREEN + D4 真不可表达域负控腿（门仍触发）
- [ ] C 形写面校验 + invalid 显文腿
- [ ] canon 全量 0 fail 维持
- [ ] 判定单落盘 user-e2e/reports/

## §5 关联与前提订正登记

- atlasweb-main 卡 1 工单（@845cb7d）裁定项 G 以本卡 §0 定谳为准（其 §0 触发域表述作废）。
- 存量 duplicate 条目在用户 live cfg（iff provider）：修形发布后自动解砖（B 形）；手修去重 = 可选项非必需。
