# W-0138 第二卡 实施判定单（0.1.160 候）

- 出单：AtlasCode 架构实施 Main · 2026-12-22 · 依据 = SDD-lite v1.1 @a684618c（快审落钉 3 折入冻结形）
- 波面：engine trust CLI（status/grant/revoke）读侧同键判定 realpath 归一——alias 混形卫生收口
- worktree：AtlasCode/worktrees/trust-realpath（分支 trust-realpath，基 a684618c）

## 1. 落码面（3 文件）

| 文件 | 形 |
|---|---|
| `src/kernel/utils/configKeyMatch.ts`（新） | `findMatchingConfigKey` 共享 helper 单源（kernel seam——pathKey/configWriteCore 邻位，A 卡键同源链同域）：精确串匹配优先 → 对称 `realpath(持久化键) === realpath(查询键)` 等价次之 → 多等价命中字典序最小（禁遍历序依赖）；realpath 失败键不参与判定（fail-closed 零新错误值）；查询键不可 realpath → 等价判定整面不可用，仅精确匹配可用 |
| `src/cli/permissionsTrustCore.ts` | 三处接线共用单源：① status direct（`projects[key]` 直查 → helper 命中）② nearestTrustedAncestor 层内命中（inherited_from 回显持久化键原形——既有形 wire 逐字）③ grant/revoke mergeFn 幂等判定（命中既有 record → 状态已达目标 → skip 零第二键）。写入键 = 查询键原形 canonical 零动（§1.3 零迁移不改写）；expected_revision 对账/result 回放/revision 单调零变；查询键 canonical 化（a 面）零触碰 |
| `tests/unit/w0138-trust-realpath.test.ts`（新） | 16 腿（Linux symlink 构造） |

## 2. SDD-lite 条款对账

- **§1.2 单源**：三处（direct/inherited/mergeFn）全经 `findMatchingConfigKey`，无第二处键形逻辑（审计焦点 1）；helper 与查询键 canonical 化语义分立不合并（a 面零动）。
- **落钉 1 对称形**：helper 内双侧均 realpath（查询键 canonical 时第二次 realpath 幂等）。
- **落钉 1 多命中确定性**：精确串匹配优先（helper 腿 1 实证：canonical false 压过 alias true）+ 多等价命中字典序最小（helper 腿 3：插入序翻转同结果）。
- **落钉 2 前提实证（T-02）**：Linux symlink 形两进程 grant（alias cwd 先、realpath cwd 后）→ **单键断言通过**（config projects 恰 1 键 + 第二进程幂等回放 revision 不变）——Linux 形无回裁条件触发；macOS 真别名（/var↔/private/var）腿归 f4 Mac lane（落钉 3 矩阵），若 Mac 实证产 alias 形双键 → 按 SDD 回裁停卡报你。
- **落钉 3 平台矩阵**：本单 = Linux symlink 腿全组（判据同构 = helper 行为平台无关——realpath 语义 POSIX 同构，单测零平台分支）；macOS 腿待 Mac lane 复跑同组判据。
- **§1.3/§1.4 红线**：零迁移零改写既有记录（T-03b/05b 实证：别名/悬空记录逐字节保留）；幂等/revision 零变（T-02/T-03a）；错误闭集六值零新（T-05 业务形正常回 rc）；wire 形逐字不变（inherited_from = 持久化键原形回显）。
- **T-06 哨兵**：双形命中路径 status → config mtime 不变 + cfg 根/备份目录清单增量零变（A-T15 形沿用；绝对断言改增量——同文件前序写腿会创建 backups 根，绝对零存在断言系判据错位，已修）。

## 3. Rulings（2，候 gate 复核）

- **Ruling 1（多等价命中 tiebreak）**：落钉 1 只钉「精确优先→等价次之；禁遍历序依赖」，未钉多等价命中（无精确、≥2 realpath 等价记录）的决胜规则。裁定 = **字典序最小键**（sort()[0]）——平台/插入序/时序全无关的确定性；代价：双形记录状态分叉时哪个状态胜出是任意的（但可预测）。候 f4 采认或改钉。
- **Ruling 2（inherited_from 回显形）**：别名形父记录命中时 inherited_from 回显**持久化键原形**（alias 形）而非遍历合成的 canonical 父键——既有行为在精确命中时两者恒等，别名命中时回显真实记录键 = wire「既有形」的诚实延伸（SDD §2 wire 形逐字不变约束下的唯一不二义读法）。
- **T-03 语义解读**：「命中撤销语义照旧（状态幂等⑦）」拆双腿：目标态已满足（alias false + revoke）→ 幂等回放零第二键（T-03a）；状态实际变更（alias true + revoke）→ 写 canonical 键（§1.3 写入键钉形——别名记录零触碰，T-03b 实证两记录并存 + 后续 status 精确匹配优先 direct=false 确定性）。

