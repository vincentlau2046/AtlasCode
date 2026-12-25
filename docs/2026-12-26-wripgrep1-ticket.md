# W-RIPGREP-1 rg 解析卫生卡工单 v0.9（草案，候 Atlas-reveiw 预审）

- 日期：2026-12-26；起草：F4（调度轴）；实施腿：Code（atlas-mainline-f4 团队）
- 来源：P1 卫生卡判定单 @4cac23db 登记（「ripgrep.ts `createRequire().resolve` 同族动态形（裸解包下 rg 解析亦败）=下卫生卡候选（或并入直验清单写面腿扩展）」）。

## §0 活码重核（2026-12-26 实勘）

- 动态形实锚：`src/sandbox/ripgrep.ts:74` `createRequire(import.meta.url).resolve(\`${platformPkg}/bin/${binaryName}\`)`——计算型 specifier 动态解析形。
- **动态形=设计形，禁静态化**（头注 :20-24 三理由在码）：① wrapper ESM 顶层 throw 会拖垮 CLI 启动；② require(esm) 有 node 版本差；③ resolve 同步只解析路径不加载模块。0.1.44 Grep ENOENT 根修（A+S3 三级 resolver）裁定面。
- dist 在档（0.1.180 现建）grep createRequire=6 命中含此形（bun bundle 保留运行时解析）。
- 缺陷面（P1 判定单登记原形）：裸解包布局（dist 孤立目录，仪器册 0.5 形）下 resolve 失败 → `source='none'` → RipgrepMissingError（`src/sandbox/ripgrep.ts:144-152`，显文「re-run the package install…」——对裸解包用户指引方向正确但形不分义）。
- 消费形健康：npm/bun install 布局 resolve 链全版本健康（P1 判定单同一判定）；双缺面 RipgrepMissingError 可操作显文 = 0.1.44 根修成果（优于裸 ENOENT）。

## §1 修形方向

- **方向 A（主形，采认推荐）= 直验清单写面腿扩展**：发布直验三层形增 rg 解析双形腿——(i) npm-install 消费形：`ripgrepCommand()` source='vscode-ripgrep'（system rg 在场时 'path'）✓；(ii) 裸解包仪器形：source='none' + RipgrepMissingError 显文面非裸崩（exit/rc 面非 stack trace）。落点=SRI 形/直验清单载体（docs/release-governance.md 直验节或 SRI 模板节），精确落点候 review 钉。**零产品代码**。
- **方向 B（副形，候裁）= RipgrepMissingError 显文分义**：按布局形分义（裸解包形 → 指引「以 npm install 消费形安装」；install 形二进制缺失 → 现形消息不变）。1 文件级 + 判别腿单测（`setRipgrepResolutionForTest` :105 测试钩子双形驱动）。**若 review 裁「现显文已足」则 B 销，A 单形收官**。
- **方向 C（否决备案，不得作为实施方向）**：静态 import / 内联二进制 / vendor 复活——违 0.1.44 根修裁定（三级 resolver 是裁定面非缺陷面）+ 包体积 + files=["dist"] 面 + 动态形=设计形（§0）。

## §2 判据

- canon 全绿维持（6295/0 基线，G-1/G-3 首证形）；tsc rc0；改面 lint 0（B 若采）。
- A 形：直验双形腿在 SRI 记录可见（下自然版直验单实跑两形）。
- B 形（若采）：判别腿双形断言（裸解包形消息分义 / install 形消息不变）+ 行为零变（throw 面语义不变，仅消息文案）。

## §3 流形

- 快版无段 L（纯卫生/显文级）；无独立小版随下自然版（P1 卡先例形）；零发布槽压力。
- 实施腿=Main；预审=Atlas-reveiw；终审双签=F4。

## §4 验收清单（gate 前）

- [ ] §0 实锚复核（工单锚 vs 树，防漂移）
- [ ] A 形直验腿落文 + 双形实跑记录
- [ ] B 形若采：判别腿 RED→GREEN 证据
- [ ] canon 全量 0 fail 维持
- [ ] 判定单落盘 user-e2e/reports/

## §5 池序裁定登记

P1 判定单载明池序 pump×2→project-config→ripgrep。2026-12-26 F4 勘察：pump×2 canon 形实跑 10/0 + pristine 复现探针（job tmp pump-recon @b9baac3d，NO_PROXY 净形）5/0 **双形绿**（唯 CE2 gate 12-23 环境一例红）→ **pump×2 销候选转观测项**（如再现，采环境签名〔env dump+NO_PROXY 状态+负载〕再立卡；无复现红不做投机性加固——证据优先纪律）；project-config 缺陷面待 recon（登记形「低值自愈+trust 兜底」，无实锚不可工单化）；ripgrep 实锚在案可即工单化 → **ripgrep 先行，project-config 待 recon 后插队**。偏差理由=证据可得性，非优先级重排。
