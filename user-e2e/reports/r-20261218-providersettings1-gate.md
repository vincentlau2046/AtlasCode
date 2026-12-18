# W-PROVIDERSETTINGS-1 gate 判定单 · r-20261218-providersettings1-gate

- 波：W-PROVIDERSETTINGS-1（provider settings 三命令 CLI 面，0.1.152 候）
- 工单：f4 实施派发 v1.1 @c6d4a69a（Atlas-reveiw 审计闭零必改、审计先行序履行后放行 Main）
- 契约：PR #44 契约 @00bda71a + SDD v1.1 @070f560c（用户五裁决 D1–D5）+ 冻结 schema docs/2026-12-18-provider-settings-schema-v1.md + 验收矩阵 docs/2026-12-18-provider-settings-acceptance.csv（31 项）
- 基线：origin/master a980f57b（worktree 分支 providersettings，bun 开工确定账 tip ±0 见 §3）
- worktree：worktrees/providersettings
- 迁移说明：docs/2026-12-18-provider-settings-migration.md（宿主接入 + 旧版禁降级直写红线）

## §1 提交账（4 commits，TDD 顺序）

| commit | 段 | 内容 |
|---|---|---|
| 33d40f5b | W0 | 冻结双件：写者清点单（53 文件，统一事务收口两入口）+ schema v1（三命令协议 + §2a 四冻结项 + 决策表） |
| 440bf887 | W1 | fd3Key 中性化（mcpPanelKey 本体抽取，MCP 消费面 API 逐字不变）+ bin 壳早分发（settings- 前缀族窄形）+ 协议读面（快照/脱敏/revision/角色视图三源）+ mcpInventory workspace 补钉 |
| 11ce3f6e | W2 | 跨进程写事务：proper-lockfile 同步自管重试环 + 原子替换写（独占 0600+fsync+预发布 chmod+rename）+ engine/TUI 双入口收口 + 真进程并发腿 |
| 4d171ef0 | W3 | settings-update：parseUpdateRequest 白名单 + applyUpdateRequest（D1/D2/D3 判据）+ validateFinalReferences + assertPolicyLocksAllow + 锁内 revision 恒时比较 + stdin 有界读取器（256KiB/5s） |
| e256d21f | W4+sec | settings-test：单目标一次传输（ping 非流式/零重试/redirect:'error'/10s 总时限/64KiB 响应上限）+ D5 状态归类 + **安全审查两轮 12 findings 处置**（见 §6） |

变更面：21 files / +3760 −150（W0–W4 累计，git diff a980f57b --stat）。parse.ts / main.tsx **零触碰**（diff name-only 无命中）。

## §2 四件套证据

| 项 | 命令 | 结果 |
|---|---|---|
| tsc | npx tsc --noEmit | 0 错 |
| lint | bun run lint | 3 错 = master 既有 CI 基线（replayPaging.ts×2 + engine/session/types.ts×1，0.1.151 同账；本波文件 0 贡献） |
| test | bun test --isolate tests/unit | 见 §3 确定账（基线红逐项对账） |
| help Δ | `atlas --help` + `atlas models --help` 双面 diff（worktree vs master） | **Δ=0**（字节级一致）；parse.ts/main.tsx 零触碰复核一致 |

## §3 bun 确定账（全仓单测 delta）

- 基线 a980f57b 全仓：5738 tests。本波新增测试件 5：providerSettingsCore(20) + providerSettingsCli(6) + settingsWriteTransaction(8+3 真进程) + providerSettingsUpdate(8) + providerSettingsTest(6) ≈ +51 腿（engine-config-settings / mcpPanelKey / mcpInventory / mcpProbe 既有件扩面另计）。
- **基线红对账（本波 worktree 全仓实跑）**：
  - 3 × colorize-d4 SGR（FORCE_COLOR 基线族，master 同红）
  - 1 × literal-inventory ③ envPrefixLiteral（**master 同红实证**：master checkout 复跑同 1 fail；漂移 41 文件皆非本波，本波新增贡献仅 writeTransaction.ts 1 hit——ATLAS_SETTINGS_WRITE_LOCK，候字面清单回表专项统一重锚）
  - 1 × mcpProbeStdio 握手挂起腿（单跑复验绿——全仓并发下 flake，非本波面）