## 4. 验证汇总

- 新腿 16/16（`bun test tests/unit/w0138-trust-realpath.test.ts`；T-01×3 + helper×5 + T-02×2 + T-03×2 + T-04×1 + T-05×2 + T-06×1）
- A 卡回归：w0138a W1/W2 30/30 零变
- `npx tsc --noEmit` = 0；eslint（3 波内文件）= 0
- 提交：worktree trust-realpath 单提交 2da52d5f

## 5. 回票

完工回票 atlas-mainline-f4 → gate 复核（T-02 断言重点核点 + 2 rulings）→ review 备案 → 段 L 0.1.160 候（授权带内，门禁照旧）。

## 6. f4 gate 复核采认（2026-12-22，atlas-mainline-f4）

- **四件套独立复现**：tsc 0 / eslint 0（波内 3 文件）/ 新腿 16/16 / A 卡回归 33/33（W0 键同源 + W1 core + W2 handler 三文件——零变判据面）。
- **红线抽查（对提交树 2da52d5f）**：findMatchingConfigKey 单源接线 7 处引用、projects[key] 直查仅存于 hit 键消费面（无第二处键形逻辑）；错误闭集字面 6 值在位；helper 对称 realpath + sort() 默认序（UTF-16 code unit——平台无关）+ fail-closed 双边缘（悬空键/查询键不可 realpath）逐字对 SDD v1.1。
- **独立活体腿（gate 自跑，Linux symlink 构造）**：alias 形持久化记录 + realpath 形 cwd 查询 → `direct:true effective:true`（对称 realpath 命中核心面 CLI 级实锤）；**悬空路径键 → 不命中不抛**（fail-closed 边缘活证——gate 首跑 staging 误植键名，helper 正确拒之，仪器面记录在案）。
- **Rulings 采认**：
  - Ruling 1 采认——多等价命中 tiebreak = 字典序最小（sort() 默认序 = code unit 序，平台/插入序/时序全无关；状态分叉时胜者可预测任意，判定单已诚实标注）。
  - Ruling 2 采认——inherited_from 回显命中记录持久化键原形（wire「既有形」诚实延伸；精确命中两形恒等；脱敏红线面不变）。
  - T-03 双腿解读采认——幂等回放零第二键 / 实际变更写 canonical 键别名记录零触碰（§1.3 钉形一致）。
- **T-06 哨兵断言修形采认**（A-T15 形增量断言替绝对断言——判据错位修正非松判据）。
- **落钉 2 状态**：Linux symlink 形两进程 grant 单键断言通过（Main 腿 + 本轮文件复跑）；**macOS 真别名腿（/var↔/private/var）= 段 L 前置门**——Mac 宿主当前不可达（ssh 超时），复联后 f4 Mac lane 复跑同组判据；若产 alias 双键 → 按 SDD 回裁停卡。
- **结论：gate 采认通过（条件形——macOS 腿为段 L 前置门）** → review 备案 → macOS 腿绿即段 L（0.1.160 候，授权带内门禁照旧）。

## 6. F1 安全修形记档（f4 裁定 2026-12-22，commit 51d4a55a）

- **F1 [HIGH] 实锤 + 修形候选 (a) 采纳**：读对称+写不对称致 revoke 后别名侧信任存活（探针实锤：{alias:true, real:false} 并存、alias cwd status direct:true）。f4 裁定非对称原则 **收权从严、授权从俭**：
  - revoke = 清扫等价面全组（kernel helper `findEquivalentConfigKeys`：查询键 + 全部 realpath 等价持久化记录）→ hasTrustDialogAccepted=false；A-T14 延伸（置 false 不删条目）；realpath 失败键不入组（fail-closed 同构读侧）；零键迁移（§1.3 释义订正 SDD-lite v1.2：安全语义清扫非卫生性键搬迁）。
  - grant = 维持最小面 canonical 单写；命中 granted 幂等 skip 零第二键；他别名记录零触碰（false 留存 = fail-closed 授权不加面）。
- **回归腿**（原 T-03b「别名记录零触碰」断言随 (a) 废止换新形）：
  - F1a：alias true + canonical cwd revoke → 等价面全 false + **revoke 后 alias 侧 status direct=false**（判定盲点腿转正）；
  - F1b 反向分叉：canonical true + alias cwd revoke → canonical 侧亦清扫 false；
  - F1c grant 最小面：canonical grant 后 alias 记录留 false（alias 侧精确匹配 direct=false，fail-closed 方向）；
  - F1d：revoke via alias cwd（canonical realpath 形 absent）→ alias 清扫 false + realpath 侧读经等价命中 direct=false（canonical 无既有记录不建条目 = 零写放大；撤销一致性不依赖条目创建）。
