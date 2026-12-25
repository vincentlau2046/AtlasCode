# W-RIPGREP-1 rg 解析卫生卡工单 v1.0（双签定稿）

- 日期：2026-12-26；起草+F4 终审双签：F4（调度轴）；预审：Atlas-reveiw（放行，msg 904334e6 主 + 7abf487d 抄送 Code lane）
- 沿革：v0.9 @ad599512 → 预审放行（A 主形 + B 销 + C 否决备案采认 + 登记 1 落点钉）→ v1.0 折入双签
- 来源：P1 卫生卡判定单 @4cac23db 登记（「ripgrep.ts `createRequire().resolve` 同族动态形（裸解包下 rg 解析亦败）=下卫生卡候选（或并入直验清单写面腿扩展）」）。

## §0 活码重核（2026-12-26 实勘，预审 PASS）

- 动态形实锚：`src/sandbox/ripgrep.ts:74` `createRequire(import.meta.url).resolve(\`${platformPkg}/bin/${binaryName}\`)`——计算型 specifier 动态解析形。
- **动态形=设计形，禁静态化**（预审①逐字实证 PASS；头注 :20-24 三理由在码）：① wrapper ESM 顶层 throw 会拖垮 CLI 启动；② require(esm) 有 node 版本差；③ resolve 同步只解析路径不加载模块。0.1.44 Grep ENOENT 根修（A+S3 三级 resolver）裁定面。
- dist 在档（0.1.180 现建）grep createRequire=6 命中含此形（bun bundle 保留运行时解析）。
- 消费形健康：npm/bun install 布局 resolve 链全版本健康；双缺面 RipgrepMissingError 可操作显文 = 0.1.44 根修成果（优于裸 ENOENT）。

## §1 修形方向（预审定谳）

- **方向 A（主形，唯一实施形）= 直验清单写面腿扩展**——登记 1 落点钉（预审）：
  - `docs/release-governance.md` 新增「直验三层形常置腿清单」节：rg-L1（install 消费形：定向单测全绿 + 布局断言 + source ∈ {'path','vscode-ripgrep'}）/ rg-L2（裸解包仪器形：boot rc0 不阻 + 无 stack-trace 级崩面；错误面断言由 canon 单测覆盖）。
  - 此后各版 SRI 的 B02 活体节照此列腿实录。
  - **零产品代码**。
- **方向 B（销，预审②裁）**：RipgrepMissingError 现显文「Install ripgrep (apt/brew/scoop/winget) or re-run the package install (npm install / bun install)…」双修复路径已覆盖两布局形（裸解包用户 = re-run package install 即 npm install 消费形指引）；分义无实质信息增量，且错误面不知自身布局（layout 检测 = 额外复杂度）。**0.1.44「可操作显文优于裸 ENOENT」成果保持完整。**
- **方向 C（否决备案，预审①采认理据充分）**：静态 import / 内联二进制 / vendor 复活——违 0.1.44 根修裁定 + 包体积 + files=["dist"] 面 + 动态形=设计形（§0）。

## §2 判据（v1.0 收窄）

- canon 全绿维持（6295/0 基线）；tsc rc0（零产品代码卡照常跑通即可）。
- A 形：直验常置腿落文 + 双形首例实跑记录落判定单（`user-e2e/reports/r-20261226-wripgrep1-gate.md`），正式逐版实录自下版 SRI 起。

## §3 流形（执行形登记）

- 快版无段 L（纯文本级零行为变更——0.1.47 简化流程先例适用）；无独立小版零发布槽压力。
- **执行形：F4 自决执行落文与验证腿（全托管纪律：操作/验证腿 F4 自决事后报告）——本卡零产品代码零落码面，review 流序「→Main→」对本卡空转，Main 不派单**（流序偏差登记；后续有产品面卡片回归 Main→gate 分离常态）。落文域=发布治理文档=F4 发布托管 lane 直属。
- 预审=Atlas-reveiw ✓；判定单=f4 自结（零产品代码卡比例形）。

## §4 验收清单

- [x] §0 实锚复核（工单锚 vs 树——预审逐字实证）
- [x] A 形直验腿落文（release-governance.md 常置腿节）
- [x] 双形首例实跑记录（判定单）
- [x] canon 维持（rg-L1 定向腿全绿；全量基线 6295/0 无涉本卡零产品面）
- [x] 判定单落盘 user-e2e/reports/

## §5 池序裁定登记（预审③采认）

pump×2 双形绿（canon 10/0 + pristine 复现探针 NO_PROXY 净形 5/0，唯 CE2 gate 12-23 环境一例红）→ **销候选转观测项**（如再现，采环境签名〔env dump+NO_PROXY 状态+负载〕再立卡；无复现红不做投机性加固——证据优先纪律）；project-config 待 recon（登记形「低值自愈+trust 兜底」，无实锚不可工单化）；ripgrep 先行 = 证据可得性偏差，非优先级重排。