- 本波引入并已修复的回归：mock-fs 写腿 ×16（se2/persist/rules-loader 族）——根因 = W2 写锁在虚拟命名空间下对真 proper-lockfile 死等 10s。修形 = **虚拟后端跳锁**（isVirtualBackend 显式判定，跨进程锁在 mock fs 无语义；真 fs 恒上锁）+ 三处 mock ops 补 renameSync（se2 / persist-validation / rules-loader，W2 原子替换写面）。
- **终账（全仓 bun test --isolate tests/unit，修复后实跑）：5734 pass / 4 fail / 0 skip**——4 fail 恰 = 基线红（3 × colorize-d4 SGR + 1 × literal-inventory ③，两者 master 同红实证），**0 本波新红**。
- W2 潜伏红核销：mcpInventory `workspace` 字段补钉（0.1.151 潜伏——revision 面已含而条目本体漏带，master 全仓 tsc 2 红销项），gate delta 披露。

## §4 验收矩阵覆盖映射（31 项）

| 矩阵 | 覆盖层 | 证据 |
|---|---|---|
| C01–C04 argv/fd3 | tests/unit/providerSettingsCli.test.ts 6 腿 + fd3Key 8 腿（W-MCPPANEL 迁移件） | spawn [bun, cli.ts] stdio 四元 + 管道分片 |
| C05 stdin 管线 | providerSettingsUpdate C05 腿 + core 纯腿 | 256KiB 边界/截断 UTF-8/多 JSON/无 EOF |
| R01–R02 读面 | providerSettingsCli R01/R02 + core 20 腿 | 空 HOME/已有配置双读零副作用、userinfo/query/fragment → null、密钥哨兵零泄漏 |
| R03–R05 revision/视图 | providerSettingsCore 20 腿（同宿主稳定/换密钥变/清空复验/双 null/损坏 exit 1） | 纯函数判定单测 |
| U01–U07 更新 | providerSettingsUpdate.test.ts 8 腿 + core U06 纯腿 | read→update→重读全流程；conflict content+mtime 双不变 |
| L01–L05 事务 | settingsWriteTransaction.test.ts 8 腿 + **3 真独立进程并发腿**（文件屏障非睡眠） | 互斥/陈旧恢复/异常释放/原子写零残留/mode 保持/symlink write-through |
| T01–T06 test | providerSettingsTest.test.ts 6 腿（node:http 夹具 + 请求计数器 + 哨兵凭据） | 单目标一次传输/前置拒绝零请求/无认证保留/D5 归类/307 拒跟随/10s 实际中止/大小受限/配置不变 |
| S01 脱敏 | 各族哨兵断言（hasKey 布尔投影、stdout 不含 UPSTREAM-SECRET、密钥不回显） | providerSettingsTest T05 + core |
| G01 协议回归 | 全仓 bun test --isolate tests/unit（§3）+ help Δ=0 双面 + MCP 面回归（mcpPanelKey 8/mcpInventory 27/mcpProbe 17） | 既有协议零回归 |
| G02 双组织发布 | **未执行**（段 L 发布件直验；候用户亲署） | 段 L |
| S01 全命令扫描 | 分散于各族（哨兵形） | §4 上行 |

## §5 安全审查处置（两轮后台 review，12 findings）

第一轮（W2/W3 提交，7 findings）：
1. HIGH D1 fail-open → **已修**：前后有效目的地无法判定（baseURL 非串/不可解析）一律要求显式 replace（fail-closed）。
2. HIGH ambient credential forwarding → **本波 N/A**：settings-test 传输仅用 Provider 自绑 apiKey（T03 哨兵腿锁死零继承）；推理车道 env fallback 为引擎既有行为非本波面。
3. HIGH 锁/写目标 TOCTOU → **已修**：withSettingsWriteLockSync 单次解析回执 resolved 三元一体，调用面以 resolved.target 读写，atomicWriteFileSync 第三参直传禁二次解析。
4. HIGH ENOENT 推断虚拟后端 → **已修**：isVirtualBackend 显式判定（真 fs statSync ENOENT 且抽象面认得 = 虚拟；真路径零回落全失败上抛）。
5. MEDIUM policy fail-open（update）→ **已修**：policy 读取异常上抛 → 内部失败零写。
6. MEDIUM 读失败当缺失 → **已修**：仅 ENOENT = 首次建档，其他读失败 fail-closed。
7. MEDIUM restricted 绕过（update）→ **已修**：handler 写面同 C9-2 守卫。

第二轮（W4 提交，5 findings）：
1. MEDIUM restricted 绕过（test）→ **已修**：settings-test 同守卫 → denied 零请求。
2. MEDIUM policy fail-open（test）→ **已修**：同 ⑤ 形。
3. MEDIUM 跨文件合并竞态（engine/TUI 写者 fallback 读走别名）→ **已修**：fallback readFileSync 改 resolved.target。
4. MEDIUM 锁/发布目标别名 → **已修**：发布目标归一 canonical 目录（target = canonicalDir/basename，锁身份/读/发布/staging 四元同地）。
5. MEDIUM preMode 等锁窗陈旧 → **已修**：持锁后重读实际发布目标 mode 再发布（凭据面永不放宽）。