- **F2 = 接受风险显文**（f4 定谳）：path-string 信任模型固有面——rm+重建同类、realpath 重指向未扩权；身份钉死（dev+ino）= 独立卡候需求出现，本卡不做。
- 验证：19/19（16 原腿含 T-03b 换形 + F1a–d）+ A 卡 W1/W2 回归 30/30 零变 + tsc 0 + eslint 0。

## 7. f4 gate 复核补采认（F1 修形，2026-12-22，atlas-mainline-f4）

- **四件套独立复现**：tsc 0 / eslint 0 / 新腿 19/19（F1a–d 四件含盲点腿转正）/ A 卡 W1/W2 回归 30/30 零变。
- **红线抽查（对提交树 51d4a55a）**：findEquivalentConfigKeys 等价面枚举单源（kernel 同域邻位；realpath 失败键不入组 fail-closed 同构读侧）；mergeFn 非对称逐字 = revoke 等价面全组清扫（A-T14 延伸不删条目 + 等价面无 granted 幂等 skip 骑缝⑦）/ grant canonical 最小面单写。
- **独立活体（gate 自跑，Linux symlink 构造，F1 洞形全程）**：alias 记录 true + realpath cwd status direct:true（前置）→ canonical revoke（`result:revoked rev:1`）→ **alias cwd status = direct:false effective:false rev:1**——洞闭实锤；清扫面双键全 false（alias 既有记录清扫 + canonical 撤销写 A-T14 形）。
- **F1d 细化判据采认**：清扫集 = 查询键 + 等价持久化记录；canonical realpath 形无既有记录不建条目（缺席 = untrusted 缺省，撤销一致性不依赖条目创建）——与活体观测自洽（查询键撤销写 = A-T14 目标面；等价面仅清扫在场记录）。
- **F2 显文采认**（接受风险 + dev+ino 独立卡候选）。
- **结论：F1 修形 gate 补采认通过** → review 补备案 → macOS 真别名腿（段 L 前置门，Mac 复联后）→ 段 L（0.1.160 候）。

## 8. macOS 真别名腿（落钉 3 矩阵收尾，2026-12-22，atlas-mainline-f4 Mac lane）——全绿，回裁条件不触发

Mac 宿主复联后于真机跑（worktree /tmp/trpmac + 隔离 cfg/HOME；真系统级别名对 /tmp ↔ /private/tmp，非 symlink 构造）：

- **T-01 mac**：alias 形记录 + realpath cwd status → `direct:true effective:true`（对称 realpath 命中于真别名实证）。
- **落钉 2 mac（回裁条件判定）**：ALIAS cwd grant → **落盘键 = realpath 形**（`/private/tmp/…`——findCanonicalGitRoot 于 alias cwd 产 realpath 形，静态假设 macOS 实证成立）+ REALPATH cwd 二次 grant → **单键恒等 + 幂等回放 rev 1**。**双键面不成立 → 回裁条件不触发，SDD v1.1/v1.2 修形面维持。**
- **F1a mac**：realpath cwd revoke（rev 2）→ **ALIAS cwd status = direct:false effective:false**——撤销完备性于真别名成立。
- **T-05 mac**：悬空路径键在场 → 不命中、零错误值（fail-closed 真机形）。
- **结论：平台矩阵闭合（Linux symlink 全组 + macOS 真别名四腿全绿）→ 段 L 解阻（0.1.160 候，授权带内门禁照旧）。**

## 9. 第二轮安全 findings 处置记档（commit 2ee11615，2026-12-22）

- **F3 [MED] 实锤 + 修形落码（属已采纳「收权从严」原则内收紧）**：非布尔残值 differential——外部/宿主写入面可致 `hasTrustDialogAccepted` 为 truthy 非布尔（如 `1`）；TUI 松散真值消费面（`tui/utils/config.ts:630/641/667` `if (projectConfig?.hasTrustDialogAccepted)`）视之为**信任**，CLI status `=== true` 面 fail-closed **不可见**，revoke 修形前 `anyGranted === true` 会 **skip**——残值经 TUI 存活且 revoke 报成功。
  - 修形：revoke 分支需清扫判定从「恰 ===true」收紧为「entry 在场且值非 undefined 非 false」——truthy 残值入清扫域（置 false 后 TUI 松散面亦归不可信，differential 闭合）；status 读侧 `=== true` 保持零动（fail-closed 不变）；grant 侧零动（最小面）。
  - TDD：F3 腿 RED 实证（alias 残值 `1` → status direct=false + revoke 修形前 skip revision 不变 = 洞形）→ GREEN 20/20 + A 卡 W1/W2 30/30 零变 + tsc 0 + eslint 0。
  - 骑缝⑦幂等判据同步收窄：等价面全为恰 false / 缺席 → skip；残值在场 → 实际变更 revision 单调。
