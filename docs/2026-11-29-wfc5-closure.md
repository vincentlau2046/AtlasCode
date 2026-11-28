# W-FC-5 收口文书——③ AtlasWeb 全仓 tsc 清零 2080 件（零版号收口全链终态，含 G3 翻案→修正→复验弧）

> 工单 `AtlasWeb/docs/2026-11-29-wfc5-tsc-zero-ticket.md`（出稿 @67f2f32 →
> 折入版 **ac9e79d** = 双门齐锚）；排程 `docs/2026-11-28-debt-pool-schedule.md`
> §1 W-FC-5 = 挂账 ③（域勘正第二例：AtlasWeb 2080 件）。收口日 2026-11-29。
> 本波含一次终判守卫翻案弧（G3 失守 → 锚实勘双源定谳 → 候选 A 裁定 →
> 修形 → 四源复验），全弧登记于 §2。

## §1 全链终态（节点 + 判定源）

| 节点 | 判定源 |
|---|---|
| 波前+双门 | 排程单 §1 W-FC-5 行（域勘正第二例）→ 工单折入版 @ac9e79d（vendor 三难双门合流裁定 @ts-nocheck 15 文件 pragma〔工单 18 = 文件族口径上限〕+ 类分勘正 1676/84/320 + 复合归账 GREEN + @types 指名钉 + 发布面直证〔全仓 private + build-npm-package.ts，root devDeps 不入制品〕+ Δ 账五面）+ 审计点核 PASS 零悬项（分区复算 32=18+14、14 文件码集 ⊆ 格 1 可销集）+ 判词侧折入保真点核 PASS（§8 逐字节留档 + pragma 实效独立复现）→ 排程 §5 翻转 @7d9ca2c8 → 双信号 |
| 落码 | Main **349ffee**（52 files +192/−70：tsconfig lib ES2024 + allowImportingTsExtensions / @types 四钉〔@types/bun 精确 1.4.4〕+ shim 5 modules / vendor pragma 15 文件 / src 注记面白名单形）→ **amend 2c088a0**（修形随件，52 files +194/−70，parent = ac9e79d 单 commit 票面保持，origin 对齐 push 于收口随件） |
| gate | **终态 GATE-PASS** `user-e2e/reports/r-20261129-wfc5-gate.md`（首判 GATE-PASS → **§8 更正 GATE-FAIL**〔G3 终判守卫支证伪，lane 自查双重缺陷定因〕→ §9 复验轮三节形〔G3 首跑失守定谳 + 修正协议 + 复验结果〕→ 终态 PASS）；RED 2080 第四源 + GREEN 钉版 tsc exit 0 log 空 + bun test 573 pass+1 skip+0 fail + Δ 账五面 + 补钉① pragma 15⊆18 判别力直证（差额 3 文件全环境销面，GREEN 零 pragma 在场实证） |
| 终判守卫弧 | 首判 G3「对称构建 4 件恒等」**证伪**：f4 + 判词侧双源独立 git-archive 双提取重建定谳 **build(ac9e79d) ≠ build(349ffee)**——pre js `ced49242`（index-BUprpXUJ.js）/ html `26f5007f` / css `a028e27d` / favicon `5f5f6faf` ∥ post js `395e0ec0` / html `66f53265`；js 647,407→647,421 = **+14B 实变**（css/favicon 恒等，html 差异纯文件名联动）。e2e 原 pre 腿产出 post 值 = 基线污染（「pre==post」平凡成立） |
| 根因定谳 | f4 minified 全量 **320-hunk 普查**：恰 2 长度差 hunk（+10 web-connection cred / +4 web-code projection recordNN）∧ 其余 318 hunk 全纯单字母改名级联（g↔m 双向 200+118，零非字母变零他长度差）→ +14B 完备归账**两处 const 提取**（`const cred = credential as string` / `const recordNN = record as NonNullable<typeof record>`——运行时语句 minify 存活）；判词侧 raw diff 三区互证（第三区 ThemeSettingsStore 注释剥除零影响）；语义惰性成立（同步块内多读，无 await/副作用），非语义缺陷，系语法越面 + 字节触面 |
| f4 裁定 | **候选 A 采 / 候选 B 弃**（14 惰性字节走 0.1.5 全发布链不成比例）；机械实证**双树**：cand（pre + 内联 cast 形）与 postfix（post − const + 同 cast 形）重建**四件均还原 pre 四值** ∧ postfix 钉版 tsc **exit 0 保持**——内联 cast 形「类型充分 ∧ 字节中性」先证后落 |
| 修形 | 2c088a0 两站位内联 cast 形（headers 两行 / sessionId 链四行；原语句结构原样，cast 全擦除）；Main 自验四值 GREEN（tsc exit 0 / 重建四值 / bun test 573+1skip+0 fail / commit message 显文撤回+勘误）；f4 源级点核 PASS（const 零残留 + cast 形在场 + 登记注释在场） |
| 四源复验 | Main 自验四值 ∥ f4 双树（cand/postfix）∥ e2e §9 合并协议对称重建**双腿 manifest IDENTICAL + js 逐字节恒等** ∥ 判词侧 wt-fix（frozen-lockfile）重建 **diff(pre.sha, fix.sha) 零行** + 钉版 tsc exit 0 + bun test 连续两 run 零红——**候选 A 字节中性终局**，G3 终判守卫复原，§2-3 升级条款解除（**0.1.5 不触发**） |
| 版号/带账 | **零版号收口**（修形后字节恒等直证形，viewport @9b28206 先例同形）；AtlasWeb 零载体耗；L4 带余量 **0.1.133–134 两版**不动（0.1.132 已耗账不变） |