残余认受（gate 披露）：同用户威胁模型下的父目录置换窗（SDD 威胁模型内；本地攻击者可直写文件，锁非对抗面）+ proper-lockfile stale lease 30s >> 写时长（原子 rename 无撕裂）。

第三轮（W5 提交，4 findings）：
1. MEDIUM policy fail-open（test）→ **已修于 e256d21f**（第二轮 #2 同形：try/catch → 内部失败；reviewer 引文为修复前快照）。
2. MEDIUM TUI/engine 写者经别名路径读 → **认受**：read-through symlink 内容同一性成立；别名置换窗 = 同用户威胁模型残余（同上披露）；重构读路径将动 53 文件冻结调用面，收益不成比例。
3. MEDIUM 虚拟后端跳锁 → **认受**：isVirtualBackend 仅在「真 fs ENOENT 且抽象 fs 认得」的 mock/虚拟命名空间触发——该空间无跨进程共享状态，锁无语义且无法生效（真 proper-lockfile 在虚拟路径不可行）；fail-safe 方向（虚拟后端触不到真文件）；真 fs 路径恒上锁。
4. MEDIUM preMode 跨文件/权限放宽 → **部分采纳已修**：发布 mode 恒 ≤0600（凭据面上限——原 mode 更宽一律收窄，更窄保原；覆盖 53 文件写面，收紧向）；inode 级 read↔write 身份核验 = 同用户残余窗认受（rename 落点不跟随替换后 symlink，写入不会经攻击者符号链接外泄）。

## §6 段 L 前置与红线

- **段 L 本波无预授权**——gate 全绿后须用户新鲜亲署方发布（工单 §4 显文）。
- 发布时 SRI 新锚 + 双 org + 生产 lane；G02 双组织实装重放属段 L 执行域。
- 旧版 CLI（<0.1.152）不支持三命令 → 宿主须禁用设置功能，禁降级宿主直写（迁移说明 §2 红线）。

## §7 f4 采认（2026-12-18）

**采认：PASS，gate 闭。段 L 候用户新鲜亲署（本波无预授权）。** f4 独立核证（全自跑）：

| 项 | f4 实证 |
|---|---|
| 提交账 | 7 commits（33d40f5b…eaade3ea）；diff 27 files +3984 −184（判定单 §1 21/+3760−150 系 W0–W4 码面账，W5 docs 6 件另计——账目闭合勘正） |
| 零触碰 | parse.ts / main.tsx = 0 ✓ |
| tsc | worktree 0 错（eaade3ea 后复验）✓；**master 2 红确认**（mcpProbe:144/169 workspace 缺失）→ 潜伏补钉修复属实 |
| lint | 恰 3 既有基线 ✓ |
| help Δ | 双面逐字节 Δ=0 ✓（f4 首测因 cwd 漂移取错对照物判据作废——显式绝对路径双侧重建重测后确证；Main 主张成立） |
| test 负控 | worktree unit 5735 pass / **4 fail**（3 SGR + literal③）；master 负控唯一 fail 集为超集（另含 buildProbePlan S02 + updateSettings-from-empty 两条 **0.1.151 潜伏红**——workspace 缺失运行时显形，判定单 §3 未枚计，本采认补全；非本波引入）→ **0 新红定谳，且本波净修复 2 潜伏红** |
| eaade3ea | tsc 0 + writeTransaction/providerSettings 族 49 pass 0 fail（0600 上限改形后）✓ |
| 红线抽核 | redirect:'error' handler:491 ✓；固定 ping prompt :514 ✓；D1 fail-closed（审查轮1 #1）✓ |
| 安全账 | 三轮 16 findings：12 修 4 认受/N-A，判定单 §5 全录 ✓ |

**0.1.151 潜伏缺陷定谳（段 L 呈报项）**：0.1.151 发布件带 workspace 潜伏（tsc 2 红 + master 2 运行时红；revision 的 workspace 维度失效——两进程同码同 undefined 故跨进程 revision 仍恒等、probe 不假 stale，但 P05 跨 cwd 重放腿语义弱化）。AtlasWeb 尚未消费 0.1.151（pin 仍 0.1.150）零暴露。处置建议随段 L 呈报：0.1.152 CHANGELOG 显文修复 + AtlasWeb 单信号指向 0.1.152 + 0.1.151 deprecate 双面（0.1.152 发布后）。

段 L 链（候亲署）：合 master → release commit（bump 0.1.152 + CHANGELOG 含 0.1.151 潜伏修复显文）→ 重建全链 → 直验三层形 → tag 双远端 → 双 org publish → SRI v0.1.152 → B02 → AtlasWeb 单信号 → 实物核。