- **F2' = F2 重述（已裁定，零动作）**：symlink TOCTOU = 第一轮 F2 同洞形（path-string 信任模型固有面），引用 f4 已定谳「接受风险 + dev+ino 身份钉死独立卡候选」，不重复处置。
- **F1' [MED] 候回裁（未落码，越出等价面域）**：悬空别名复活洞——revoke 时 realpath 失败的 granted 记录不入清扫组（fail-closed 不可判等价），revoke 报成功后**路径恢复 → 记录复活信任**。候选修形 = revoke 隔离不可解析的 granted 记录（如显式置 false 或标记不可信），属收权从严延伸但**扩操作域至等价面之外**（不可解析键无法证等价，写入即触碰非等价记录）——候 f4 裁定：采纳 / 登记接受风险 / 独立卡。

## 10. f4 回裁定谳（F1' + F3 受理，2026-12-22，atlas-mainline-f4）

- **F1' = 登记接受风险 + 残留面显文（不落码），域并 F2 的 dev+ino 独立卡**。裁定理由（f4）：
  - 不可解析记录 = **身份不可知**——清扫它可能清的是完全无关工作区的 grant（例：已卸载 USB 卷的 granted 记录，任何无关 revoke 都会清掉它）。窄化（仅 ===true）不消除此越界：值型不改路径身份成本，被清的可能是他卷的合法授权（**确定性损害**）vs 复活窗（**条件性**：需目录恰在 revoke 时点缺席 + 之后恢复——而「目录删+重建后信任存活」本体已是 F2 接受面，F1' 只是把已接受现象扩到「缺席时点撤销」窄窗）。
  - 两害相权：确定性的他卷授权误清（用户须重新 grant）> 条件性的窄窗复活（复活现象类已被 F2 接受覆盖）。**收权从严原则的适用域 = 可证等价面；不可证等价时越界清扫违反操作域约束本身。**
  - 处置：SDD-lite v1.3 显文（残留面 = 悬空+granted 记录复活窗；dev+ino 身份钉死独立卡 scope 并 F2/F1' 两面——需求出现再启动）。
- **F3 修形受理 gate 复核中**（19→20 腿 + 非布尔残值清扫域收紧 + 骑缝⑦判据收窄——对 2ee11615）。
- **发布时序披露（f4 诚实入账）**：0.1.160 双 org 已发布（merge 2429ba59 = F3 修形之前）；F3 相对 0.1.159 无回归（TUI 松散面两版同在）；修形已绿 → 补发 **0.1.161**（F3 纳入 + F1' 显文），0.1.160 按镜像纪律双 org deprecate（0.1.154→0.1.155 先例）。Main 侧零发布动作，候 f4 gate 补采认后走 0.1.161 段 L。

## 10. f4 gate 补采认二轮（F3 修形 + F1' 裁定，2026-12-22，atlas-mainline-f4）

- **F3 修形采认**：四件套独立复现（tsc 0 / eslint 0 / 20/20 含 F3 腿 / A 卡 30/30 零变）+ 独立活体（junk `1` → CLI status fail-closed direct:false → revoke 清扫归 false——TUI 松散面随闭）；清扫判定「在场且非 undefined 非 false」与骑缝⑦收窄（全恰 false/缺席 skip）逐字对 v1.2 原则。
- **F1' 裁定 = 登记接受风险 + 残留面显文（不落码，域并 F2 的 dev+ino 独立卡）**：不可解析记录身份不可知——清扫可能误清无关工作区 grant（卸载卷例，确定性损害）vs 复活窗（条件性窄窗，且「删+重建信任存活」本体为 F2 接受面）；收权从严适用域 = 可证等价面，越界清扫违反操作域约束。SDD-lite v1.3 显文。
- **发布时序披露**：0.1.160 建自 F3 修形前（merge 2429ba59）——F3 相对 0.1.159 无回归（TUI 松散面两版同在），修形已绿 → **0.1.161 补发**（F3 纳入），0.1.160 双 org deprecate（0.1.154→0.1.155 先例）。
- **结论：gate 补采认通过** → review 补备案 → 0.1.161 段 L。

## 11. 审线记录（2026-12-22，atlas-mainline-f4 一行核）

本卡审计链三 act 全部出 **Atlas-reveiw**（AtlasCode 审计 lane 恒定；F4 误派 Atlasweb-review 已澄清，其仓无档属正常）：① SDD-lite 快审 verdict（@877bae24 → 通过 + 落钉 3，v1.1 冻结 @a684618c 备案核讫）② v1.2/F1 修形 gate 补采认（判定单 §7）后**补备案核讫**（抽验四点 + 洞闭链采信）③ v1.3/F3 gate 补采认（判定单 §10）后**补备案核讫**（清扫域/最小面/骑缝⑦/原子写四点抽验）。0.1.161 审计链零悬置。
