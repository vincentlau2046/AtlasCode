# CT0 回执 · 项目任务写入正式包验证（2026-12-23）

- 卡号：CT0（PR #49 task SDD；正式包验证优先——缺口实证后才动引擎）
- 基线：master 656524dc；正式包 @atlasharness/atlascode **0.1.168**（`--version` 实读 "0.1.168 (AtlasCode)"；本地 tgz 与 registry sha256 MATCH——段 L 直验在档）
- 验证环境：/tmp/ct0 隔离安装（B02 布局）；HOME/ATLAS_CONFIG_DIR 全隔离零用户配置写入；授信仅经正式入口 `permissions trust grant`；样本全合成（含中文正文/描述）
- 执行者：atlas-mainline-f4（f4 lane，gate/直验域）

## 取证结果（正式接口逐字）

| 腿 | 操作 | 结果 |
|---|---|---|
| CT0-1 | B 项目未授权 list | `{"v":1,"error":"scope_denied"}` rc0 ✓（trust 同门同源） |
| CT0-2 | A virgin list | `{"v":1,"revision":0,"tasks":[]}` 单形逐字 ✓ |
| CT0-3 | A create ×2（含中文 subject/description/--blocked-by） | 回执 v/task_id/revision/status=pending + 任务字段；`blockedBy:["1"]` 方向正确 ✓；创建不接受 operation-id ✓ |
| CT0-6R | A git 根目录 list | 两任务可见，revision=2（与写回执同源计数）✓ |
| CT0-7R | A 子目录 list | **同 git root 归一共享列**（两任务可见）✓ |
| CT0-9R | B 独立授权后 list | **内容隔离**：A 任务零可见，B 自有 virgin 列 ✓ |
| CT0-10 | 会话快照（随机 SID） | `scope_denied: session record not found in trusted store`——私有列绑真实会话记录 fail-closed ✓；项目列与会话私有列两命名空间隔离（C3-(a) 在役直证） |
| 禁形 | list `--session-id` | rc2 argparse 拒绝 ✓ |

## 发现 1（finding，CT2 候裁）：symlink 别名入站列键分歧

- **现象**：`alias/A-link → projA/ws1`（symlink）入站 list → **空列**（virgin 形），而 ws1 实路径同 git root 列有 2 任务。
- **机制**（对树实锚）：trust 侧 0.1.161 realpath 归一匹配 → 别名入站**放行**；列键侧 `resolveProjectConfigKey` = `findGitRoot`（字面逐级向上，无符号解析）+ fallback `resolve(cwd)`（无 realpath）→ 别名路径落独立键 = **trust 身份与列键身份不一致**（coherence gap）。
- **定性**：非安全洞（同物理信任域内列分歧，零跨租户写）；可用性/一致性缝——可信用户经别名入站见空列。
- **处置建议**：CT2 候裁。修形方向 = cwd realpath 进键推导（**兼容性面 = 既有列键变更 → 照 CT2 条款另立兼容性裁决**，禁本卡内擅改）；Web 侧临时规避可入交付：「宿主调用传 realpath 后的 cwd」（符号链接入站时列可能为空）。

## 可交付 Web 能力（W42）

- list/create/update 契约形全数在 0.1.168 可用——**无新包需求**（CT2 仅候裁发现 1，不阻断 W42 消费）。
- 隔离模型 ✓：项目列 git-root 归一 + 会话私有列 f(session_id) 两命名空间互斥；trust 同门同源。
- 更新语义 ✓：只传改变字段；operation-id 可选仅审计；无依赖修改/删除/claim/release/跨清单搬运（禁开放入口全守）。

## 证据位与下一卡

- 证据：本文件 + PR #49 f4 复核评论（issuecomment-7975882419）+ W-P40-4/6 gate 活体账（工单 §10/§12）。
- 下一卡：CT1（单测增补 CT-01–08 → Main 落码 lane，已派）；CP0（f4 lane 续）；CT2 仅核验失败面动引擎（发现 1 候裁入 CT2 议程）。
- 阻塞：无。
