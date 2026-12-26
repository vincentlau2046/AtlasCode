# W-PSREAD-1 gate 判定单（2026-12-27）

- 卡：W-PSREAD-1 settings-read 无损门定位显文+投影韧性（产品代码卡，常态流）
- 工单：docs/2026-12-26-wpsread1-ticket.md v1.0（双签 @96f42931；预审 Atlas-reveiw 放行 A 主形+B 采+C 伴生+登记 1）
- 实施：Main lane worktrees/psread1 @da3de916（单提交 5 files +451/−13，基 96f42931）
- 审计：Atlas-reveiw 实施审计 PASS + 登记 2（(a) commit 文「stdout」系笔误实码 stderr 路径仅文案面；(b) C 门=parent :777 0.1.152 契约既有件，方向 C 零改动锁腿正形——工单 C 工作量高估登记，非缺陷）

## 一、修形三点对树直证（f4 gate 独立复核）

- **A**：handler catch 通用串+既有 error.message 拼接（`configuration cannot be represented losslessly: ${error.message}`）——定位显文可达 stderr；D4 exit 1/空 stdout 契约形不动。
- **B**：extractProviderViews 裁除 duplicate-id corruption class（原 throw 删除+D4 语义边界变更注释显文）——models 恒 string[] 形状零变，重复条目两次诚实呈现。
- **C**：parseUpdateRequest/锁腿形（parent :777 ProviderSettingsInvalidError duplicate model id 既有件零改动保持）。

## 二、f4 独立复跑（gate 腿）

- **判别族**：`bun test tests/unit/psread1-lossless-diagnostics.test.ts tests/unit/providerSettingsCore.test.ts` = **27 pass / 0 fail**（71 expect，788ms）。
- **tsc**：rc0。
- **canon（unit isolate，@da3de916 工作树）**：**6302/0**（6302 tests / 480 files，108s；基线群 6302=6295+7 判别族精确）——首跑 1 败 = **未具名时敏偶发**（三独立跑两绿，复跑即清；观测项登记，非卡引入面）。
- **全量 tests/ sweep（参考形 7197 tests/585 files）**：4 败 = 3×live IFF 网关类（G-α gelu/S5-4 NL/TUI PTY——CE2 gate triage 在册环境红，与树无关）+ 1×B-T11 脱敏红线（**负控定谳：主 checkout @96f42931 修前树同文件同腿红**（30 测 3 败于零改动树）=环境类非卡引入；w0138b func 族环境敏感登记观测）。

## 三、密钥卫生

- f4 probe 期 live cfg 真钥副本（job tmp sr-repro）**已 shred+清除**（Main 回执发现项，即时勘处）；仓内 fixture 哨兵化 grep 零残留（Main 腿验证+f4 复核）。

## 四、结论

**采认合入 master（ff @da3de916，origin/gitcode 双推）**；随下自然版段 L（B 形=发布契约面变更，直验三形必走）。worktrees/psread1 保留候段 L 后清理授权。观测项两条登记：canon 时敏偶发 1 例（未具名即清）；w0138b func 族 B-T11 环境敏感（修前树负控实证）。
