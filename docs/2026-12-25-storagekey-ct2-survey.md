# 存储键单射 + CT2 并波 · 勘察草案基座（规划腿零代码，2026-12-25）

- 地位：候办池并波（用户 2026-12-24 亲键；F4 排程确认「今起照准」）——本稿=工单草案基座（三件勘定），成稿回 F4 排预审（照五卡流）。
- 勘察锚：W48 §十二 F2 登记（memory 碰撞面）+ CT0 发现 1（symlink 别名列键分歧，CT2 候裁）+ CE1 裁定 5（cwd_realpath 宿主保证已采认，CT2 引擎本体修另行排队=本波承接）。

## §0 勘验面（四锚，对树直证）

1. **tasks 域单射先例形（形制锚）**：`taskListDirName`（engine/tasks/tasks.ts:366）=sanitize→恒等判别→非恒等走 `-h`+sha256[:24] 哈希目录名——**双命名空间相互单射**（0.1.154 安全 review #1 修形在役）。UUID/session-id 族恒等→读侧落钉零变。
2. **memory 面（碰撞源）**：`sanitizePath`（shared/path.ts:89）`[^a-zA-Z0-9]→'-'` 非单射（`/w/a-b`≡`/w/a_b`→同映；仅超长加哈希）——getAutoMemPath（paths.ts:213）直用，**无双命名空间**=W48 §十二 F2 碰撞面本体。消费面六件：memoryFileDetection（memory+tui 双副本）/index/swarm/teamMemoryOps/attachments/permissions filesystem。
3. **CT2 面（realpath 分歧）**：列键=resolveProjectConfigKey（configWriteCore.ts:213）=findCanonicalGitRoot（字面逐级向上无符号解析——CT0 对树实锚）+normalizePathForConfigKey；trust 侧 0.1.161 realpath 归一→**trust 身份≠列键身份**（coherence gap，别名入站空列）。**附加发现（本勘察新登记）**：getAutoMemBase（paths.ts:192）现返 projectRoot 字面（TODO 注记「git 域迁移后恢复 canonical root」未履）→ **memory 键≠tasks 键**（同项目两域键分歧——与 CT2 同 disease family，并波范围候裁项）。
4. **taskId/session 面（零变锚）**：getTaskPath 用 sanitizePathComponent（tasks.ts:354 `[^a-zA-Z0-9_-]→'-'`）于 UUID/session-id 族=恒等→0.1.154 读侧落钉不受单射化波及（快照读侧 f(session_id) 同形）。

## §1 三件勘定（工单核心）

**A · 单射化形（勘定=移植先例形）**：memory getAutoMemPath 换装 taskListDirName 同构双命名空间（sanitize 恒等→直名；非恒等→`-h`+sha256[:24]）——`-h` 前缀与直改名空间零交且相互单射（tasks 先例互证）；超长哈希后缀分支裁除（被双命名空间覆盖）。备选「恒哈希」否决：破存量单命名空间目录+可读性损失，无对偶收益。
**B · CT2 realpath 入键（勘定=引擎本体修+兼容性裁决随波）**：findCanonicalGitRoot 真实路径解析入列键推导（trust/列键同源收敛=CT0 建议方向；CE1 裁定 5 承接）；**兼容性=既有列键变更**（CT2 条款明令另立裁决——本波即其载体）：迁移策略 C-2 承载。getAutoMemBase canonical root 履行（TODO 销项）并入本件——memory/tasks 键同源化（同项目单键），范围候裁项呈 F4。
**C · 存量迁移（勘定=惰性重键+过渡读回退）**：两子面同策——①memory `projects/<lossy>/`：碰撞受害目录（a-b/a_b 合并态）内容归属不可自动判定→**惰性重键**（各项目下次激活按新键自建新目录；旧目录孤儿化保留只读）+过渡窗读回退（新键缺席时读旧键，两代安装源语义 0.1.171 先例同形）；②tasks 字面 git-root 键→realpath 键同策。禁批量迁移（内容归属裁决不可自动化=误并档风险）；孤儿目录清理由用户亲键另案（诊断≠清理授权纪律）。

## §2 波形建议（候 F4 裁）

并波=**两卡序贯同波**（一次一卡纪律内）：卡 1=memory 单射化+迁移（§1-A/C-①，先形小验证模式移植）；卡 2=CT2 realpath 入键+tasks 迁移+（候裁）getAutoMemBase canonical 履行（§1-B/C-②）。共享本 §0 勘察基座；卡序候裁（建议 memory 先=面窄证移形，CT2 后=兼容面大）。

## §3 开放候裁项

①getAutoMemBase canonical 履行是否入本波（键同源化收益 vs 波面扩大）；②过渡读回退窗长（建议常数+文档钉）；③孤儿目录清理由案（候用户，非本波）。