## §2 采记（翻案弧 + 方法论 + 诚实账）

- **㊀ G3 失守→修正→复验三节形（方法论入册）**：lane 首跑双重缺陷定因——① 双腿同建一棵 post 树；② 整挂宿主 node_modules 时 `@atlasweb/*` relative symlink → pre 腿 workspace 包吃 post 源（结构级污染通道，首轮指纹只核树内未核解析面）。修正协议（合并形）= 双 git-archive 提取（或双 fresh worktree）+ 建前双指纹（树 + 解析面 readlink）+ 站位文件 sha 前核 + 单腿单目录单 out + 禁整挂宿主 node_modules。**准则：跨 commit 字节判定 = 隔离提取前置条件，非构建后置核对**（基线蒸发家族第三例：W-FC-2 双树 / W-FC-4 ㊀ 树钉 / 本例）。
- **㊁ 白名单语句中性勘误**：类型位置五形白名单（注记/`as`/`declare`/`interface`/`type`/`satisfies`）增补**语句中性**限定——`const X = Y as T` 之 `as` 擦除但 const 绑定存活为运行时语句（可变闭包变量快照别名 minify 亦保）；e2e 首判「cast 全擦除运行时零语义」对 cast 真、对 const 绑定假。入工单 §2-3 判据面与后续波判据引用。
- **㊂ 基线陈旧性定谳撤销**：工单基线件 ced49242/26f5007f **非更早树态残件**，系合法 pre-wave 构建且四源（Main 自验引用值 / f4 cand 树 / e2e 复验 / 判词侧 frozen-lockfile）可确定性复现——「树漂移故事」不成立。
- **㊃ 初裁失准对称入档（四 session 诚实账）**：f4 初裁曾采认 Main「基线 = 更早树态」改判形 → 双 commit 重建翻案随件撤回；Main 前票自验断言「rebuild(HEAD)==build(HEAD) = 修形零触」撤回（平凡真不证跨 commit；跨 commit 判定须对 pre-wave 基线）；判词侧前票 ① 采认自撤；e2e G3 失守自查定因落档——对称登记，无单方例外。
- **㊄ minified 改名级联普查法**：2 个新绑定名（cred/recordNN）位移 esbuild 全局名字分配 → 318 处单字母 g↔m 双向级联；minified diff 审计须逐 hunk 长度 + 字符普查（320 hunk 全量核对后仅 2 实变），目测抽样不可用——本波完备性证明之方法面。
- **㊅ 判词侧瞬态观察项**：判词侧 wt-fix 首跑 bun test 出 1 fail 瞬态（未留名、输出未落盘），随即连续两 run 零红 + Main 自验 + lane 复验同值 573+1skip+0 fail → 判瞬态非波面（同树三源零红覆盖），登记观察不阻收口。
- **㊆ 发布面零触维持**：全仓 private + build-npm-package.ts 生成形 → @types devDeps / tsconfig / shim / pragma 均不入制品；本波 AtlasWeb 零版号、零发布链、零 L4 带耗——「type-only → 字节恒等 → 零版号」判据链经翻案弧后以更强形成立（字节恒等非默认假定而是修形后四源实测）。

## §3 挂账池销项与带状账

- **③ AtlasWeb tsc 清零 2080 件：销**（钉版 tsc exit 0 + 修形四源字节恒等 + 零版号收口全链终态）。
- 挂账池：**①–⑦ 全销**（②④⑤⑥⑦ 见各波收口文书）；**⑧**（适配器终态自动重连候选）维持不排程、另议。
- 带状账：L4 带余量 **0.1.133–134 两版**（0.1.132 已耗；0.1.134 之后需新鲜亲署，带不外溢）——本波零耗。
- 排程单六件（W-FC-1..5）**全闭环**。

## §4 后链

- 2c088a0 origin 对齐 push（e2e §9 非阻 ②；落码归 Main 执行，收口随件）。
- 无排程新波（六件排程使命完成）；挂账 ⑧ 另议不排；patrol 照旧。
- 工单锚 ac9e79d（AtlasWeb）+ 判定单 `user-e2e/reports/r-20261129-wfc5-gate.md`（§8 更正 + §9 复验三节形）+ 锚证据域 `$CLAUDE_JOB_DIR/tmp/wfc5-anchor/`（pre/post/cand/postfix 四树 + js.fold.diff + 四 tsc log）留档可复验。
