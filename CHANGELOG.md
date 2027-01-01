# Changelog

本文件是 AtlasCode 的版本变更日志（repo 内真实落点；产品内 `releaseNotes.ts`
启动时抓取本文件缓存展示，见 `src/tui/utils/releaseNotes.ts`）。
版本纪律：`0.1.x` 内自主递增，跨 `0.2`/`1.0` 需产品裁定。

## v0.1.185（2027-01-02）

- 在 60×16 全屏及缩放后仍可翻页核对长命令并选择批准或拒绝。窄屏审批期间展开的任务栏会让出空间，审批结束后恢复。
- `/tasklist` 可回看任务的多次执行结果。失败、重试与重启后仍能核对各次记录。
- AtlasWeb 可协商续聊正文增量、直属后台代理的普通审批预览与单项控制，以及版本化评审回执的持久用户消息 UUID。
- 公开工作记录支持按原用户消息查直属代理终态及工具证据。搜索摘要保留原文大小写。

## v0.1.184（2027-01-01）

- 修复全屏会话中调试面板遮挡最终回复、审批选项和中断回执的问题。显式开启调试时仍可查看事件。

## v0.1.183（2027-01-01）

- 补齐持续会话的恢复、历史搜索和导出。任务列表保留已完成记录，并显示就绪、阻塞、执行结果和待核实状态。
- 准确显示并行工具失败、Bash 退出码和输出。中断保留一份流式正文，并停止前台 Bash 进程组。
- CLI 提供独立协商的历史节点派生、版本化行评审回执和回合内补充指令。补充指令不解除审批或提问。

## v0.1.182（2026-12-29）

- 可选的提问通道脱敏时序、输入关闭通知和答案消费回执，按进程、回合、会话及请求关联。
- 新增 `turns capabilities --json` 和 `turns get`，可跨进程核对已登记的主回合结果。没有可信记录时返回 unknown。旧调用方式无需变更。

## v0.1.181（2026-12-26）

**W-PSREAD-1：settings-read 无损门定位显文 + 重复 id 可读化**（工单 v1.0 双签 @96f42931 + gate 判定单 @958cf987 采认合入 @da3de916；0.1.181 候→现版）。

- **定位显文（A）**：D4 触发时 stderr 携带具体 corruption 定位（provider 名 + 重复 model id 等——传播既有 error.message）；原通用串覆盖致用户零诊断路径。
- **重复 id 可读化（B）**：裁除 duplicate-id corruption class——models 恒 string[] 投影形状零变，重复 id 两次诚实呈现（单条重复 id 不再砖化整个 provider 设置读取面）；D4 仅对真不可表达域触发（语义边界变更落码显文）。
- **写面防再入（C）**：settings-update 拒 duplicate-id 条目（0.1.152 契约既有件锁腿保持正形）。

## v0.1.180（2026-12-25）

**存储键卡 2：getAutoMemBase canonical 履行（并波收官）**（并波工单 v1.0 卡 2 + gate §七 @8c282839 采认放行段 L——合入面 tip 09ff40d1 核对一致；0.1.180 候→现版）。

- **getAutoMemBase canonical 履行**：projectRoot 字面 → git-root canonical（同仓所有 worktree 共享一个记忆目录——TODO 销项；第二迁移面同策：惰性重键+30 天窗回退）。
- **CT2 双副本同改**：realpath 入键（CT0 发现 1 双向销项——别名/realpath 入站同列互见，Trust 身份=列键身份收敛）。
- **三代读链**：[canonical+单射]→[字面+单射]→[字面+lossy] newest-first 回退（禁递归+链序单测锁形；链级窗锚最新卡发布=2026-12-27T00:00Z）。
- 双副本窗锚刷新（登记 1 字形-实码 gap 修形）+ 家族 63/63 GREEN + 最小 diff 2 文件。

**破坏性变化**：行为面——memory 目录键 canonical 化（30 天窗内旧数据可读续接 0.1.179 窗语义）。

## v0.1.179（2026-12-25）

**存储键卡 1：memory 单射化**（并波工单 v1.0 @cbb5d653 双签 + gate 采认 @56e217f8 放行段 L——合入面 tip ec1660fb 核对一致；0.1.179 候→现版）。

- **projectKeyDirName 单源同构**：taskListDirName 双命名空间先例形移植（safe 直名；否则 `-h`+sha256[:24]）——双副本（engine/tools/files/fileUtils.ts + kernel/utils/fileFlush.ts）换装保真，单射性恢复（`/w/a-b`≢`/w/a_b`）。
- **迁移面①惰性重键**：路径键含 `/` 恒非恒等 → **全部存量目录重键 `-h` 形**（广谱于勘察碰撞框架，工单冻结面所辖）；**30 天过渡窗**：窗内新键缺席读回退旧键（可见性保持），窗外旧目录孤儿化读不可见（用户显文随 SRI）；禁批量迁移（碰撞内容归属不可自动判定）。
- 活体：碰撞异映 `-hda716785`/`-h69c0001a`/恒等分支/长键分支/legacy 形逐字节。

**破坏性变化**：行为面——memory 目录键全量重键 `-h` 形（30 天窗内旧数据可读；窗外孤儿化）。升级须知：跨 0.1.179 前后版本混用期 30 天内读写连续。

## v0.1.178（2026-12-24）

**W48-CX 五/六轮加固 rider**（gate §十一/§十二 @9f1cf73d/@d53d4505 采认；折入面 9 件 tip 662f68b8 核对一致；0.1.178 候→现版）。

- **读面设门**（重裁四理据：家族成例同门/内容通道 fail-closed/project 全门 user 全开无事故缝/Web trust 先行）——未信任 project list/get/create 全 scope_denied（活体）+user 双腿开放；T40d 不动点全尾零残。
- **F1 不动点无界化**：T40e 五重引号全尾零残活体；T40 族闭合宣告（六轮迭代结构收敛）。
- **F2 存在性 oracle 堵**：未信任 existing-path create → scope_denied 逐字。
- 四件套 6251/5 基线精确（T21 fixture 减载生效）。

**破坏性变化**：无——读面设门为安全收紧（未信任态拒绝面扩齐至家族成例）。

## v0.1.177（2026-12-24）

**W48-CX §11 三轮加固 rider**（gate §十一 @ffb94cc5 采认；0.1.176 带三 minor 缺口——本版恢复「在役面=全采认面」不变量，0.1.176 随 deprecate）。

- **F1'' 脱敏补形**：单引号/`=` 引号形态凭证零残留（`--token [redacted] --api-key=[redacted]` 活体）。
- **F2'' 存在性 oracle 堵**：未信任 existing-path create → scope_denied 逐字（路径存在性零泄漏）。
- **F3'' 祖先 symlink 链拒扫**：外指 .atlas 含敏感项 → items[] fail-closed（读面零旁路）。

**破坏性变化**：无——纯安全加固面。

## v0.1.176（2026-12-24）

**W48-CX：零副作用只读命令族（五卡工单化末卡）**（工单 v1.0 @73de696e 双签（预审放行零必改）+ gate 终验 @ef711f92（两轮修形+安全 8 findings 闭环；CX-07 旁路面闭合活体）放行段 L——合入面 tip 92f726d1 核对一致；0.1.176 候→现版）。

- **CX0 只读命令族**：goal 只读/context 恒 null+unavailable（禁推测值）/usage=tui 域 DEP-3 处置（自建 manifest-only 禁 cli→tui import）/memory 只读+CAS 字节域单源（CE2/CD1a 同族；create 仅 null 双向）/plugins·skills·hooks 三行表/goal condition 超限 truncated:true additive。
- **CX-07 四域 argv 旁路收紧**：plugins install x/hooks enable x/skills run foo/context foo → 稳定 unsupported rc 非 0（活体逐字闭合）；hooksCore enabled 面 = hooksConfig.ts 双纯谓词消费（allowManagedHooksOnly 履行）。
- **硬边界八零 + CX-01～08 判据面**：零写入/零网络/零推理/零目录创建/零进程/零持久/零推测/零旁路。
- configDirLiteral 单源改形（ATLAS_CONFIG_DIR 派生族）。

**破坏性变化**：无——只读命令族 additive；既有命令行为零变。

## v0.1.175（2026-12-24）

**W47-CD 安全二轮修形收口版**（gate 判定单 §七 @96d26bf6 增量采认；v0.1.174 发布面漂移——合入后安全修形 22f17f4c 未及入版，本版即安全收口，0.1.174 随即 deprecate）。

- **checkpoint restore 规范包含双查**：词法+realpath（symlink 穿出工作区拒；rm/write 走 canon 关 verify/use 缝）。
- **capture/record 有界读**：stat 门+cap+1 读，'oversize' 哨兵零超限字节保留。
- **turn 句柄制**：嵌套/交叠批次 fail-closed 拒绝，end 仅收口匹配句柄。
- **changes list**：`-c core.fsmonitor=false`（仓配置代码零执行）。
- 新腿 CD1b-T13~T17 + CD2-T08（定向 34/34；全量 fail 集=基线 5 精确吻合）。

**破坏性变化**：无——纯安全加固面。

## v0.1.174（2026-12-24）

**W47-CD：文件预览臂决策期绑定 + 检查点子系统 + changes list**（工单 v1.0 @1dcffe04 双签（预审放行零必改+登记 2）+ gate 采认 @0f016206（LA/LB 独立活体——LB 决策期重哈希 fail-closed 两域逐字节直证）放行段 L；0.1.174 候→现版）。

- **CD0 file_preview 臂**：settleApprovalViaChannel 单源装配（禁第二套）；摘要标注摘录形（post_sha256/diff ≤128KiB/binary 三字段全形面）；Edit 预览收编 computeEditReplacement 单源 + pre-image stat 前置门 8MiB + diff 生成异常 → unavailable fail-closed。
- **CD0b 决策期重哈希 fail-closed**：pre_sha256 = 审批时磁盘字节域 / post = 投影域（与 CP1-X3 同构**分域并行不混**——sha256 原语共享、钉逻辑分立）；决策前外部篡改 → approve → 重哈希失配 → **零写入**（LB 活体逐字节直证）。
- **CD1 写入 CAS + CD1b 检查点子系统**：engine 自有 attribution:'tool_only'（shell/bash 不可恢复如实=诚实边界）+ manifest 逐 turn + 1MiB/200 上限 skipped 诚实边界 + 三命令 CLI（trust 同门）+ **永不 git 破坏性命令 grep 守卫腿族**。
- **CD2 changes list**：只读 porcelain=v2 -z（execFile argv + GIT_OPTIONAL_LOCKS=0）+ 非 Git D6 闭集 + source 双值分立（D1 同形）。

**破坏性变化**：无——additive 面（file_preview 臂为 opt-in 审批流新增能力；changes/checkpoint 新命令族）。

## v0.1.173（2026-12-24）

**W46-CR：诚实边界运行事件流**（工单 v1.0 @b2114fb0 双签（预审有条件通过——必改 1 八行矩阵补齐折入）+ gate 采认 @1b3d6c25（L3 活体抓获必改→修形复验闭：registry 邻位挂沿主后台形覆盖 + T12 判别腿 13/13）放行段 L；0.1.173 候→现版）。

- **CR0 opt-in 运行事件流**：`--run-events-version 1`——run_id 显式映射（uuid 八段案 A 同族+映射表单点+禁可逆编码内部名）+ turn-scoping（CR-07：历史会话新回合序列独立）+ 32KiB 字节界截断 + ended_at 仅终态 + **无 running 观测禁终态伪造**；registerTask/emitTaskTerminatedSdk 双挂钩 + backgroundTaskRegistry emitTaskStarted 邻位挂沿（Bash 主后台形覆盖——gate L3 必改修形）；**CR0 状态迁移沿读法**（非周期输出流——Web 侧 mid-run 流须 CP 系新协商，判定单 §二 显文）。
- **CR1 runs capabilities 早拦截**：七旗标如实显文（能力旗标显式 false 族=通过条件——**永不伪造**：宿主见 false 即隐藏按钮，零伪能力面）。
- **CR2 control_request 未知子类型显式 error**：default 分支 `unsupported_control_subtype` error（request_id 回带）——**未知子类型静默挂死销项**。
- **output 脱敏归 redaction 族**：路径出现即 fail（CR0 RED 零 output_file 断言）+ output.text 转录域同敏显文（32KiB=尺寸界非内容过滤）。

**破坏性变化**：无——全旗标协商制 opt-in（不传旗标零行为变化）；CR-08 旧端兼容负控（旧端零新行+未知 control_request 显式 error）。

## v0.1.172（2026-12-24）

**W45-CB：CB0 执行记录 session_id 补齐 + D6 勘误落节**（工单 v1.0 双签（预审放行零必改）+ gate 采认 @c6c97fac 放行段 L；0.1.172 候→现版）。

- **CB0-2 执行记录 session_id 最小 diff 补齐**：`TaskExecutionRecord` + `BindTaskExecutionRequest` additive optional `session_id`（落盘时补形）；print.ts bind 站点捕获；投影携带 session_id——**投影时注入否决**（查询异进程不得以注入值归属=误归属防线）；跨进程 session_id MATCH-event 活体直证。
- **§8 D6 勘误节**：CE2 schema §5 rc 形订正引用（e4512ba6——四形全 rc0 stdout JSON 分立态/trust 两形分立）+ 消费判据钉形；**冻结段零改写**。
- **§9 additive 登记**：schema 增补面记录（v1 additive 契约测试 CB0-T01~T07 新正典号防漂移）。

**破坏性变化**：无——additive optional 全零影响旧消费者。

## v0.1.171（2026-12-24）

**W44-CS：独立设置中心 AtlasCode 配套**（工单 v1.1 @612043ea 双签（F4 对树仲裁销预审必改 1）+ gate 采认 @2ac3a241（必改两族修形复验闭：三锁七键 canonical + 探针新名对表）放行段 L；0.1.171 候→现版）。

- **CS1 settings-read additive view 投影**：`buildSettingsView` 纯函数——封闭枚举四集分列（`view.origin` user|project|local|policy / `providers[].source` 五值含 environment / `settings_file_errors[].source` user|project|local / wire 通用 source 七值，各集 governing doc 分立禁合并）+ `settings_file_errors`（corrupt|invalid）明示 + 禁返面脱敏（env 原文/apiKey/全量配置路径零泄漏）+ **读取零副作用**（无推理/无网络/无文件写/无目录创建）。
- **CS2a capabilities auto_diagnostic**（additive 恒在场键——冻结锁三处升级七键 canonical）：configured/model_ref 披露门内 + credential_status ∈ unverified|missing + note=static_config_only，零网络探针；verified|invalid 留冻结枚举位。
- **CS2b approval_denied.auto_failure_kind → permission_denials 记账面**（F4 B 形裁定 @56309e06）：failureKind 三分类（unparseable|timeout|service_error）落 permission_denials additive——**approval_denied 事件族零发射守恒**（W-P40-5 (a) 结构性零事件不重开）；正常拒绝不带 failureKind，fail-closed 行为零变。
- **§5-④ npm 单组织首发钉形（本版生效）**：`package.json` name 与 `identity.ts PACKAGE_NAME` 同一变更 → **@atlaswork/atlascode 唯一发布通道**（2026-12-23 用户指令）；两代安装源 update 语义——≤0.1.170 @atlasharness 安装查旧通道终版 0.1.170（恒无更新=正确终态），0.1.171+ @atlaswork 自然续链；bin 双命令与 HTTP UA 不受影响。
- 契约 schema：`docs/2026-12-24-w44-cs-settings-view-schema-v1.md`（四集分列显文 + B 形裁定登记）。

**破坏性变化**：发布组织切换——`@atlasharness/atlascode` 终版 0.1.170（历史在档，零追溯）；后续版本仅 `@atlaswork/atlascode`。行为面 additive 零变（旧消费者零影响）。

## v0.1.170（2026-12-23）

**W-CE2-1 引擎腿：任务执行绑定 `task_execution_version=1`**（CE2 前置门全链：CE0/CE1 取证评审 → 双签合流 → W-CE2-1 契约卡 v1.1 审计闭（Atlas-reveiw 五基点 PASS）→ gate 采认 @c951d7bf（四件套+负控+活体七腿）放行段 L；0.1.170 候→现版）。

- **宿主指定任务启动**（CE0 Q1 补齐）：`--task-execution-version 1` 与 `--task-execution-id/-task-id/-expected-revision/-turn-id` 五旗标并设（argv 分立零 shell）——启动即按 CLI 写面同族 CAS 绑定（**绑定即认领**，owner=execution_id；与 teammate `findAvailableTask` 域天然互斥）；失败 = stderr 单行封闭枚举（`revision_conflict`〔=409 钉〕/`already_claimed`/`already_resolved`/`blocked`/`task_not_found`）exit 1；argv 校验败 exit 2。
- **turn_id = 案 A**（CE0 Q5 补齐）：宿主生成随请求传入、引擎逐字回带；uuid 形校验拒非形 fail-closed；`sequence` 同 execution 单调持久（跨进程续跑，宿主按游标去重）。
- **事件族 + 终态回执**：`task_execution` `{v,execution_id,turn_id,sequence,status,ts}` + `task_execution_result` `{execution_id,task_id,final_status,revision_after}`（sdkEventQueue 通道，正常/错误双路径 flush）；**终态零 task store 写**（final_status=执行终态非任务状态、revision_after=观测值——显文守恒）。
- **执行记录落盘 + 跨进程查询**（CE0 Q2 补齐）：`$CONFIG/tasks/{列键}/executions/{execution_id}.json`（tmp+rename）；`atlas tasks executions get|list --json --version-contract 1` 查询动词族——键推导单源在引擎，宿主经 CLI 代调消费禁直读记录文件。
- **契约 schema v1 文档**：`docs/2026-12-23-ce2-task-execution-schema-v1.md`（宿主腿消费面；字段增删=新协商版本，双向知会义务显文）。

**破坏性变化**：无——新面全部旗标协商制（不传旗标零行为变化，缺席零事件守恒）；teammate 域/快照桥面/任务状态联动零变（缺席 4/6/7 零改承诺守恒）。

## v0.1.169（2026-12-23）

**W-P40-7 第七卡：ExitPlanMode 计划审批模式短路修形**（CP0-F1/F2 双 HIGH 销项；工单 v1.1 @d643d78a 全链：SDD 三钉（review 预注 3 终裁）+ gate §7 九格/六格活体 + review 实施审计 PASS；0.1.169 候→现版）。

- **planRouting 前置单支**（新 `src/cli/planRouting.ts` 路由核，askRouting 同构）：ExitPlanMode 计划审批自审批门内前置提升至 gate 裁定+发射面后、auto 分类器前——**auto 分类器结构性不再到达 ExitPlanMode**（CP0-F1 销项：分类器代批计划消灭）；**bypass 直通被前置支拦截**（CP0-F2 销项：零审阅放行消灭）。
- **显式通道 = 宿主计划回路（任意模式）**：auto/bypass + `--approval-channel` → approval_request kind='plan' + plan 臂全形上 wire（0.1.165 臂判据全带）+ 人工批准显式回执——CP0 活体反向直证（三模式 kind=plan+臂+批准全绿）。
- **显式模式无通道 → 显式 deny**：`plan_review_unavailable` 独立常量（不入 ApprovalDigestReason 审批域；deny 零 approval_denied 事件——W-P40-5 必改 1 (a) 形同款结构性零发射）；ExitPlanMode 零执行零「approved」非人工路径（F1/F2 销项判据可观测形）。
- **default 模式全形零变**：前置支仅显式模式结算/否认（预注①(a)）——规则前置腿→approval 分支既有序落穿保真；pending-gated 守恒。
- **settleApprovalViaChannel 单源提取**：:1886 approval 分支体原位提取闭包，前置支 settle 与 default 分支共一函数——臂构造/决策映射零复制（禁第二套臂构造结构性履行）；hardDenied 先决（gate 硬拒胜过通道路由——W-P40-5 finding-1 同款防回归 PL-3）。

**破坏性变化（升级须知）**：auto/bypass 无通道会话中 ExitPlanMode 从「静默批准+执行」改为**显式 deny**（`plan_review_unavailable`）——模型面从歧义推进改明确不可用；auto/bypass + `--approval-channel` 宿主**新获得计划审阅回路**（计划正文可见+人工批准）。default 模式行为零变。
## v0.1.168（2026-12-22）

**W-P40-6 第六卡（P40 收官）：项目列读 face——`atlas tasks list`**（工单 v1.4 @d609bb45 全链：SDD @6f54436f 终裁 §8 @e648a627 + review SDD PASS 零必改 + gate §10 @3f17ea06 + 必改 1 裁处 §11 + 修形复核 §12 + review 闭认；0.1.168 候→现版）。

- **`atlas tasks list --json --version-contract 1 [--cwd <dir>]`**（tasks 命令族新读动词，Form A——旗标形与写动词逐字同族）：**项目列只读**（resolveProjectConfigKey canonical 键与写面同函数同参 = warm-up 同源同店结构前提）；kernel/TUI 店结构性排除（零 import 路径）。
- **回执白名单钉死单形**：`{v, revision, tasks:[{task_id,subject,status,blocks,blockedBy[,description][,owner]}]}`——**顶层 revision 单义**（写事件计数器，与写回执同义同源；per-task revision 双义禁形）；virgin 单形 `{v:1,revision:0,tasks:[]}`（ENOENT→0 同源常数；`.revision` 在档空列 = revision:N 自然形非强置）。
- **读核判别序**（engine/tasks/listRead.ts 新读核单源）：virgin/unavailable（基础设施）/too_large/inconsistent（驻留损坏全量 fail-closed——含 **blocks 悬空 post-projection 检查**〔对齐冻结 D5 文字；list 较 snapshot 严 = D1 outlier 处置显文〕）/本地严格 .revision 读（区分「ENOENT 且有任务」畸形 vs virgin——判别序两支结构前提）。
- **warm-up 出口（发现制第二出口）**：list revision → create CAS expected=revision（与冲突回执出口并存；复合 warm-up 一步化入禁形族；调用方两步显式）。
- **R-6 禁形族**：写旗标八种/复合 warm-up/--session-id（两列互斥结构性执法——旗标面即列边界）/未知旗标+位置参数全 rc2；纯只读零 hooks 零持久化（早拦截块先于 TUI 前向）。
- **读面一致性模型显文**（listRead 头注三条）：原子替换前提/revision 陈旧窗容忍（禁内部补偿重读——warm-up 撞窗 = CAS conflict 安全向兜底）/R-4 at-rest vs 瞬态判别序。
- **D1 双义显文**：list revision=写事件计数器（与写回执同族）vs snapshot revision=D5 内容哈希（冻结异义 outlier）——usage+读核头注双落位。
- 预注 2a status 闭集出集判别（与写面三值单源同族——防手改存储出集值流入宿主呈现）。

**破坏性变化（升级须知）**：无（纯 additive 新读命令；写面/snapshot 冻结面零变——102 腿回归背书）。
## v0.1.167（2026-12-22）

**W-P40-5 第五卡：ask 通道模式短路报裁**（C2 直验发现销项；工单 v1.3 @20d9d4f6 全链：SDD @1dc65e86 终裁 §7 @c914b95e + review SDD 两必改 §8 @a3a9fe9e + 安全 review 两 findings 修形 + gate §9 九格活体 + review 实施审计 PASS；0.1.167 候→现版）。

- **前置单支路由核**（新 `src/cli/askRouting.ts` 单源纯函数）：AskUserQuestion 路由自审批门内 :1847 位**前置提升**至 gate 裁定后、auto 分类器前——路由序实勘定谳（auto 分支双 return 使条件改写死码/bypass 零 verdict.ask，前置提升为唯一可达修形）；toolName 判据独立于 verdict.ask = bypass 可达。
- **Fork A-(a) 双同意粒度**：**显式 `--ask-channel` 胜过模式短路**——bypass/auto 模式下通道在场即提问（bypass 治权限问询、--ask-channel 治问题路由；用户不传 flag = 完全控制保留）。**bypass+通道 = C2 原洞闭合直证**（L-1g：bypass 亦发射 ask_user_request+载答）。
- **Fork B-(i) 显式 unavailable deny**：auto/bypass 无通道 → `{allowed:false, reason:'user_consultation_unavailable_in_mode'}`——**零 answers:{} 空答残留**（「未问 vs 已答空集」歧义闭死）；reason 独立常量不入 ApprovalDigestReason 族；**deny 零 approval_denied 事件**（B 卡 scope 双值冻结不越，发射站后构造结构性保证）。
- **Fork C 分类器结构性移出**：问用户非分类器可代决——auto 模式 AskUserQuestion 恒在前置支结算（classifier_calls=0；Codex 验收腿：真实 allow/deny/unparsable 三路径 WebFetch 承载活体全绿）。
- **安全硬化两 findings**（修形 cbdda5cd）：gate 硬拒（策略/工具禁用/hard_rule）胜过通道路由——hardDenied 先决 fallthrough，零硬拒放行口 [HIGH]；effectiveMode `??` 链单源（显式 --permission-mode bypassPermissions 旗标误派修形 [MED]——f4 活体矩阵补丁前独立抓获同形）。
- default 模式全形零变（通道缺席落穿 D5；TUI 面零触）。

**破坏性变化（升级须知）**：无破坏——auto/bypass + 显式 `--ask-channel` 的宿主**新获得提问回路**（原 answers:{} 空答续跑形废除）；auto/bypass 无通道时 AskUserQuestion 显式 deny（原空答执行形除名——模型面从歧义空答改明确不可用）。
## v0.1.166（2026-12-22）

**W-P40-4 第四卡：Task 写面契约钉形**（工单 v1.3 @8208144c 全链：SDD @52ede2d3 终裁 §7 @b19e7d3c + review SDD/实施双审 PASS + gate §9；0.1.166 候→现版）。

- **C4-(a) 全写者 choke bump**：createTask/updateTask 本体 = 计数器 choke（列锁内写后 bump 同锁原子，**写即 bump 零 diff 门**——revision 语义 = create/update 写事件计数，含语义 no-op 覆写；deleteTask 主 unlink 与 hook 回滚不 bump 显文）；**列锁单锁制**（taskPath 锁写路径退役，零嵌套零逆序零死锁面）；L1 claim 升级列锁形（check+claim 原子性强于现状）+ L2 禁同锁重入改 unsafe+显式 bump（proper-lockfile 非重入死锁面除名）；工单七旁路点（engine 工具/swarm/级联/blocks/unassign/TUI 全家）经 choke 零逐点改动自动覆盖——**CLI CAS 对全写者并发生效**。
- **C5-(i) create CAS（发现制）**：createTaskWithRevision 可选第 3 参 expectedRevision（absent=盲写形引擎内部零破坏；present=锁内 CAS，conflict 形零写入）；CLI `--expected-revision` 必选——**冲突回执 `{error:'revision_conflict', current_revision}` = 客户端 re-read 出口**（首建 expected=0 / 上次回执 revision / 冲突回执 current；**禁自动重试**显文）；冲突闭集沿族零新码，回执白名单零新增。
- **C3-(a) 列命名空间契约显文**：CLI 写=项目列（git-root canonical 键）vs 宿主 snapshot 读=会话私有列——**两群体不相交，写后读不可见**；CAS 保证范围 = 项目列内 CLI↔全写者；有损键双计数边界登记（kernel 裸 sanitize 与 engine 单射映射既有裂缝，本卡不修）；`--session-id` 禁形 = argparse 拒绝（T-17）。
- kernel 双副本 bump 原语逐字同形 + 跨引用 drift 注释 + 同目录 drift 检测腿（义务 a）；T-14 两列隔离 / T-15 CLI×engine 交叉写 CAS（RED 取证）/ T-16 create 重放两项并存 / T-17 禁形 / R-1~R-9 逐写者 bump 腿。

**破坏性变化（升级须知）**：`atlas tasks create` 增必选旗标 `--expected-revision <n>`（0.1.163/165 既有脚本需补旗标——首建传 0，后续取回执 revision 或冲突回执 current_revision）；其余 additive/fail-closed。
## v0.1.165（2026-12-22）

**W-P40 三链并版重发**（内容 = v0.1.164 同源三链；v0.1.164 双 org deprecate——发布件 dist 陈旧：`npm publish <tgz>` 直发绕过 prepublishOnly 全链重建〔0.1.148 教训换缝复发：tgz 文件发布不触发发布脚本，仅目录发布触发〕，重发件自 release commit 现建 dist 全字面验证后发布）。

三链面（① AC-07 硬化 rider / ② AC-05 plan 臂 / ③ C1 ask 通道修复）详见 v0.1.164 条目（同源 payload，版本号重打）。

**破坏性变化（升级须知）**：无（同 v0.1.164 条目）。

## v0.1.164（2026-12-22）

> **已双 org deprecate（发布当日）**：发布件 dist 陈旧（tgz 直发绕过 prepublishOnly 全链重建）——勿用；在役 = v0.1.165。

**W-P40 三链并版**（段 L 授权带内；三链各自审计线闭合 + verdict 三链分节记账；0.1.163 双 org deprecate 后继任版）。

**① AC-07 安全硬化 rider**（W-P40-2 §9；review 硬化 findings 采认，备案核讫在档）：
- **列目录单射映射**（tasks.ts taskListDirName）：sanitize 恒等 → 直改名空间零变（0.1.154 session-id 读侧零影响）；有损 → `-h`+sha256 24hex 后缀——列目录碰撞 [HIGH] 面封死（teams taskListId 跨域同受益）；T-13 碰撞活体腿对发布件复验 = 段 L P0 腿。
- update subject 校验 + 锁内新鲜读 + revision fail-closed（tmp+rename 原子）。

**② AC-05 plan 臂上 wire**（W-P40-3 第三卡；工单 v1.3 @a1f4edb8 终形 + §13 review 实施审计 PASS；gate §12 @7d200be6）：
- **approval_request 新 kind `'plan'`**（ExitPlanMode 专用，additive optional——'other' 未登记禁批语义零变，旧消费者零回归）：结构化计划载荷随行 `{v, plan_file?, plan_slug?, version?, content_state, content?}`（键闭集，content 仅 complete 态）；content 源 = tool input.plan 提交版（用户所批准对象）；version = 全文 sha256 同源（too_large 态保持——身份面不随可见性降级）。
- **修复在役 fail-closed 死面**：'other' kind 恒 unavailable = ExitPlanMode headless 审批自 0.1.155 起不可批——计划=审批对象本体，不可见即不可批，载荷必须随审批行走（臂形 = 唯一零新持久化且发射时全可达的形）。
- **量级与诚实语义**：PLAN_ARM_MAX_BYTES=65536（UTF-8 字节）；too_large → content 省略 + digest `{unavailable, plan_too_large}` → 0.1.155 fail-closed 不可批（approved 决策经落钉 c 通用门映射 deny）；absent（plan=null）=「退出计划模式」本体全可见可批、version 省略（sha256("") 谎报形禁）；组装失败臂整弃禁半形（digest 面兜底）。
- 身份面只读窥视（peekPlanSlug 禁铸造——铸造=捏造身份，缺席省键）；臂脱敏族三字段全入 inherited_from 族（禁入日志/导出/诊断；本机 stdout 契约面例外）。
- P-1–P8 核验腿矩阵（批准≠提权：退出后 effective == 进 plan 前记录值；臂键闭集零授权语义键）。

**③ C1 ask 通道答案校验双缺口修复**（消费端审计 PR #48 实跑实证；裁定单 @d5183840 + gate @f1077af3 + review 增量线 PASS）：
- **C1b [HIGH]**：全覆盖核验 `in` 走原型链——问题文本 'constructor'/'toString' 等 Object.prototype 名时缺答被误判已答（答案结算原子性破口）→ `Object.prototype.hasOwnProperty.call` 自有属性单源封死。
- **C1a [MED]**：session_id present-but-invalid ≠ absent——非字符串/不同值 → warn+跳行继续读（禁视同省略放行；D8 镜像从严向）。

**破坏性变化（升级须知）**：无（三链全 additive/fail-closed 收紧形；'plan' 为 additive 新 kind——旧消费者未登记 kind 走 0.1.155 fail-closed 不可批 = 行为与 0.1.163 恒等零回归）。

## v0.1.163（2026-12-22）

**AC-07 Task 写面最小子集**（W-P40-2 第二卡；工单 v1.0 @05563dae 终审双签 + review 必改/预注折入 + 判定单 §8 gate 采认 @304206ef + 备案核讫；0.1.163 候→现版）。

- **`atlas tasks create|update --json --version-contract 1` 双动词**（D6 族 rc 形；`--ask-channel`/`--approval-channel` 同族隐藏 flag 形）：create 回执白名单 `{v,task_id,revision,status,subject,description,blocks,blockedBy}`；update 携 expected_revision 乐观并发（**新独立命名空间列级 revision 计数器**——trustRevision 首写形同族，create 回滚不减单调；读侧 0.1.154 snapshot D5 digest 投影等值 token 双面并存零互踩）。
- **失败枚举闭集六值**（与 A/B/trust 卡族表同单对账）：invalid_request / revision_conflict（携 current_revision）/ **task_not_found（独立值）** / **scope_denied（trust-gate——0.1.161 realpath 归一后形同门）** / hook_rejected（create 回滚/update 不回滚——engine 语义零变）/ storage_error；rc0 业务形 / rc2 语法形 / rc1 内部形。
- **红线五条**：引擎 ID/状态语义纯化（禁伪装面）；scope 隔离（写键单源 resolveProjectConfigKey realpath 归一后形）；零覆盖他窗（列锁内 CAS+计数器同锁原子，零旁路直写）；Hook 拒绝 rc0 显文禁静默；无契约时只读总则延续（claim/release/拆分排序后续卡预留）。
- operation_id 仅审计 echo 非去重键（trust 裁决①同形）；核验腿矩阵 T-01–T12 = 验收腿本体（四项依赖过关构型 + 跨端防探针 + 哨兵）。

**破坏性变化（升级须知）**：无既有行为变化（纯 additive 新命令族；0.1.154 snapshot 读侧零变）。

## v0.1.162（2026-12-22）

**AC-06 结构化答案通道**（W-P40-1 首卡；工单 v1.0 @0aa748b2 终审双签 + review 审 + 判定单 §8/§9 gate 采认 @e06d31fd + 备案核讫；0.1.162 候→现版）。

- **独立 ask 通道对**（`src/cli/askChannel.ts` 新；`--ask-channel stream-json` 可选 flag，additive）：`ask_user_request` stdout（AskUserQuestion questions 全量结构化在 wire——题目/选项/multiSelect/ask_id）+ `ask_user_response` stdin 答案回路（选项+自由文本合入 updatedInput → 引擎 tool_result）。修复：AskUserQuestion 预览面 generic digest（'other' kind 0.1.155 预览恒不可批）= 问题载荷对 host 不可见且答案无回路的结构性缺口。
- **红线四条**（结构冻结）：答案不写审批 stdin（物理分立）；无默认代选（通道零独立超时——kernel 权威 C1-e 镜像，EOF = ask 失败）；一次性（resolved 集合恒持，迟到答案 fail-closed 丢弃——D8 镜像）；审批通道纪律零触碰（approval_response 闭集 {approved,denied,expired} 逐字守恒，审批面单役直连 stdin 代码零变）。
- **双向分集**：hub 按 type 分派（ask_user_response/approval_response 各归通道）；答案行 allowedKeys 闭集（decision 等审批语义字段 = 额外键 fail-closed）；approval decision 禁走 ask 通道——双向不串测试腿固化。
- **三实勘定谳**：pending ask 刷新恢复 = 重发原 ask（同 ask_id 幂等，一次性约束在答案侧；转录零 pending 态持久化 grep 实锚，跨进程失效显文归宿主）；超时 = ask 失败；多问题原子性 = answers 全覆盖零未知键（部分答案 invalid 禁部分采信）。
- 宿主消费判据随工单 §4（答案脱敏 inherited_from 同族纪律；无契约时只读）。

**破坏性变化（升级须知）**：无既有行为变化（additive optional flag；不传 `--ask-channel` 全形与 0.1.161 逐字同）。

## v0.1.161（2026-12-22）

**trust 残值清扫收紧补发**（W-0138 第二卡 F3 安全修形；0.1.160 建自本修形前故即日补发，0.1.160 双 org deprecate——0.1.154→0.1.155 先例；判定单 §9/§10 @worktree trust-realpath）。

- **F3：revoke 清扫判定收紧**——清扫域「在场且值非 undefined 非 false」（非布尔残值如 `1` 入清扫域）：外部写入面 truthy 残值在 TUI 松散真值消费面 = 信任且 revoke 前修形报成功不清（撤销完整性面）；修形后残值清扫归 false，TUI/CLI 双消费面一致不可信。status 读侧 ===true 零动；grant 侧零动；骑缝⑦幂等判据同步收窄（等价面全恰 false/缺席 → skip）。
- **F1' 显文**：悬空别名复活窗 = 登记接受风险（不可解析记录身份不可知，清扫越界风险 > 窄窗复活；dev+ino 身份钉死独立卡并 F2/F1' 两面，需求出现再启动）。
- 判定单 §10 gate 补采认（独立活体：junk `1` → status fail-closed → revoke 清扫归 false）。

**破坏性变化（升级须知）**：无（0.1.160 canonical 行为零变；仅残值清扫收紧）。

## v0.1.160（2026-12-22）

**trust 键别名混形卫生收口**（W-0138 第二卡；SDD-lite v1.2 @3914971b 快审 + F1 安全修形 + 判定单 §6–§8 gate/审计/平台矩阵全链；0.1.160 候→现版）。

- **engine trust CLI 读侧同键判定 realpath 归一**（`src/kernel/utils/configKeyMatch.ts` 新单源 helper）：精确串匹配优先 → 对称 `realpath(持久化键) === realpath(查询键)` 等价次之 → 多等价命中字典序最小（禁遍历序依赖）；realpath 失败键不参与判定（fail-closed 零新错误值）；查询键不可 realpath → 仅精确匹配可用。status direct / nearestTrustedAncestor / grant-revoke mergeFn 三处共用单源。
- **F1 安全修形（撤销完整性）**：revoke = **等价面全组清扫**（查询键 + 全部 realpath 等价在场记录 → hasTrustDialogAccepted=false，A-T14 延伸不删条目；锁内单原子写；等价面无 granted 幂等 skip 零 revision 空转）；grant = 最小面 canonical 单写（**收权从严、授权从俭**——读对称必须配撤销对称）。修复：别名形既有 granted 记录在 canonical 侧 revoke 后永续存活的撤销完整性破口（安全审查探针实锤）。
- **零迁移零改写**（卫生性键搬迁禁令原义保持；撤销安全清扫不属迁移）；幂等/expected_revision/revision 单调/错误闭集六值/wire 形逐字零变；inherited_from 回显命中记录持久化键原形（精确命中两形恒等）。
- 平台矩阵：Linux symlink 全组 + **macOS 真别名（/tmp↔/private/tmp）四腿实证**（落钉 2 双 cwd grant 单键 + alias cwd 落盘键 = realpath 形实证）；F2 可变 symlink TOCTOU = 接受风险显文（dev+ino 身份钉死独立卡候）。

**破坏性变化（升级须知）**：无既有行为变化（canonical 键环境与 0.1.159 逐字同；新面仅 alias 混形记录的命中与撤销清扫）。

## v0.1.159（2026-12-22）

**会话持久态只读投影**（W-P39-1 G2 最小波；SDD v1.0 @077188de 审计链闭 + W0 三勘察 @c83c91a2；判定单 worktree 判定单 §3 rulings + §7 f4 gate 采认 @a829ea67 + §8 Atlas-reveiw 审计通过 @a3994ad1）。

- **`permissions capabilities --json --version-contract 1 --session-id <uuid>` 新可选参**：会话持久态只读投影——additive `session` 块（v1 六键全兼容，无参调用逐字段零变 P-T04 双承载）：
  - `session.model` = 契约 v1 Resolution 逐字（`{status:'resolved',ref,source}|{status:'unavailable',reasonCode}`；经 resolveModelConfigQuery 同一披露门——门拒 → unavailable/policy_denied ref 不发）；
  - `session.permission_mode` 恒 null（v1 fail-closed：engine 转录零权限模式记录，不猜）；
  - 无 assistant 模型记录（空转录/纯 user）→ model null（同构 fail-closed）。
- **失败枚举闭集**（与 A 卡 §2.4 同文）：invalid_request（uuid 语义违规）| session_not_found（uuid 合法无记录，**跨域并入**——防存在性探针，零 scope_denied）| read_failed（在档但读不可达——stat+open('r') 读可达探针判定，杜绝不可读混映 ok+空投影）；rc0 业务形 / rc2 语法形 / rc1 内部形三形分界。
- **查询只读红线保持**：读路径 = loadSessionFile 纯读（workspace 作用域路径按构造）；P-T07 哨兵（transcript/settings mtime/清单/锁文件 + gateway calls=0）零变实证；威胁模型边界显文（uuid 判别核拒穿越 + 路径恒派生；symlink/hardlink 同用户面在外）。
- 判读序：判定单 > SDD §0 括注（括注 credentialStatus/reasonCode 系审计转写误，双源裁决契约 binding authority；审计链自纠在案）。

**破坏性变化（升级须知）**：无既有行为变化（additive optional 参 + additive 键；TUI/其余命令零触碰）。

## v0.1.158（2026-12-21）

**fork × forced session-id 转录继承解耦**（W-D1-RIDER 快版小波；D1 宿主接收面缺陷的引擎侧配套修形；判定单 user-e2e/reports/r-20261221-d1rider-gate.md §4 合并采认）。

- **fork 分支双形化**（`src/engine/session/restore.ts`）：`--session-id <预派> --resume <父> --fork-session` 组合——预派 id 生效（switchSession + resetSessionFilePointer 配对）+ **父消息链全量继承落新转录**（recordTranscript 首写语义；撞号形 = 部分继承 by UUID dedup）+ contentReplacements 播种落对文件；空父链零写零挂。
- **调用点分义**（`print.ts`）：fork 形 sessionIdOverride = --session-id 预派 id；非 fork 形 = 父 id（resume 语义零变）——修 plan defect（直采 SDD 字面 = fork 写穿父转录）。
- 非 forced-id fork（现役形）逐字保留（FROZEN 防注释在位）；TUI 车道零触碰。
- 用途：AtlasWeb 宿主修形 A（fork 首轮 kernel runTurn 全链）复用面——d1 腿（派生会话审批流）转绿的引擎前提。

**破坏性变化（升级须知）**：无既有行为变化（fork+forced id 为 0.1.157 新现组合无在役消费者；非 fork resume 与非 forced-id fork 零动）。

## v0.1.157（2026-12-21）

**工作区信任管理 + 审批解释契约波**（W-0138 A+B 一版两卡；联合手册 0.1.38 配套；判定单 user-e2e/reports/r-20261220-w0138a-gate.md §8+§10 合并采认；canon 5932/3 fail 恰环境红零交集）。

- **A 卡·`atlascode permissions trust status|grant|revoke --json --version-contract 1`**：工作区信任管理契约 v1——expected_revision 乐观并发（跨进程幂等主担）+ 状态幂等（重复 revoke/grant = result 回放 revision 不变）+ operation_id 审计标签 echo + trustRevision 单键单调计数；六错误枚举（revision_conflict 含 current_revision / workspace_mismatch / config_corrupted / read_failed / storage_error / invalid_request——rc0 业务形、rc2 语法形、rc1 内部形）；写链复用 TUI 同源锁写核（kernel seam 参数化 + 键同源收敛——canonical git root 归并，CLI/Web/TUI 信任同键）；首写 ENOENT-only {} 种子。
- **B 卡·approval_request 增 `reason`（wire v2 加性 optional，旧消费者零破坏）**：四值闭集 ordinary_ask/explicit_ask/safety_check/unknown——修复 R4 定谳缺口（0.1.156 approval_request 零 reason 字段，宿主无从分辨 Bypass 失效 vs 设计拦截）；**approval_denied 事件**（引擎侧硬拒 hard_rule/tool_self 结构化可见性，三值域 policy_denied/safety_check/unknown）；**capabilities `--model` 可选参**（实际模型判定零推理）。硬红线：policy_denied 永不进可批准载荷（分集）。
- W6 残留「trust/config mirror 单源收敛」随 A 卡 W0 销项；literal 回表欠账两笔补齐。

**破坏性变化（升级须知）**：无既有行为变化（新命令族 + wire 加性 optional + 可选参全 additive；TUI 零变对拍）。

## v0.1.156（2026-12-20）

**审批规则与 Auto 修复波**（W-APPROVALRULES-1；PR #47 SDD 采认；判定单 `user-e2e/reports/r-20261220-wapprovalrules1-gate.md`；canon 5876 pass 4 fail 恰基线零新红；gate f4 采认 §八 @2d67e8ae）。

- **`atlascode permissions capabilities --json --version-contract 1`**：headless 权限能力契约——resolvePermissions 单源投影（五拒绝枚举 policy_denied/workspace_untrusted/model_unsupported/classifier_unavailable/scope_denied）、六键投影（capabilities/permission_mode/allowlist/classifier/rules/exclusions）。
- **Auto 模式 fail-closed 修复**：headless `--permission-mode auto` 可识别可执行（parse choices 扩展，SDD §1 预告面）；真实分类器在档（仅 allow 判定过，非 allow 一律走审批拒绝）；分类器不可用/超时 = fail-closed（classifier_unavailable），**禁静默降级**。
- **permission_mode 回执 v1**：work_id/workspace_id 在案；**零工具轮也发**（首次判定即发射，运行中 effective 变更先重发再调工具）；不可用模式副作用前拒绝。
- **Always 规则生命周期（B 部）**：`-p --approval-rules-version 1` rule_offer / decide_and_save / rule_result 三消息 wire 契约；事务存储（原子写 + 代际校验）+ revoke（`not_found` rc0 + error 同形）；管理命令 `atlascode permissions rules` 三枚 D6 退出表（list/add/revoke 七业务码 rc0+error 同形、参数错 rc2 stdout 空、内部错 rc1 stdout 空）。
- **首版排除集**：Bash 前缀/通配、写类工具、未知 MCP 工具不入规则面（fail-closed 走既有审批）。

**破坏性变化（升级须知）**：无既有行为变化（新面均 opt-in / 新命令 additive；Auto 模式为 headless 修复——先前 headless 不识别即报错，现按契约执行且 fail-closed 语义收紧）。

## v0.1.155（2026-12-20）

**审批预览安全加固补全**（W-ATLASWEB036 ③ 收口；gate delta @5d379f7e；安全审查 3 findings 正式重提——0.1.154 发布件遗漏面）。

- **fail-closed 通用门补全**：`approved` × `state≠complete` 一律 deny——闭合 0.1.154 在役面 **Bash/truncated/unavailable + approved 旁路缝**（0.1.154 仅 Edit/Write/other 受旧 kind 门保护；UNSAFE_DISPLAY_RE 单源 + per-tool WebSearch→query 必需投影同批补全）。
- **display-safe 扩集 + 全局清除**（复核 2 findings）：sanitizePurpose 全局逐匹配清除（非仅首个）；拒绝面扩 U+061C/U+2028/2029/U+2060–206F/U+200B–200F 零宽族；订正原 range 误吞 tab（0x09）回归——LF/tab 允许带回归锁腿。
- **0.1.154 勘误**：其 CHANGELOG「state≠complete 不发正文禁批（含伪造 approved）」宣称对本缝不成立——**请消费方升级 0.1.155**；0.1.154 已双 org deprecate。该面为 opt-in（`--approval-preview-version 1`）+ 宿主审批流，暴露条件 = 宿主对 state≠complete 的 Bash 请求发出 approved 决策。

**破坏性变化（升级须知）**：无新面；安全语义收紧——state≠complete 的审批请求无论工具种类一律拒绝批准。



**AtlasWeb 0.1.36 契约波**（W-APPROVALPREVIEW-1 + W-TASKSNAPSHOT-1；SDD v1.0 D4–D9；判定单 `user-e2e/reports/r-20261220-watlasweb036-gate.md`；canon 5784 pass 4 fail 恰基线零新红；冻结落钉 a–j 全就位）。

- **`atlas tasks snapshot --session-id <uuid> --json --schema-version 1`**：会话任务列只读快照（bin 壳早分发，help 面零变化）——私有列归属独立核对（受信会话记录，scope_denied 统一拒绝禁存在性探针）；D6 退出表：业务错误 rc0 + error 五枚举同形（invalid_request/scope_denied/unavailable/inconsistent/too_large）、参数错 rc2 stdout 空、内部错 rc1 stdout 空；投影白名单脱敏（revision = 公开投影无键 SHA-256 恒等 token，仅比较相等性）；上限冻结 1000 条/512B 标签/1MiB 快照；**禁静默回落 Todo**。
- **`-p --task-snapshot-version 1`** opt-in 启用四 Task 工具 + system subtype `task_snapshot` 权威快照（每次提交成功后 + 终局各一次，删末发空表，终局 revision 同也发；查询与事件同一投影器）。
- **`-p --approval-preview-version 1`** opt-in 审批完整预览 wire v2：preview 对象（kind 四类映射、state complete/redacted/truncated/unavailable、operationId 服务侧绑定）；complete 须逐字完整（≤8192 UTF-8 字节、终端控制/方向控制拒）；**state≠complete 不发正文禁批（含伪造 approved）**；v1 Edit/Write 恒非 complete（变更内容无可核验方案禁仅凭路径批写）；purpose ≤256 单行引擎脱敏 + UI 标「模型提供未经验证」；input_digest 仅从安全投影派生；decision 闭集 {approved,denied,expired} 拒未知动词/额外规则字段（D9 Always 另案缝已封）。
- **permission_mode 回执**：首次工具前 system subtype（requested/effective，运行时五值 default/acceptEdits/bypassPermissions/dontAsk/plan）；运行中 effective 变更先重发再调工具；不可用模式副作用前拒绝不静默降级；bypass 仅本轮显式、恢复不继承。
- **提交边界显文**（docs/task-snapshot-writers.md 冻结）：blockTask 分步写中间态容忍（非对称合法形、悬空 inconsistent）+ Hook 回滚窗短命任务记录真实列态；写端事务标记 + 单调代际 = 后续波候选义务。

**破坏性变化（升级须知）**：无既有行为变化（三新面均 opt-in additive；`tasks snapshot` 为新 CLI 命令）。宿主接入须按 D6 退出表先判 error 再消费 tasks；approval 预览仅经 `--approval-preview-version 1` 显式启用，legacy digest 语义不变但不得当完整预览使用。

**AtlasWeb 0.1.36 热修波**（W-TASKLIST-FIX-1 + W-BGTASK-1；SDD v1.0 D1–D3；判定单 `user-e2e/reports/r-20261220-watlasweb036-gate.md`；切点自证 tsc 0 / build 0 / 5749 pass 4 fail 恰基线）。

- **修 `/tasklist` TUI 崩**（0.1.152 实机双平台复现）：共享 `Dialog` 壳把非 string subtitle（FileTaskDialog filterTabs Box）外包 `<Text>` 触发 Box-in-Text 崩——壳侧根修（布局节点移出 Text，纯文本样式逐字保留）；inputGuide 非 string 消费者同险一并消除；isTextSafeNode 递归判定 + 非 string 消费者清单回归。
- **修后台 Bash 作业只 spawn 不可停不可读**（工具描述双承诺落空）：模块级 Map ↔ appState.tasks 双注册表域缝隙根修——运行时任务注册表统一持有本会话 ID/句柄/输出/终态；**注册可见后才返回 ID**（闭合拿 ID 即不可停窗口）；TaskStop/TaskOutput 可达（非阻塞读运行中输出、终态本进程可查）；停止幂等、终态恰一次；登记失败回收已建子进程。
- **安全回收**：headless 正常结束/取消/可捕获异常/终止信号均清理本会话后台作业及派生进程（SIGTERM → 2s 有界等待 → SIGKILL，清理失败可观测）。

**破坏性变化（升级须知）**：① headless 进程退出即清理本会话未结束后台作业（有界等待后强制回收）——**长驻后台作业请勿依赖 headless 进程存活**；② 未结束作业**不跨进程续跑，`--resume` 不复活作业**；③ 后台 Bash 开始发 `task_started`/终态系统事件（既有事件种、新增触发域）——**strict consumer 须容忍新触发域**。

**Provider 设置与显式连接测试波**（W-PROVIDERSETTINGS-1；契约 PR #44 @00bda71a + SDD v1.1 五裁决 D1–D5；工单 v1.1 @c6d4a69a 审计先行闭；判定单 `user-e2e/reports/r-20261218-providersettings1-gate.md`；canon 基线 5738/6 → 终账 5735/4，负控 0 新红且净修复 0.1.151 潜伏红 ×2 + tsc ×2；安全三轮 16 findings 12 修 4 认受）。

- **`atlas models settings-read`**：只读返回可编辑用户声明（providers/roles/revision），hasKey 布尔投影、不安全 baseUrl（userinfo/query/fragment）返回 null、仅生效引用受限双 null、不可无损表达 exit 1 禁伪造空表；零网络零扩展零 hooks。
- **`atlas models settings-update`**：严格白名单 patch，跨进程写事务（proper-lockfile 同规范路径锁 + 锁内绕缓存重读 + revision 恒时比较 conflict 零写 + 独占 0600/fsync/原子 rename 替换 + 最小补丁保未知属性与元数据）；D1 换址（含同源换路径）必须显式 replace 重供密钥否则 denied；D2 有损清空 denied（实算复验含池首回退）；D3 整表替换拒悬空，禁删 Provider；D4/决策表：拒绝只打锁结构不打用受限，使用面由双 null + 推理门承担；engine/TUI 双写入入口统一收口同锁。
- **`atlas models settings-test`**：显式测试唯一出站路径——仅保存目标一次固定 ping 非流式传输，前置拒绝零请求，10s 总时限零重试，redirect:'error' 禁跟随（含同源 3xx），64KiB 响应上限，D5 八态归类，禁回显上游正文/头/凭据/prompt，不写设置。
- **密钥管道**：三命令共用 fd 3 恰 32 字节 + EOF 宿主私钥（mcp 面板形复用 + 独立用途前缀域分离）；缺钥/协议不符 exit 1 stdout 恒空；密钥不进 argv/日志/env/子进程。
- **0.1.151 潜伏缺陷修复**：`mcpInventory` 条目缺 `workspace` 字段（0.1.151 带 tsc 2 红 + 2 运行时红；revision 的 workspace 维度失效、P05 跨 cwd 重放腿语义弱化——跨进程 revision 恒等不受累）。**建议 AtlasWeb 宿主消费 0.1.152**。

**破坏性变化（升级须知）**：① 设置文件写入面全面收敛为跨进程锁 + 原子替换事务——**旧版常驻 TUI/向导不具备该保证，升级后须重启旧会话**，陈旧整表写将被检测拒绝或提示刷新；② 三新命令为 AtlasWeb 宿主协议 v1（fd 3 密钥管道依赖），独立/人工直接调用缺管道密钥 exit 1（stdout 恒空，设计内 fail-closed）；③ 旧版 CLI（<0.1.152）不支持三命令，宿主须禁用设置功能，**禁降级为宿主直写**（`docs/2026-12-18-provider-settings-migration.md`）。



**AtlasWeb MCP 面板 CLI 面**（W-MCPPANEL-1；契约 PR #43 @26b20538；工单 v1.2 @5d2cf551；判定单 `user-e2e/reports/r-20261218-wmcppanel1-gate.md`；canon 基线 6476/6 → 终账 6562/6，delta +86 恰新测试件，负控对拍 0 新红）。

- **`atlas mcp inventory --json --schema-version 1`**：有效 MCP 声明只读清单（settings + cwd/.mcp.json，project 同名覆盖 user）——不连接、不 spawn、不枚活工具、不写配置；行白名单恰 6 字段（id/name/scope/transport/revision/enabled），禁输出命令/URL/headers/env/凭据。
- **`atlas mcp probe --server-id <id> --revision <rev> --json --schema-version 1`**：单服务器显式探活（AtlasWeb 面板逐台确认后调用）——快照一次解析（最终命令/参数/cwd/env/远程地址/请求头/认证输入冻结），策略检查 + revision 比对 + 连接共同消费同一快照；status 六值 connected/failed/timeout/auth_required/stale/denied，四前置拒绝零进程零连接，denied 优先 stale；严格工具列举（分页/循环游标检测/严格数组校验），stdio 子进程 stdio 三专用流 + 显式 cwd + 幂等回收；远程 Streamable HTTP + 传统 SSE 手研隔离适配器（拒绝跨源重定向/凭据不转发）。
- **密钥管线**：revision = 带密钥 HMAC 摘要；密钥经专用管道（fd 3）由 AtlasWeb 宿主提供、两次调用只读复用、用后擦除；独立 CLI 缺钥/协议不符 exit 1 stdout 恒空；密钥不进命令参数/日志/响应/MCP 子进程环境。
- **接入形**：bin 壳早分发（models resolve 同形缝位），headless-only 注册——help 面零变化、TUI 零变、`mcp list/get` 语义零变、wire 枚举封闭。

**破坏性变化（升级须知）**：无既有行为变化（新命令 additive）。但两条新命令**依赖 AtlasWeb 宿主密钥管道**：独立/人工直接调用将因缺专用管道密钥以 exit 1 退出（stdout 恒空）——这是设计内 fail-closed，非故障；面板场景由 AtlasWeb 0.1.34+ 宿主发起。



**headless 白名单一致性波**（W-ALLOWLIST-1；工单 v1.2 @1d971166；判定单 `user-e2e/reports/r-20261217-wallowlist1-gate.md`；canon 基线 6454/6 → 终账 6470/6，delta 恰新单测件）。

- **执行侧 availableModels 策略门**（查询/执行共享判定单源 `modelPolicyGate.ts`；启动快照——`--settings`/flag 合并后、首次模型解析前一次冻结）：headless 生效主选（显式 provider ref / 角色别名池头含 env 臂 / 默认角色池头含 env 臂）被拒 = 首次推理前任务级终态，`result.errors` 恰单元素 `["policy_denied"]` + 非零退出（rc 1），零推理请求。
- **候选跳过语义**：请求内角色池与回合级 `--fallback-models` 的被拒候选跳过（推进游标防重复重试、零请求、不标 fallback used）；混合失败归因保留真实故障类（策略跳过不写成任务主因）。策略门独立于权限模式（bypass 两写法同判）。
- **辅助推理通道同门**（provider 实例门）：compact/reactiveCompact/WebFetch 处理/goal 评估器/子代理/swarm inProcessRunner 六通道经 provider 单例统一过门（args 门优先 + 实例门兜底；TUI 进程恒不挂载 = 零行为变更）。
- **TUI 全链零变**（裁决 4）；未配置 availableModels = 执行侧零门（0.1.149 行为逐字）。

**破坏性变化（升级须知）**：已配置 `availableModels` 白名单的用户，headless 使用名单外模型的行为收紧——首选被拒直接失败（即使角色池中还有允许项也不偷换）；备用候选被拒减少可用重试；空表 `[]` 阻断全部 headless 推理。迁移：以 `atlas models resolve` 验证实际生效的默认/环境覆盖/角色池/备用引用后改选允许项；确需放行由配置管理者按权限调整，不自动扩表。详见 `docs/model-config-schema-v1.md` 边界 2。

## v0.1.149（2026-12-17）

**0.1.148 重发布修复**（f4 实物核 P0 定谳：0.1.148 发布件为陈旧 dist——cherry-pick 后 master checkout 未重跑 build，`npm pack` 打包落码前 dist；判定单十二腿实跑形在发布件上全部不成立，dist 零本波字面）。

- **修复**：master 重新 `bun run build` → 新增**发布件直验腿**（段 L 门禁固化：dist 特征字面 spot-check + `models resolve` 实跑 rc=0 + `--version` 对拍 + `models --help` 子命令节显文）→ pack → 双 org publish → round-trip + 发布件直验全复验。round-trip 恒等 ≠ 内容含落码（本轮教训：恒等只证 registry = 本地 pack 自洽）。
- **0.1.148 处置**：不 unpublish（禁追溯纪律）；双 org 同步 deprecate（「dist missing W-MODELCFG-1 implementation, use 0.1.149」）；SRI `docs/sri/v0.1.148.md` 勘误警示节；判定单 §6 勘误入档。
- 内容面与 0.1.148 版本说明一致（W-MODELCFG-1 AtlasWeb 生效模型配置契约 v1，见下节）。

## v0.1.148（2026-12-17）

**AtlasWeb 生效模型配置契约 v1 实施波**（W-MODELCFG-1；工单 v1.2 @2ac53715；契约快照 `docs/contracts/atlasweb-model-config-contract-v1-snapshot.md`；判定单 `user-e2e/reports/r-20261217-wmodelcfg1-gate.md`，canon 6454/6 + f4 三边缘问全采认）。

- **`atlas models resolve --json --schema-version 1 [--ref]`**（只读查询）：stdout 恰一 JSON（effectiveDefault/choices/requested）+ exit 0/1/2 三分；binMain 早拦截零 bootstrap（先于 getCoreDependencies——不发起推理/不探针凭据/不跑 hooks）；parse.ts/main.tsx 双注册。
- **查询核心**（modelprovider 域内）：枚举冻结表（Source 六值/ReasonCode 五值/CredentialStatus 四值/fallback 三值，新值 = 新协商版本）；user/policy/environment/source 归属；availableModels 披露门（policy_denied）；credentialStatus 最小形（unverified/missing，零网络探针）；脱敏白名单（单测全形锁）。
- **执行元数据 opt-in**：`--model-metadata-version 1`（仅 stream-json；版本≠1 或缺组合 = 启动期 exit 2）→ terminal result additive `modelMetadata`（三 result 站点含失败路径；observedRefs = assistant .model 池 canonical 映射；fallback = 主 loop fallback store 三态）。
- **文档面**：`docs/model-config-schema-v1.md`（公开 schema 登记面：冻结表 + 运行时可达性决策表 + 边界显文）+ README 使用节。

## v0.1.147（2026-12-16）

**文档校验修形波**（W-DOC-1；工单 `docs/2026-12-15-wdoc1-0147-ticket.md` v1.2 @67ff04e7；用户 2026-12-15 亲裁三层）。

- **help 面 src 改形**：TUI 侧 `-p` / `--chrome` / `--no-chrome` 文案 Claude→AtlasCode 对齐 cli 公共域（双 parser 漂移销）。
- **`atlas setup-token` 死面裁除**（用户亲裁）：TUI 注册块 + handler + bin 壳前向清单项摘除——裁后 fail-closed（接缝 exit 1，零 handler/零 OAuth 流/零 LLM 调用/零 TUI 启动）；ConsoleOAuthFlow 本体保留（Onboarding/login 活消费者）。
- **文档面**：CHANGELOG 回填 0.1.132–0.1.146（15 版）；README/AGENT 鉴权节按两源链实况改写（全局 `OPENAI_*` 标注 `--bare` 专用，幽灵 `OPENAI_BASE_URL` 先经链句删）；README 补斜杠命令表（程序化提取对拍差集 0）+ Docker 自容器化要点 + settings 字段索引句。

## v0.1.146（2026-12-07）

**`-p × approval-channel` 调度竞态根修**（0.1.145 E1② racy false-fire 热修；gate GATE-PASS `user-e2e/reports/r-20261207-0146-gate.md`：canon 权威形 6428/0 + f4 counter 五腿 GO；生产 lane GATE-PASS 同日）。

- 根因：`-p` string prompt × `--approval-channel` 形下结构化输入空数组，drainPump 时空完结被宿主亡守卫误读 → 每回合 502 误 abort（AW host spawn 形全灭）。
- 修形：`consumesRealStdin` mode 旗（string→false / AsyncIterable→true）合取泵守卫条件，结构性消除竞态；EPIPE 支零触。
- repro rig 落树（`repro-orphan/`：基点/对照 detached 仪器 + 孤儿自清，独立可执行）+ 判别单测三腿。

## v0.1.145（2026-12-07）

**孤儿引擎死 socket 100% 自旋 + 宿主亡不退根修**（缺陷波 E1+E2；缺陷工单 `docs/2026-12-06-orphan-engine-spin-defect.md`；gate GATE-PASS 双 counter）。

- E1① crashBackstop 防自旋：stdio 守卫防未武装 boot 崩 → crash handler 自旋打满 CPU。
- E1②③ print.ts 宿主亡快速退：headless 车道宿主进程亡（stdin EOF / stdout EPIPE）即有界退出，不再悬挂守孤儿引擎。
- E2 孤儿引擎死 socket 自旋修形同落（webui 引擎域）。

## v0.1.144（2026-12-06）

**`/webui` 命令落 CLI**（W-WEB-1 AC-T1；gate 豁免 docs 面 + 判定单 `user-e2e/reports/r-20261206-wwb1-webui-t1.md`）。

- 新增 `atlas /webui` 交互命令：Web GUI 会话入口（浏览器打开本会话）。
- webui 域入 CLI bundle（webui.ts + index.ts + commands.ts，cli.js +17,020 B 预期形）。
- 发布冲突终态裁定落档：授权/机制两层并存先例（判定单 §6）。

## v0.1.143（2026-12-04）

**审批待决窗 unref 空窗热修**（#13 静默 stdin 剖面；hotfix 单提交）。

- 根因：approval-channel 待决期 stdin unref 空窗 → 结构化审批决策行静默丢失，headless 挂起。
- 门控单点修形（`fix(cli)`）+ 泵仿真判别腿 + face① 腿 + wissc 格 4 回归锚。

## v0.1.142（2026-12-03）

**#294 flaky 硬化族扫波**（tests-only，制品零变更——cli.js/tgz 双面恒等锚）。

- 3 flaky 测试隔离缺陷硬化补钉（共享状态/时序面）。
- 零产品 src 触及：判别 = 载体三值恒等。

## v0.1.141（2026-12-03）

**carrier thinking 块投影缝位**（W-USE-3，Atlasweb-F4 工单；TDD RED 先行）。

- carrier 投影 thinking 块缝位修复（web-session 车道 thinking 内容投影缺失面）。
- pre-0150 批量发布授权带内首版（0.1.150 起恢复亲署）。

## v0.1.140（2026-11-30）

**headless result 消息 vs SDK 权威 schema 对齐**（W-PRT-1 四格；0.1.140 单版载体亲署在案）。

- result 域形状四格修复：headless `-p` result 消息字段与 SDK 权威 schema 逐项对齐。
- 判别 14 件 + 回归 11 件 + RED 四腿（@0.1.139 制品）+ 负对照双腿。

## v0.1.139（2026-11-30）

**MCP transport 子进程句柄挂起根修**（W-MCP-1 三格；gate GATE-PASS + f4 全量核验）。

- 格 1 headless 出口 teardown + failsafe timer（settle-then-clearTimeout）。
- 格 2 pendingChildren 旁账补漏；格 3 TUI gracefulShutdown 接入。
- RED exit=124 复刻（@0.1.138 制品）→ GREEN 五腿。

## v0.1.138（2026-11-30）

**P0 崩面根修**（W-CRASH-1；≥0.1.126 达 REPL 渲染的 boot 必崩面根除）。

- 根因：`src/tui/factory.ts` 卸两 kernel 槽二次注入 set 调用 + 四失引用 imports——set-once 守卫 armed 后首建二次 claim 硬错。
- 修形：卸槽调用摘除 + 失引用清理；R1 崩复刻三版同形 + R2 空 HOME 负对照。

## v0.1.137（2026-11-30）

**bootstrapState stub 契约家族**（W-STUB-1 七格；判别单测 22 件 RED→GREEN）。

- ⑨ 双 fd getter / ⑬ getInlinePlugins / ⑭ 滚动排空+最后请求计数 / ⑯ counter 三枚 / ⑫ NPM_DEPRECATION_MESSAGE 模板化 / 格 7 普查勘正三枚。

## v0.1.136（2026-11-30）

**issue 四格修复**（W-ISS-C C2；RED/GREEN 全闭环）。

- #13 stdin EOF 停流；#14 `--fork-session` 三触面；#15 `--agents` fail-loud；#16 MCP spawn stderr 显形。

## v0.1.135（2026-11-30）

**模型引用面三格**（W-ISS-C C1）。

- #8① `--model` fail-fast 别名合法集（非法别名启动即报，不再静默落空池）。
- #8②/#12 `defaultRole` 缺省角色设置；#11 404 定向提示（端点错配给方向）。

## v0.1.134（2026-11-30）

**updater/权限/制品面三件**（W-ISS-B）。

- #7 updater 单源化 + 缓存回写；#9 permission_denials 记录面；#17 CHANGELOG 入制品（package.json `files`）。

## v0.1.133（2026-11-29）

**交互入口收缝**（W-ISS-A，issue #10）。

- bin 壳 word-leading 前向清单（agents/doctor/auth/plugin(s)/install/setup-token 七词）→ TUI commander 原生消费，交互子命令不再落 parse.ts 接缝 exit 1 死胡同。

## v0.1.132（2026-11-29）

**carrier json 路径再生核**（W-FC-4；发布工具链面，零产品行为变更）。

- prepack 接线 carrier 再生 emitter：npm pack 前再生 carrier json，销「dist 陈旧 carrier 进包」面；此后常态化。

## v0.1.131（2026-11-28）

**W-FC-1 cursorLedger 行为修**（挂账池 ④⑤；工单 `docs/2026-11-28-wfc1-ledger-evict-ticket.md` @c8d4b156 双门齐——判词侧审视 PASS §8 @c8a42b59 + 审计点核 PASS；gate GATE-PASS `user-e2e/reports/r-20261128-wfc1-gate.md`；落码 a4552457）。

- **修形 1（issue 前置拒绝）**：`CursorLedger.issue()` 入口（`evictForInsert` 之前）单 payload 超账本字节上界 → 显性 throw `WebSessionError('resourceLimit')`（禁静默 overshoot——旧码淘尽仍插入，entries 清空 + total > cap 违约态）；follow.ts issueBaseline/emitReplacement 两调用点窄形 catch（`instanceof ∧ code==='resourceLimit'` → resourceLimit 终态，他类 rethrow 防吞真缺陷）。拒绝零副作用（entries/payloadBytes 未触、pinned victim 零误淘、回调零误触发）。
- **修形 2（onActiveEvict 接线）**：readonlyRuntime 持 token→sink 注册表（分发后即删一次性消费）传 ledger 第 4 参——类注释契约「pinned 并回调 onActiveEvict（显式 resetRequired，禁静默失效）」兑现；follow 侧 issue 后注册 + setTerminal 兜底注销；sink queue-only resetRequired（reason `active cursor evicted (ledger pressure)`，generation 携被淘 binding 值），禁同步 re-baseline（issue 栈内重入递归险），恢复走既有 unknown→issueBaseline 链。死 sink 面零（全 worker 终止路径汇 setTerminal unpin all）。
- 判别单测重写：T1 零副作用 throw-before-evict 锁 + ==max 边界 + T2 守恒不变量属性化 + T3 回调三断言 + 三参缺省臂对照（取代 0.1.130 §8-1 挂账旧 characterization——stale-face 销）。
- 红线：零新 wire 形（kind/code/export 零新增，e2e 机判双树恒等）；容量/LRU 淘序/verify 三因/limits 默认值零变更；client（AtlasWeb web-code）零触碰。
- 载体 Δ 账预估：runtimeSha256 / executionSha256 变（cursorLedger/follow/readonlyRuntime 三文件入 web-session-runtime 域 + 0.1.130 execution 126-module 超集教训）；**cli.js 预计恒等（0.1.129 起三连，web-session-runtime 域不入 cli bundle）**——L2 实况对账。exports 面零新增 subpath。



**follow baseline 投影限根修**（#277 格 1 前件；呈批书 `docs/2026-11-27-follow-baseline-rootfix-lockface-brief.md` @92bc4445 双门齐 + gate PASS `user-e2e/reports/r-20261127-gate-0130.md` + 落码 8d32182a）。

- **候选 A 三件同落**（min 门语义锁定，缺一复现同缺陷）：A1 `DEFAULT_MAX_FOLLOW_PROJECTION_BYTES = 16 MiB` 新增（hard 复用 `HARD_MAX_PROJECTION_BYTES`，零新增 hard 上限；fork 接线 readonlyRuntime follow limits 构造点，`DEFAULT_MAX_PROJECTION_BYTES` 本体未动——replay 全量面 4 MiB 帽不变，T6 双向锁判别件在格）；A2 `DEFAULT_MAX_PENDING_BYTES` 8→16 MiB（hard 32 不动）；A3 `DEFAULT_LEDGER_PAYLOAD_BYTES` 16→32 MiB（hard 64 不动）。
- 效果：长会话（投影序列化 > 旧 4 MiB 单事件有效帽）follow 面不再 `resourceLimit` 终流；超 16 MiB hard 界仍诚实 resourceLimit（零隐式截断语义不变）。显式配置优先序：host 显式 `maxProjectionBytes` 两面同用，缺省 follow 16 / replay 4 分面解析。
- 判别单测 1–6 + §2-7 常量关系断言 + §2-8 A3 observable 专判（TDD 旧码 RED 7 红先证，gate 复现）；零 wire 契约变化、follow.ts 零触。
- 载体 Δ 账预估：runtimeSha256 变（limits 常量 + readonlyRuntime 接线入 runtime bundle）；executionSha256 / cli.js 预计恒等（web limits 域不入两 bundle）——L2 实况对账。exports 面零新增 subpath。

## v0.1.129（2026-11-27）

**headless -p 审批通道 + kernel 审批事件七字段**（审批接线切片·形 A；呈批书 `docs/2026-11-27-0129-approval-wiring-lockface-brief.md` @b5d8cde8 + f4 批复 PASS @af5684e9 + C1-g 补注册 @adb4b497 + 判词侧复证 @d9748886）。

- **C1 `--approval-channel=stream-json`**（opt-in，缺席零行为变更）：headless `-p` 下 ask 类工具审批经结构化通道——stdout `approval_request` 事件（`approval_id`/`tool_name`/`input_digest`/`session_id`，digest 白名单 file_path/command/description/url/pattern 截 200 字符）+ stdin `approval_response` 决策行（approved/denied/expired）；pending-gated stdin 消费，malformed/未知 approval_id warn 继续等待；EOF fail-closed deny；超时唯一权威 = kernel 300s。启动期 fail-closed（C1-g）：限定 `--output-format=stream-json` 且与 `--input-format=stream-json` 互斥。
- **C2 kernel 审批事件扩形**（加性）：`approval.requested` 载荷 `{approvalId}` 扩七字段全形（toolName/actionDigest/workspaceId/turnId/approvalId/requestedAt/sourceLane='execution-upstream'）——事件字段非正文/令牌/待批内容；`requestApproval` 参数 optional，既有零参调用点零破坏。
- 载体 Δ 账预估：三值全变（cli.js：parse/print 增补；executionSha256：kernel deps 扩形；runtimeSha256：kernel 载荷扩面——§5 预注册，L2 实况对账）。exports 面零新增 subpath。

## v0.1.128（2026-11-26）

**web-session-runtime replay 内容分页公开接口**（F6-PAGE S1；工单 `docs/2026-11-25-f6-page-ticket.md`，段 L 呈批书 @f44749d1 + f4 批复 §L @6a0407c9；S1 合并采记 §J @477709a1；三环采认-复核-复判 @570f7491）。

- wire 契约**加性**扩面：`replaySession` 可选 `pageSize`（host 预验 `/^\d{1,9}$/` fail-closed，畸形 → 400 invalidRequest 零 runtime 触达）+ `pageToken`（opaque 原样透传）；响应加性 `hasMore` / `nextPageToken`。**键在场语义**：无分页参 = request 零分页键，旧客户端逐字节零行为变更。
- 装窗读路径：>帽转录 replay 分页读取零全量驻留；装载期 relink/snip 变换分页路径与全量路径同体复用，A2 拼接恒等（含 compact/snip 会话）；审计必改①修形——replay skeleton 保留 `subtype` + `snipMetadata` 两字段（compact/snip 剪枝变换修复）。
- 错误映射五态：invalidRequest→400 / cursorExpired→400（body.error.code 区分）/ resourceLimit→429 / scopeDenied→403 / notFound→404。
- 附带：pack d.ts symbol-face test 读 runtimeEntry.d.ts（entry split 后续，test-only 随车）。
- 载体：runtimeSha256 变（replayScan 新模块入包 + wire 加性）；executionSha256 预计恒等（§3 预注册，L2 实况对账）。

## v0.1.127（2026-11-21）

**执行出口 kernel 硬化 + B1 注入形组合根**（B1 前置件 + 安全硬化波；段 L 呈批书 @5deca899 + f4 批复 @3de8103c；gate r-20261121-gate-0127 GATE-PASS；0.1.127 为 B1 upstream 前置载体——已发布 0.1.126 execution bundle 无 createExecutionComposition，发布时序事实非缺陷，f4 定谳无需回补）。

- `createExecutionComposition` 注入形组合根入 execution subpath（形 2，f4 附条件采认）：零参默认行为零变更（CLI 车道占位 fail-closed + ambient actorId）；host 侧 upstream 注入 `runTurn` 真体 + `actorId` 真源。**发布时序缺口防线**：pack 面 `createExecutionComposition` 判别腿在格（gate artifact 级闭环）。
- 安全硬化四件（推送安全审查闭环）：decide 全三元组绑定校验（跨 workspace/session 拒且零副作用）；流键 NUL fail-closed（跨流碰撞面）；终态/中止后迟到 delta 零发射；单 delta 块 ≤ 256KiB kernel 入口执法（越界拒发 + turn failed，禁静默截断，f4 归属裁定 @2f8a716）。
- 附带修：`turnStates` 审计读门 running 段同步缺写（F4 边界腿暴露）。
- 载体：runtimeSha256 恒等（7e7e6f38 连续第三版）；executionSha256 变（组合根 + 硬化入包）；cli.js 零触碰。

## v0.1.126（2026-11-21）

**B0 执行出口地基**（执行出口实施波；呈批书 @196ee806 + f4 批复六条件 @a62925c0 + S4 修正锚 f4 裁定改形 @c810994f；gate r-20261121-gate-execout GATE-PASS 终态）。

- 新增 `@atlasharness/atlascode/web-session-runtime/execution` subpath：`createExecutionOutlet` 懒触达执行出口（构造零副作用）+ `webExecutionV0` 协议（六命令 codec / 幂等键 / 终态恰一个 / 审批证据服务端产）。pack 产物自包含（zod 内联零 npm runtime dependencies）。
- kernel 执行域状态机：§3 幂等账本 / §4 状态机 / §5 审批 / §8 上限（队列 16/300s/2MiB/10 000/并发 1）/ `replaySince` 三态恢复重放（baseline 空语义 / delta 恰一次 / expired）。
- S1 set-once 注入守卫（armed 三槽恰一次 + reset 缝硬错）+ 双车道组合根恰一次装配（headless compose.ts / TUI factory.ts）。
- **默认 fail-closed off**：`ATLAS_WEB_EXECUTION_ENABLED=1` 显式 opt-in；off 下六命令任一 = `capabilityDisabled` 拒且内核零痕迹。`runTurn` 真体未接线（显式抛错，绝不静默假执行）。
- 载体元数据：`dist/atlasweb-carrier.json`（product/version/runtimeSha256/executionSha256），prepublishOnly 链第 5 步产出。

## v0.1.125（2026-11-20）

**web-session-runtime list 面 title/messageCount 提取（G-D 载体根修）**（W-UI-V 视觉闭环波用户裁定「载体根修 0.1.125」派生；实机 AtlasWeb 侧栏 49 行全 "(untitled)" 定谳——`toSummary` 硬编码 `title:null`/`messageCount:null`，list 面零提取）。

- 修复：`listSessions` 每会话有界头读（新 `readTranscriptHead` 安全读链，64KiB 窗）提取侧栏标题——优先序 custom-title → summary → 首条 user 消息（空白折叠 + 120 码点截断省略号；custom/summary 钳 512 契约界）；`messageCount` 文件全读尽时 user+assistant 精确计数、超界诚实 null。
- 安全面：头读复用同一 openValidated 链（containment/symlink 拒/ino 复核）；单会话提取失败降级该行 null，不毒化整列；`SessionStoreAdapter.readTranscriptHead` 为可选缝（第三方 adapter 缺省 → title null 诚实降级）。
- 判别格：tests/func/web-session-list-title.test.ts 六格（优先序/兜底/截断/空态/超界/坏行容错），修前 RED 5 fail 自证。

## v0.1.124（2026-11-18）

**theme 灰阶 WCAG 对比度硬化**（外部巡检 PR #5 交付；用户 as-is merge 9130ed03 + Main master fixup 09796e1c/eb02baad，C 形第二例）。波报告 docs/2026-11-18-0124-theme-grayscale-wave-report.md；gate r-20261118-gate-0124 GATE-PASS（改判形，§4 改判记录在案）。

- 修复（macOS 低对比度可读性）：truecolor 四主题灰阶 token 提到 WCAG 线——dark inactive 153→170（9.0:1 黑底）/ dark subtle 80→120（4.7:1）/ light inactive 102→80（8.1:1 白底）/ light subtle 175→110（5.1:1）/ light promptBorder 153→130（3.8:1 非文本线）；dark promptBorder 136 不动（5.9:1）；ansi 16 色道豁免零触碰。
- 护栏：新增 theme-grayscale-contrast.test.ts（WCAG sRGB 实算：正文 ≥4.5:1 AA / 边框 ≥3:1 / 三层不塌）+ wave0186 dim 渲染锚 153→170 同步；修前值 RED 2 fail 自证。
- 锚：cli.js 实测锚重注册（预注册「Δ=0」前提勘误——本波含 theme.ts 产品码面；SRI 记实测 4f75289b…，web 双出口恒等维持）。

## v0.1.123（2026-11-17）

**modelRoles 池臂 normalizeRef 根修**（issue #3-1；代码修形由 Atlas-reveiw PR #4 交付，用户 as-is merge aa572f2b + Main master fixup 572562d7）。波报告 docs/2026-11-17-0123-model-role-pool-wave-report.md；gate r-20261117-gate-0123 GATE-PASS。

- 修复：角色池（`modelRoles.<role>.models`）内裸 model id 命中 `providers` 表时自动归一为 `provider/id` 全 ref 形——0.1.70 H-2 归一守卫此前只覆盖 sessionModel/env/fallbackModel 三臂，池臂透传导致解析失败（unknown_reference）。未知裸 id 仍原样透传、失败语义不变。
- 行为变化（预期钉）：池内裸 id 与 `--fallback-model` 同名场景，refs 由 3 条缩为 2 条（归一后去重命中）。
- 文档：README 示例池改全 ref 形 ×3；settings/network-config/cli-reference 三处 #3-1 注记改形（归一已落 + 未命中仍失败防误读）。
- 工具链：CI bun pin 1.4.4（并入件 1f4ea599）；dist 锚随 bun 1.4.4 工具链预期变更（SRI 记实测新锚）。

## v0.1.122（2026-11-17）

**docs-only 版本**（零产品码；gate 豁免 = 格 1 零 src/tests/构建链实证，f4 抽核格 1-5 全 PASS @eb892576）。波报告 docs/2026-11-17-0122-docs-normalization-wave-report.md。

- docs 归一化：reference 12 件活码复核刷新（勘误 11 处）；新增 slash-commands.md（61 名全清单）与 settings.md（全字段 + configDir 链）；ide-integration.md 重写；hooks.md 事件面 31 事件全列。
- issue #3 三注记并入（裸 id 不归一 / baseURL /v1 / settings 先经链）。
- B 面：命名归一 2 改名、状态头注 122 件、过期归档 21 件（INDEX 路由表）、release-governance 四纪律落档、B5 漂移清单（机械修 4 + 登记裁定 2）。

## v0.1.121（2026-11-16）

**S0-R5 follow 恢复协议两缺口**（登记档 @2ef06607 消费侧 e2e P1 实测 +
工单 §3/呈批书 @6e772c02 + f4 §13 批复 @84c21b34 + §14 段 I 采认
@24e8f6c0；GATE-PASS r-20261116-gate-s0r5 格 1-4 全绿）。波报告
docs/2026-11-16-0121-s0-r5-wave-report.md。

- **② 重采样兜底**：同 inode size>offset rewrite（truncate/compact 族
  反向）不再漏过单向守卫直落 corruptData 硬终流——unparseable complete
  record 触发单次身份重采样（≤maxTranscriptBytes，禁循环）→ 3-way 分
  类：prefix 异 → resetRequired+新 baseline / 全量可解析且 prefix 同
  （瞬态撕裂/半行竞态）→ 静默自愈零终态 / 仍 unparseable → corruptData
  真损坏（终态收窄至此）；ingestLines 两段式禁半批污染；重采样撞
  maxTranscriptBytes → resourceLimit（禁冒名）。
- **③ resumeCursor 续接**：CursorBinding 加性 `{v:1, byteOffset, ino}`
  （opaque token 内部版本化）；`followSession` 扩 `resumeCursor` 透传；
  verify ok → parse [0,byteOffset) 重建投影态**不发 baseline 事件**
  （零重放，断连窗 append 从文件本身恢复全达）；verify 三因
  （unknown/expired/mismatch）统一 → resetRequired 显式分态（分因
  message 可辨，禁静默 fresh）；resume 起点过 ② 同一判定面。
- engine/session 零触碰（fd 链锁面保持）；cli.js 锚 Δ=0（web 域
  tree-shake 出 CLI 图，e2e 实测强于预注册保守面）；web-session-runtime
  pack 85,213B（+7,182B 本波实量）。

## v0.1.120（2026-11-16）

**headless result usage 聚合 + USD 计费面首建**（工单
docs/2026-11-16-headless-usage-result-ticket.md §7 + 呈批书 L6-L8，f4 §10
@7ecf0fa4 批复；GATE-PASS r-20261116-gate-0120 格 1-4 全绿 @3aa9c839；f4 §8
采认 @9e684110 判读披露 1-7 全采认）。波报告
docs/2026-11-16-0120-usage-result-wave-report.md。

- **件 1 headless result usage 纯聚合**：`-p` 结果事件加性 `usage` 四
  token 字段（input/output/cache_read/cache_creation，snake_case），
  usage 恒在（零 usage 消息 = 全 0，非缺席）；单一 helper
  `aggregateResultUsage`（常路径 buildResultMessage + deferred 挂起站点
  同形装配，禁三处各算）；error_during_execution 站点双缺席（执行失败
  无消耗 = 无事件）。
- **件 2 total_cost_usd USD 计费面首建**：新顶层 `src/cost` 单文件域
  （内置静态双价表随版本发 + settings `cost.pricingOverrides` override
  通道）；模型归一复用 K1-B① `stripProviderPrefix` 单源；unknown 模型
  字段缺席禁伪造 0（fail-closed）、显式 0 = 合法 0、半字段 override
  缺席不回落内置表；cache token 零计入（两价表低估面注记，schema 预留
  扩展位）。
- 零 engine 触碰（聚合全在 print 域内）；TUI/print 文本零变化（wire
  加性 diff）。

## v0.1.119（2026-11-16）

**S0-R4 searchSessions 出口扩形 + F1/F2 loader defense-in-depth 合并单波**
（工单 docs/2026-11-16-s0-r4-searchsessions-ticket.md @f0c4d19a + lock-face
呈批书 @f16b838d + f4 §10 统一批复 @7ecf0fa4 L1-L8 全批；GATE-PASS 判定单
r-20261116-gate-s0r4 格 1-6 + 消费三腿 + canon 独占全绿 @944fc3e5；f4 §11
采认 @97f52c6f 判读披露 1-7 全采认）。波报告
docs/2026-11-16-s0-r4-wave-report.md（§3 判读披露 9 项）。

- **A searchSessions（readonlyRuntime 第四面）**：会话集与 listSessions
  同源（mtime desc）→ per-session statTranscript ino 采样（F1 锚）→
  `loadTranscriptFull({maxBytes, expectIno})` → terminal leaf 有效会话投影链
  （死分支不搜索防虚影）→ `renderableSearchText` 码点折叠匹配；取消语义 A
  三级检查点零 partial；分页 = opaque offset cursor 会话边界粒度；双界
  maxScanSessions × maxParseRecords 单源 limits.ts；snippet ≤512 code points
  （Array.from 保 surrogate 完整）。
- **F1 授权锚定（CWE-367 纵深）**：load.ts 授权支 O_NOFOLLOW（Windows
  平台注记）+ opts 加性 `expectIno`，错配复用 `TranscriptChangedDuringReadError`
  （零新错误类型）；锚 = 调用方既有采样，零新 TOCTOU 点。
- **F2 有界分配（CWE-400 纵深）**：授权支 `fd.readFile()` → 位置化分块读
  （目标长 fst.size 恒定快照，块长 `TRANSCRIPT_READ_CHUNK_SIZE` 单源
  export，累计分配 = fst.size ≤ maxBytes；读不满 → 同定型错）。
- 默认臂逐字节恒等（分账 A，TUI 车道零触碰）。
- 公开类型面 +2（SearchSessionsRequest/Result）；web-session-runtime
  78,031B（0.1.118 69,863B，search 域真体随形 A 载体入闭包）、
  web-contract 7,975B 七版恒等、cli.js 18,215,220B。

## v0.1.118（2026-11-16）

**S0-R3 engine 载体安全硬化波**（工单
docs/2026-11-16-s0-r3-security-hardening-ticket.md §6-§10：Atlas-reveiw
审计闭环 @b00b7cf9 + f4 预裁 §7 @dd246098 + fd 收形定形 §8 @740cf406 +
复核采认 §9 + 勘误 §10 @62f69948；GATE-PASS 判定单
r-20261116-gate-s0r3 七格全绿 @720e2b95）。落码归 Atlasweb-F4 直接
PR #1（用户裁定变更；head 720e2b95 fast-forward 合入 master）。

- **环式 metadata DoS 修（HIGH）**：`applySnipRemovals` `resolve()`
  visited Set + 环判 gap 返 null（有界拒形——段 0 侦查定谳全域唯一无界
  环走，恶意 snipMetadata 互引 crafted 文件 90s 挂死 → 8ms 有界拒绝；
  正常链零触碰）。
- **TOCTOU/CWE-367 fd 链（HIGH）**：opts 在场支单 fd 四点读链
  （fd.stat → scanner 加性 fd 参 → metadata 流 autoClose:false →
  fd.readFile）+ 读毕 ino/size 复核（`TranscriptChangedDuringReadError`，
  零半旧半新交付）；零 opts 默认臂 stat+readFile 路径形逐字节恒等含
  失败模式（分账 A：TUI 107-151MB 合法负载零回归）。
- **预解析资源界（MEDIUM）**：加性 `maxBytes` opts（undefined=不设界），
  fstat 后检查点在 scanner 分叉前；超界 `TranscriptTooLargeError`
  （message 安全化零盘路径）；web 映射 replay→`resourceLimit` /
  follow baseline→`resourceLimit`（界值单源 `web/limits.ts`）。
- §7-3 双采样守卫叠加保留（fd 链函数内四点 + 交接窗互补纵深）；
  `.json` fallback 支登记不动；格 1 有界拒形冻结（§9-7），
  corruptData 非上游格面。

## v0.1.117（2026-11-16）

**S0-R2 受支持 engine 载体出口波**（工单
docs/2026-11-15-s0-r2-engine-carrier-ticket.md §6-3/§7 + 呈批书
docs/2026-11-15-s0-r2-lockface-brief.md @25cb7454，f4 批复工单 §7
@351c74c4 + §8 @8ef0d74e 采认 + §9 @dfda805c 注 A 勘误采认；GATE-PASS
判定单 r-20261116-gate-s0r2 七格全绿）。落码 ca761a91（19 文件
+552/−123）。

- **形 A 同出口扩具名导出**：`./web-session-runtime` 新增
  `createDefaultReadonlySessionRuntime(options)` +
  `AtlasWebSessionRuntimeOptions`（旧名 `createAtlasWebSessionRuntime`
  零调用点直接改名）；engine 真体随 bundle（entry 可达公开类型面
  code-form 口径，禁现面零内部型）；`options.engine` 注入缝保留。
- **修形四件**：paths.ts VERSION 惰性化；env.ts 顶层进程面首调捕获
  （语义披露在案；resetSessionEnv 同步清捕获态）；session 消息去重缓存
  整迁 `sessionMessagesCache`（载体图结构性缺席 = 格 5 双实例构造保证）；
  runtimeDefault 窄化只读子门面 `src/engine/session/readonly` + 闭内
  shared barrel 值导入直连（feature/bun:bundle 出图）。
- **格 6 锚披露首例**（补充钉①「修形入 CLI 图 → 锚变更」预注册纪律）：
  cli.js 18,211,980B → 18,212,217B（Δ+237B，sha256 `8abf44dd…355855c`）。
- pack 判据重形（R-3）：engine/session 只读闭包允许 + 禁面零现
  （tui/private-ui/ui-private/engine 非 session 子域/process.on/env 写/
  globalThis）；d.ts rewrite 支持 index barrel + tsconfig 补 bun 类型
  （build 链配套，零 src 行为变化）。

## v0.1.115（2026-11-15）

**S0-U 上游交付波**（工单 docs/2026-11-15-atlasweb-s0-upstream-delivery-ticket.md
+ 呈批书 docs/2026-11-15-s0-ur-lockface-brief.md，f4 批复 @f1f1099d +
§5.6/§5.7/§5.8 采认链；GATE-PASS 判定单 r-20261115-gate-s0ur）。0.1.114
跳号（预留给排队件 F，未发布）。

- **S0-P prep**（fdb4e569）：web session 上游交付面 prep（隔离反例先行
  判别格基线）。
- **U-1**（0293cb06）：`loadTranscriptFull` 复用形——engine session loader
  加 `precompactSkip: 'force-full'` 修形点（呈批书 §7.3 钉死：readonly
  投影车道全量读取，precompact 跳过语义显式化）。
- **U-2**（cee4f477）：`./web-contract` 库出口首车——browser ESM 单文件
  闭包 bundle（zod external）+ emitDeclarationOnly d.ts + package.json
  exports 条件序（types→import→default）+ `build:web-contract` +
  prepublishOnly 接链；判别格 `tests/func/web-contract-pack.test.ts`
  5 件（零 Node 内建 import / d.ts 单文件自足闭包 / Node≥20 真实 ESM
  消费 / exports 条件序钉死 / CLI bin 不变）。

## v0.1.116（2026-11-15）

**S0-R 窄只读 session runtime 波**（工单 §4.2-4.5 + 呈批书 §7.3-7.5，
f4 §5.7 钉死形 + §5.8 @fb35cac2 全采认 + 腿 6 修形 §5.9 @544caa07 +
§5.10 @ca88dba7 采认；同上 GATE-PASS）。

- **R-1**（251d08c2）：`createReadonlySessionRuntime` factory 生命周期面
  （start/close/epoch/不可重启 + listSessions adapter 注入缝，实例状态
  全自持零全局槽）+ R-2（c03f8b60）：replaySession/followSession 增量链
  （follow 订阅机 + limits 全表 17 项 bounded 解析 + 订阅槽/并发读计数
  + cursor ledger；终态优先序高优先覆写）。
- **R-3**（4427df15 + 33989459）：**engine 解耦**（projection 零
  'src/engine' 导入——`ProjectionSourceMessage` 结构面 + engine 注入缝
  必填 options + `runtimeDefault.ts` cast 焊接不进 pack 图；contract
  类型闭包经相对路径 shim）+ **f4 §5.7 终态对钉死**（closed 恒唯一
  terminal kind：error→error+closed 成对送达、终态后零数据事件）+
  **安全审查三 findings 处置**（HIGH TOCTOU 前后双采样三元组守卫 /
  MEDIUM maxProjectionBytes 交付界零半投影 / HIGH follow 生命周期竞态
  releaseOnce 移 run() finally）+ `./web-session-runtime` 库出口
  （node ESM bundle + d.ts contract 相对闭包 + exports 条件序）+
  fs/pack 判别格 10 件。
- **随车修形**（gate/安全审查双触发，TDD RED→GREEN）：follow worker
  逃逸 rejection catch-all 翻译终态对（f82c3967，安全审查 HIGH）；
  R 出口 d.ts 相对 specifier post-emit 扩展名重写（22949a84，gate 腿 6
  ——node16/nodenext 严格 ESM 消费 TS2834，fail-closed+幂等重写步 +
  node16 消费编译 smoke 判据）。
- **loader 级 bounded parser 本波不加严**（f4 §5.8 裁定：两防线=
  transcript 尺寸门 + 投影交付界采认充分；残余面登记 G2 格 D/E 观测项）。

## v0.1.113（2026-11-15）

**W-AB4b 帧提交节律门控**（lock-face 呈批 docs/2026-11-14-wab4b-lockface-brief.md
+ f4 批复 2026-11-14 @7d9cbea3 + GATE-PASS 判定单 r-20261115-gate-113 六面 GREEN）。

- **面 1 · 形 I 窄（帧 committed 分列 + 空帧 park restore 门控）**：
  `FrameEvent` 加性 `committed: boolean`（preamble 构造层后 optimized 非空
  为 true；空帧 false——0-patch 空帧 26-47% 的提交指标污染构造性归零）；
  空帧判据单源 `emptyStream = optimized.length === 0`；parked restore 分支
  elision（restore push + displayCursor 置 null 一并缓行到下一内容帧，防
  「displayCursor 谎报物理位置 → 下帧 preamble 错位起算」）；writeDiffToTerminal
  本体零触碰、调用无条件。gate：真变更零误杀（committed=false ⇔ bytes=0
  结构性）、FrameEvent 兼容（既有字段零变，双通道消费面零触）。
- **面 2 · 动画时钟降频 N=100ms**（用户 UX 裁定）：SpinnerAnimationRow
  useAnimationFrame 50→100（15.6→10fps），committed 帧直减；thinking
  shimmer 共享源同降频；数据即提交维持 16ms leading-edge 零新机制；
  范围外消费者（光标闪烁/语音/动词轮等）零触碰。gate：动画腿 gapMed
  106-113ms 节律生效；格 2 committed 同列 0.49×（≤cc 1.5× 判据）。
- **随车**：S0-U-1 web session contract v0 单源（`src/kernel/protocol/
  webSessionV0.ts`，纯加性零既有文件 diff，0.1.115 候首切片，呈批书
  docs/2026-11-15-s0-ur-lockface-brief.md §7.2 f4 批复 @f1f1099d）。
- **四件套**：tsc 0 / eslint 0 / build ok / canon 5962/0/485
  （W-AB4b Δ=+12 切片恰合 + S0-U-1 Δ=+13+1）；gate 采集 dist
  BYTE-IDENTICAL 18,211,564B。

## v0.1.112（2026-11-15）

**W-RC1 输出 token 计数链根修**（lock-face 批复 @eee0f324 + GATE-RED 修形
呈批/批复 @f61963c9 + 复gate GATE-PASS 判定单 r-20261115-gate-112 §6）。

- **engine 权威链（形 α）**：`queryAgentLoop` 入口单源聚合
  `turnOutputTokens`（嵌套 `message.usage` 为主、顶层 fallback），逐轮
  加性字段随 `round_end` 事件发射；重置点 = query 入口单源——「压缩续命
  不重置」f4 终裁获 e2e tap 活链正证兑现（主查询 4 次 pre-turn 压缩 cum
  38→166→218→261 零重置）。
- **转写主车道 opt-in 守卫（GATE-RED 修形项 A）**：`queryEngineLoopStream`
  加性可选 `transcribeTurnTokens`（缺省 false = fail-closed），全仓唯一
  置真点 = REPL 主链——compact 摘要 fork / 后台任务 / hook 车道缺省不
  转写，摘要计数器不再覆写用户可见输出 token 累计（GATE-RED 双面根因 =
  fork 与主查询交叉写同一 bootstrapState 单例，tap 三重证据链定谳；
  RED-1「续命重置」整条撤销）。headless 转写 = 日后 lane 级 opt-in
  独立 lock-face（登记池，禁默开）。
- **面 A 换源**：spinner 两锚（↓N 注记 / leaderTokenCount）值源从
  Σtext_chars/4 换 engine usage 终值链（欠计 50–80× 消失）；stalled
  检测保留 chars 源（双源分离）；teammate 合计分账零触碰。面 B 预算档
  维持 off（消费点行为零变，点亮需独立 lock-face）。
- **四件套**：tsc 0 / eslint 0 / build ok / canon 5937/0/483。
  复gate：g3f 压缩腿三判据 GREEN（摘要转写 SKIPPED fail-closed ×4 /
  主查询 opt-in 累计跨压缩零重置 / loop 定界清晰）+ g1f 回归腿 GREEN。

## v0.1.110（2026-11-14）

**W-AB4 渲染增量化首车：env 门控渲染仪表化**（工单
`docs/2026-11-14-p0-wave-01110-wab4-render-incremental-ticket.md`；
零行为波——UX-4 重绘 6.5× 根因定谳采证面，f4 lock-face 批复
@273cf8ed + GATE-PASS（e2e 定谳报告 §1 判据格）+ 采认 @a2728d6f 双在案）。

- **仪表化首车**：`ATLAS_RENDER_INSTRUMENTATION_LOG` env 门控（值 = JSONL
  落盘路径）帧级单点采样——`src/tui/ink/renderInstrumentation.ts` 新建
  （模块顶层一次性 env 读，关闭支零分配零 IO；FrameEvent 发射点旁采样 +
  unmount seq:-1 终帧；ATLAS_FRAME_TIMING_LOG bench 通道独立不混采）。
- **diffRegion 单源提取**：`screen.ts` diffEach 内联 region 块逐字提取为
  导出函数——仪表化 dmg 指标与实际 diff 扫描面结构性零漂移（批复注记 1）。
- **六指标 schema**：{seq, tMs, frameMs/diffMs/writeMs/commitMs, patches,
  bytes(仅 stdout 载荷，同语料相对比较面), dmg{x,y,w,h,area,full},
  prevScreenH/screenH/viewportH, staticRowsTouched, fullReset}。
- **定谳（e2e 17 腿采集 11,660 帧，贡献度分解复合形）**：② 重渲染节律
  未按变更门控 = 帧数主因（0-patch 空帧 26–47%，帧间隔恒 63–64ms
  ≈15.6fps）；① damage 单矩形过宽 = 扫描 CPU 非写入放大（bytes 中位
  18B）；③ 静态区重入 = 非独立缺陷源；④ diff 旁路 = 0.2% 可忽略。
  二期抓手 = 变更门控（0.1.113 候 W-AB4b）。
- **零行为实证**：canon 5923 pass / 0 fail / 481 files（Δ = +10 测
  +2 文件恰合）；产品零默认写（env unset = 关闭支零 IO 判别直证）。

## v0.1.109（2026-11-14）

**W-AB3 件 B：headless Edit 权限面修形**（工单
`docs/2026-11-14-p0-wave-01109-wab3-edit-permission-ticket.md`；bug 修波——
P0 用户主诉 root-cause 定谳 + gate 全格 PASS 在案）。

- **根因（候选②定谳）**：headless lane `makeCtx()` 窄视图缺 `readFileState`
  槽（makeCtx 家族第五例，0.1.93 RED-F 同族）→ engine 四文件工具
  （Read/Edit/Write/NotebookEdit）可选链静默降级——Read `?.set` no-op 落键
  蒸发 + Edit/Write 恒「未读」支（errorCode 6 死循环，T01 wire 直证：
  Edit 拒→Read→Edit 再拒死环）。TUI 车道不受影响（REPL useRef 自持）。
- **修形**：headless lane 装配补槽——`src/cli/headlessFileStateCache.ts`
  cli 域 bounded duck cache（Map 插入序 LRU 上限 100，TUI FileStateCache
  同参先例）+ `SdkToolUseContext` 扩可选 `readFileState` 成员 + `print.ts`
  run 级单实例注入（makeCtx 工厂两调用点共享）。门体/mode 语义零触碰；
  f4 §8 批复 @8ab690ca + §8b 改形批复 @feced92a（cli→tui 依赖被
  boundaries 拦截 DEP-3 → 消费 engine ReadFileState duck 契约）。
- **波及面（TUI 已有行为 headless 对齐）**：Read dedup 激活（二次同 range
  未变 → file_unchanged；killswitch `ATLAS_DISABLE_READ_DEDUP` 保底）+
  Write 既有文件 stale 门复活 + NotebookEdit 同族。
- **判别测试**：unit 组合根注入格 5 腿 + func 真盘链修格 6 腿；e2e gate
  格 1-6 + dedup 负腿全 GREEN（恢复链 wire 直证：Edit 拒 6 恰 1 → Read →
  Edit 成，零绕行；TUI 双腿零回归）。

## v0.1.106（2026-11-13）

**S3b 内核态分层续波**（工单 `docs/2026-11-13-p0-wave-01106-s3b-ticket.md`；架构波，
行为零改动——gate-106 七格全格采认在案）。

- **切片 1 kernel/state 端口缝**：`KernelBootstrapStatePort` + `KernelBootstrapNoopSeam`
  两接口落 `src/kernel/state/`（ports + injection 缺省 no-op + fail-fast）；两组合根
  （tui/factory TUI 车道 + atlascode/compose headless 车道）经 `bootstrapStatePort.ts`
  适配器注入；probe 车道以缺省 NoopSeam 运行。
- **切片 2 出口首车 59 文件 tui→kernel**（f4 终定锚 = 种子 23 + 随迁 36，含
  detectRepository scanner v6 动态 import 盲区补洞）：src 内 673 文件 1358 specifier
  机械重写；4 条 type 边提取 `kernel/types/`（fileHistoryTypes /
  toolResultStorageTypes / configScope / messageQueueTypes 整迁），源侧 re-export
  兜底；3 缝消费者（log / slowOperations / gitFilesystem）bootstrapState 直调切
  `getKernelBootstrapNoopSeam()`（接口签名按消费点原形保真，行为零改动）。
- **首车守卫** `tests/unit/s3b-first-car-guard.test.ts` 格 3 五断言（59 恰合 / 提取
  单元在场 / 逃逸格 / 缝消费者对表 / 源侧 re-export）；s3a 归位快照随波更新；
  literal-inventory 四键重锚。
- 对外行为不变：canon 5902 pass / 0 fail / 477 文件与 0.1.105 恒合（Δ = +13 测
  +2 文件恰 = 本波新格族）；TUI/CLI 用户面零差。

## v0.1.105（2026-11-13）

**重落波**（工单 `docs/2026-11-13-p0-wave-01105-reland-ticket.md`；机械重落 =
revert-of-revert 封存件原形复活，零新设计）。

- **重落 0.1.104 所撤回之主题分层检测 / per-tool timeoutMs**（原 0.1.102
  切片 1 + 封存切片 2；与 0.1.104 条目所载两实机 P0 事故无因果——两事故均属
  切片 3 与 2-A 域，故单独复活，watchdog（2-B）/ crash-recovery / 切片 3
  维持撤回不重落）。代码为 `git revert` 原形逐字节复活（含判据测试 22 测），
  Atlas-reveiw 审计零触碰实证在案。
- **`FEATURE_AUTO_THEME` 重新缺省开**（与 0.1.104「回落关」对称）：主题分层
  检测复活后该 feature flag 恢复缺省开；`FEATURE_AUTO_THEME=false` kill-switch
  仍有效。
- **per-tool timeoutMs**：Tool 契约新增 `timeoutMs` 字段（wrapper 层契约，
  **不入 LLM schema**、wire 零差），权限门后 arm、到期经既有 abort 通道中止。
  首批声明：WebFetch 90s / WebSearch 30s（首批清单冻结不扩）；无声明工具
  行为不变（无超时）。
- 0.1.104 所撤回其余面（watchdog / crash-recovery / defer 挂起提示 / inline
  视口钉底 / `ATLAS_LOOP_WATCHDOG_MS` 失效声明）维持不变。

## v0.1.104（2026-11-13）

**机械 revert 波**（工单 `docs/2026-11-13-p0-wave-01104-revert-ticket.md`；用户实机 P0
裁定：0.1.102 三需求版本整体废掉，回退 0.1.101 版本行为）。十 commit 新→旧逆序
revert（0.1.102 P0 三切片 21199f14/b77c9657/c87b8621/5eebb92f/b8a3c850 +
修形三连 9e293efe/be84fb10/9f88c44b + 0.1.104 在途 0373349c/da318752）。

- **撤回原因（用户实机 P0）**：① inline 车道「N 条已入滚动区」= 内容真不可见，
  与「内容必须可查看」根本冲突；② 「本轮执行出错：crash-recovery」异常停止。
- **0.1.104 行为 = 0.1.101 + S3a 结构**：三切片功能面（主题分层检测 /
  watchdog / crash-recovery / defer 挂起提示 / inline 视口压缩钉底）全部
  撤卸；S3a kernel 归位搬移保留。
- **`ATLAS_LOOP_WATCHDOG_MS` 已失效**：本版起该 env 无操作，可从环境移除
  （曾设 `=0` 者无影响）。
- **`FEATURE_AUTO_THEME` 回落关**：主题分层检测撤回后该 feature flag 恢复
  缺省关。
- 0.1.102 / 0.1.103 已 npm deprecate 指向本版（0.1.103 为纯搬移版，一并
  收敛到 0.1.104 安装面）；0.1.101 不标。

## v0.1.103（2026-11-13）

S3a 归位波（工单 `docs/2026-11-12-p0-wave-s3a-relocation-ticket.md`；f4 §10 六项终裁
+ lock-face §12 终态备案采认；纯搬移波，行为零改动定性）。

- **kernel 新顶层域**：tui/utils 非 UI 基建 121 文件一次搬 `src/kernel/`
  （shell/{bash,powershell,provider} 合并 + agenthooks/permissions/settings/
  telemetry/nativeInstaller/git/model + A∪B 随迁按顶层段镜像）——bun bundle
  单文件闭包无外部消费方，全仓 specifier 直改零 re-export。
- **级联退出 12 文件**（终态移动集 133→121，f4 终裁 6 三分法 fixpoint）：
  scanner src/ 别名支缺 .js→.ts 后缀解析盲点自曝修正后，slowOperations
  级联闭包 + hookEvents/constants/validation/settingsCache 按 ①/③ 留壳
  tui 原位；修正版闭包爆炸 979/161k 按终裁 2 降级不采纳。
- **② type 重定位 3 簇**：CommandSpec 族→kernel/shell/bash/types.ts、
  ReleaseChannel→kernel/nativeInstaller/releaseChannel.ts、
  shellRuleMatching PermissionUpdate 边重定向。
- **判据格五格落格** `tests/unit/s3a-kernel-relocation-criteria.test.ts`
  （解析落点式逃逸格 0 逃逸 + 归位快照禁双本 + inventory 零漂移）+
  eslint kernel 域 boundaries 登记 + literal-inventory 6 键重锚。
- gate：r-20261113-gate-103 GATE-PASS + f4 §12 采认双在案。

## v0.1.102（2026-11-13）

P0 三切片插入波（工单 `docs/2026-11-12-p0-wave-01102-user-triple-ticket.md` §7 f4 批复
@75170cde；三用户 P0：macOS 主题对比度 / 主循环错误长久停止无自恢复 / 输入框不钉底）。

- **主题检测缺省开启**（切片 1）：OS 外观第四源（macOS `defaults read` / Windows
  注册表 / Linux 桌面设置）+ OSC 失败兜底，`AUTO_THEME` ON_BY_DEFAULT——macOS
  浅色终端灰字不可见修复本意（未设置用户行为变化 = 修复本意，f4 §6.2 批）。
- **主循环自恢复**（切片 2）：A 崩溃升格聚合窗恰一次错误行 + 强制复位可重入
  （2-A）；回合内 watchdog 120s 无事件自恢复 abort，四豁免（轮间 idle /
  permission·defer 等待 / 在途计活 / backoff 计活）防误杀（2-B）；defer 挂起
  常驻提示行「等待权限裁定，Esc 中止」（2-C）。
- **inline 视口压缩钉底**（切片 3）：非全屏模式输入框恒在视口内——UUID 锚单源
  动态 cap（computeSliceStart 零改复用）+ 流式块 24 行帽 + 小终端退化规则
  （<5 完全退化 / <20 保底集）+「N 条已入滚动区」提示行；全屏支零行为变更。

## v0.1.101

补丁版：0.1.100 发布品缺陷定谳重切（f4 工单 §11 @d7efd33d / §12 @97803c70 /
§13 @80757d22；gate-100 GATE-PASS `user-e2e/reports/r-20261112-gate-100.md`
+ f4 采认双在案——release-governance.md 硬门条款首用生效）。

### 缺陷定谳与处置

- 0.1.100 发布品构建自 pre-`85834af0` 树（release 先于 f4 §9 硬条件②
  修形落地），缺 legacy inbox **读入即升格回写**终形（裸数组文件停留
  legacy 形不收敛信封）。已 `npm deprecate` 标注；tag v0.1.100 保留。
- 本版 = master tip 产品码纯 bump（相对 0.1.100 gate 判据面零代码差，
  cli.js 与 gate-100 build 银行 18,197,218B / `a49023cc…` 字节级对照为
  纯 bump 实证面）。
- 流程教训（release-governance.md 附则 @5e88b471）：gate 本体 = e2e
  gate（四件套仅为实施侧自证）；build 于最终产品码提交后紧贴 publish
  前执行，SRI 留档记录 build tree commit。

## v0.1.100

W-D-B-1 持久化面波（工单 `docs/2026-11-12-01100-wdb1-lockface-main.md`
段 D lock-face 批复 @bbe99518；切片 S1–S5 落码 + 段 G gate 四件套全绿）。

### team 文件面单源（S1）

- `src/shared/teamFileSchema.ts`：team config.json 落盘 schema/原子写/
  锁原语单源（engine 与 tui 车道双收敛，禁第三副本）。

### durable 持久化门（S2+S3）

- settings.json 新键 `teams.persistence`（`'memory'` 缺省 | `'durable'`）：
  OFF 缺省全路径零写盘 standing 不变（Form A 判据格 1 = wave0193 B1 沿用）。
- `relinkTeamFromDurable`：lead 重启后从 durable 文件重建 teamContext
  （roster 全量回填 + 成员半挂接 `halfAttached: true` 标记 + leadInstanceId
  二次验证 `instanceMismatch` 判别面，fail-visible 可判读 note）。
- tmp 孤儿清扫 `sweepTmpOrphans`（写中崩溃残留 `.tmp-*` fail-visible 清扫）。

### inbox 信封单源 + 硬化（S4）

- `src/shared/teamInboxSchema.ts`：inbox 文件信封 `{ schemaVersion, messages }`
  单源（engine `messaging/mailbox.ts` 与 tui `utils/teammateMailbox.ts`
  tmux 车道双收敛）。读面兼容 pre-envelope 裸数组（显式 legacy 识别，
  升级不 brick）；异 schemaVersion / 非法记录 fail-visible 拒读禁半解析。
- **满载拒收**：inbox 200 条上界，写入面拒收 fail-visible（禁静默丢最旧），
  SendMessageTool 呈 `success:false` + warning。
- **ack 持久化**：mark-read 全走 tmp+rename 原子写（写中 kill 不撕 ack 态）。
- **来源白名单**（七条(d)）：协议消息 `source` 字段（'lead' | 'teammate'）
  方向性校验——shutdown 指令只认 lead 来源、汇报形只认 teammate 来源，
  伪造来源在 4 个消费点（waitForTeammates / inProcessRunner /
  useInboxPoller）前置拒收。
- 判据格族 `tests/unit/wdb1-01100-persistence-criteria.test.ts`
  （16 测试：门回落链 / durable 往返 / 半挂接 / 信封演进 / 原子写 /
  双车道同源 / 满载+ack）。
- gate 红三格修形：inbox `timestamp` 容忍缺省（`default('')`）——写面存在
  不携带 timestamp 的调用形，必填判 = legacy in-flight 记录整体拒读 brick。

## v0.1.99

S1a 步 2 维度激活波（工单 `docs/2026-11-12-p0-wave-0199-s1a-step2-ticket.md`；
row F 双出口批复 @f4 §8 b8a55c40，§9 附带发现裁处 @86ea0d12）。

### configDir 双出口（row F 批复形）

- **`src/shared/configDir.ts`**：`getConfigDirName()` = **homedir 锚**
  （用户配置目录，四层全序 ATLAS_CONFIG_DIR > ATLAS_CONFIG_DIR_NAME >
  product.configDirName > `.atlas`）；新增 **`getConfigDirNameForProject()`**
  = **项目根锚/名字标签**（repo 内 `.atlas` 点目录、managed 子路径、tmp
  名标签、权限 pattern 串，剥 L1 三层）。恒等判据：ATLAS_CONFIG_DIR 未设
  时两出口同值（现网行为字节级不变）。
- 32 文件消费点按锚定分型切换（KEEP 12 文件 homedir/XDG 锚不动；SWITCH
  31 文件切 ForProject；全量清册
  `docs/2026-11-12-0199-configdir-anchor-enumeration.md`）。定因：L1 全路径
  对项目点目录 = 维度错配（`join(repoRoot, 全路径)` 绝对段重置 → 项目点
  目录漂移，canon 19 fail 单根因实证修复）。
- 接口不动点：`SandboxDependencies.getConfigDirName()` 方法名不变（签名面
  冻结），两个 provider 注入值切 ForProject。

### de-Anthropic 字符串误伤复原（f4 §9 附带发现）

- 3 真伤：installer 原生安装符号链接路径 `~/.local/bin/atlas`（此前已坏）、
  Doctor.tsx 项目 agents 目录字面量 join → ForProject 真函数调用、
  doctorDiagnostic 探测路径；同族注释 4 文件机械复原。
- 判别格 2 支（`tests/unit/0199-deant-artifact-restore.test.ts`）：全树粘连
  token 零残留 + Doctor.tsx ForProject 真函数调用。

### 判别格（条件③，4→6 格）

`tests/unit/s1a-step2-configdir-dims.test.ts` 六格：①默认恒等 ②product 直判
③四层序双出口各验 ④office 探针隔离 ⑤ForProject L1 剥离 ⑥两出口同值恒等。
gate-099 v2 PASS（canon 5846/0；前滚 t103 14 腿全绿）。

## v0.1.98

S1a 硬化波（工单 `docs/2026-11-12-p0-wave-0198-s1a-ticket.md`；lock-face
八点全批 @e3f1b047）。架构债硬化性质——多数为移位/注入化，atlascode 产品
行为**字节级零变更**（ProductDefinition 两维度缺省 undefined = 全量恒等；
configDir 缺省恒 `.atlas`）。

### ProductDefinition 接口（lock-face ①④ 批复形）

- **`src/shared/ProductDefinition.ts`**：per-product 运行时差异唯一接口面
  （`{ id, toolSubset?, configDirName? }`）。解析一次性（ACTIVE_PRODUCT 模块级
  冻结引用，消费方读引用不重解析）。不参数化清单 5 项冻结锚入头注
  （wire beta 头 / coordinator MONITOR_TOOL / FEATURE_* 行为门 / 项目级
  `.atlas/skills` 约定 / prompt 文案字面——改动 = row F 回 f4）。
- **toolRegistry 装配层过滤支**：`productToolSubset` 过滤静态装配段
  （Agent/base/ascend）；mcpTools 动态面不参 subset（defer/ToolSearch 消费
  registry 产物，subset 外不可见）。loopDeps 一次性注入。
- **焊点①**：`REPOSITORY_SLUG` 自 REPOSITORY_URL 单源派生（owner/repo），
  coordinatorMode 提示词示例串字面消（模板插值）。

### configDir 步 1 单源化（lock-face ⑤ 批复形，行为中性）

- `tui/utils/configDir` 删本地 `getConfigDirName` 副本改 re-export
  `shared/configDir`（双副本同形归一，8+ import 文件零 diff 消费）。
- `cli/debugSink` / `atlascode/sandboxDeps` 两个 `.atlas` 字面活构造点归一
  （缺省恒 `.atlas`；`ATLAS_CONFIG_DIR_NAME` 显式覆盖自此同路）。步 2
  （configDirName 维度激活）= 0.1.99 独立波。

### 字面清单制 + headless boundaries（fail-visible 守）

- `docs/literal-inventory.json`：六类字面（repoSlug/repoUrl/brandName/
  configDir/envPrefix/packageName）结构化落盘 +
  `tests/unit/literal-inventory.test.ts` 非注释行执行（白名单 fail-visible，
  新漂移须回工单改表）。
- `tests/unit/headless-boundaries.test.ts`：cli/engine/shared 零 tui import
  守（零物理搬移声明固化，防「归位」名下偷运）。

### 判别格

`tests/unit/s1a-product-definition.test.ts` 10 格（ProductDefinition 缺省/
解析一次性格 + toolSubset 过滤四格 + configDir 单源四格），RED→GREEN 双验。
canon 5838 pass（基线 5817 + 新增 21 对账吻合）；gate-098 standing 前滚
14 腿 RC=0×14。

## v0.1.97

CI 告警清零插入波（工单 `docs/2026-11-11-p0-wave-0197-ci-alerts-ticket.md`
@d60fd3a2；§6 row F 双腿形修订 @3eeca71a/911fa880；§7 段 V 首绿采认 +
挂起令 @5a959f34）。**零产品代码**——全波仅 `.github/workflows/` 两文件。

### CI 修形（ci.yml）

- **Test 步 `FORCE_COLOR: "3"`**：对齐 canon 口径——CI 顶层无 FORCE_COLOR
  时 colorize-d4 等 SGR 在场断言测试族假 skip/假绿（FC=0 本地裸跑假绿同族坑）。
- **新增 Install ripgrep 步（双腿形）**：apt 腿（3 重试 ×30s）→
  gh-release-static fallback 腿（ripgrep 14.1.1 musl tarball，URL + sha256
  双 pin `4cf9f2741e6c…` + `sha256sum -c` 校验；ripgrep release 无官方
  checksum，自算钉死）。两腿均 `rg-leg:` echo 实际采用腿（row F 腿可见性
  条件）。首绿 run 43045532927 实证：apt 镜像 DNS 持续故障（3 重试仍挂）→
  fallback 腿接管真跑，sandbox 纵切 ④ ripgrep 真查询 12.82ms PASS 非 skip。
- **判据显式核**：D4×3 SGR 在场断言 PASS 非 skip；sandbox ①-④ 全 PASS。

### 发布通道修形（publish.yml）

- **node 20 → 24**：node 20 载 npm 10，不支持 OIDC trusted publishing
  （须 npm ≥11.5.1）→ publish 步 ENEEDAUTH 每推 tag 必红（v0.1.96 触发实据）。
  node 24 内载 npm 11；build 步 bun 独立零影响。
- **发布主通道定谳（lock-face）**：OIDC workflow = 主通道（provenance
  attestation）；本地 publish 仅在 workflow run 终态失败后启动（串行
  fallback，禁并发）；幂等守 + concurrency group 既有面不变。
- **tag 触发挂起（§7 f4 拦截面裁定）**：trusted publisher 未配置期间推
  tag = OIDC 确定性红 run，与清零目标自破 → 本版发布走**本地通道**（串行
  fallback「等 workflow 终态」步跳过）；tag 触发经 `gh workflow disable`
  挂起（可逆）。**恢复条件 = npm 侧 trusted publisher 配置确认**（repo
  admin 操作面，provider=GitHub Actions，repo=vincentlau2046/AtlasCode，
  workflow=publish.yml）→ `gh workflow enable` + 主通道首用（下版起）。

## v0.1.96

A1 requestShutdown 插入波：**成员自发退出请求全链**（lock-face
`docs/2026-11-11-a1-requestshutdown-lockface.md` + 工单
`docs/2026-11-11-p0-wave-a1-requestshutdown-ticket.md`；gate
r-20261111-gate-096e 六轮 gate 首次全绿 @6f482551）。

### 行为新增（成员退出请求协议第 4 臂）

- **RequestShutdown 工具**（组合根装配 35 件）：成员 `shutdown_request`
  → lead inbox；防环有界（deny 锁存跨轮，plain 输入解锁；在途唯一性
  fail-visible）；身份以 envelope `m.from` 为准（防伪造 pending）。
- **SendMessage 第 4 臂 `shutdown_request_denied`**：lead 拒绝回执；
  approve/deny handler 走 `isLeadDualSource` 双源 lead 门（§11 修形，
  headless lane appState.teamContext 缺 leadAgentId 不再恒拦）。
- **WaitForTeammates 扩格 `pending_requests`**：lead inbox 过滤 unread
  成员请求（不 mark read——裁定权留 lead，处置动作推进 read 态）。
- **§14 face 3 修形**：pending 扫描 team 源改双源 resolver
  `resolveOutgoingTeamName`（三源链 ∪ TeamCreate 组态 store，共享位
  `teamRouting.ts`）——headless lead lane 三源全空旧码静默落
  `teams/default/` 假目录 → 发现路径死面销项（gate-096d e2e 直证）。
- **runner poll 感知 denied**：成员锁存解锁接线；idle/wake 全链。

### 判别格

a1 contract 24 test（20→24，§13/§14 face 3 双源格 4 件 RED→GREEN
实证）；engine-tool-registry ⑳ 计数守 34→35；canon 5817/0（5813+4）。

## v0.1.95

W-D-C 收尾波：**swarm 装配单源化收尾**。工单
`docs/2026-11-11-p0-wave-wdc-ticket.md`；gate
r-20261111-gate-095（A 前滚 12 腿全 GREEN 零回退 + O4 五要素 + T8 全链 +
round 1-8 点名；B 判别格六套 56/0；canon 净口径 5793/0 = 0.1.94 真净基线
5770 + 23）。

### 收敛面（行为零变更，单源化）

- **段 R1 backends 双目录全收敛**：`tui/utils/swarm/backends/` 副本 9 文件
  整裁，单源 = `src/swarm/backends/`；TUI 消费面（useSwarmBanner /
  useInboxPoller / TeamsDialog / teamHelpers / teammateLayoutManager 等）
  全量改道 `src/swarm` 门面。新 port 面（R1-D1~D4）：inProcessSpawnHooksPort
  （spawn 四钩子 seam，factory 组合根装配 + fail-visible）、
  it2SetupPersistencePort（iTerm2 setup 标志持久化 seam，globalConfig
  适配器）、isInsideTmux 委托（teammateLayoutManager port 化）、
  teammateModeSnapshot capture 单源化；tui/factory 补 `wireBackends()`
  装配接线。
- **段 R3 agent 名注册表死态裁除**：AppState `agentNameRegistry` 全仓零写面
  （恒空 Map）→ 字段整裁零行为变更；SendMessageTool resolveAgentId 改
  toAgentId 兜底直查；useTypeahead @名补全 / useSwarmBanner 反查 /
  CoordinatorAgentStatus selector 同步裁除；判别格
  `wdc-r3-registry-removal.test.ts`（src 字面零命中 RED→GREEN）。

### 评估归档

- **段 R2 窄门面回收评估否决**：`src/swarm` 门面收敛为回 re-export 聚合面
  将引入 boundaries/entry-point 违规（exit 1 实码归档
  `docs/2026-11-11-wdc-r3-lockface.md` §0）；Δ+43.9KB 维持登记债。

### 口径勘误（自本波冻结）

- canon 净口径 = `bun test --isolate ./tests/`（`./` 锚定发现域，防
  `tests/` 子串扫入 `worktrees/*/tests/` 读数膨胀）；wdb 历史判别格读数
  以 test() 直数为真 def（0.1.94 报告 10/16/26/14 为 runner 膨胀值，真
  33；历史 PASS 判定不变）。

## v0.1.94

W-D-B 波：**工具契约统一——三对双副本收敛 + SDK lane TodoWrite todos
port**。工单 `docs/2026-11-09-p0-wave-wdb-ticket.md`；gate
r-20261109-gate-094（A-F 判据面全绿：前滚复跑 T8 全链 + O4 五要素 +
round 1-8 零回退 + 段 Q 四格；本波四套判别格全绿；canon 17148/0）。

### 收敛面（行为零变更，单源化）

- **C-1 teammate.ts 双副本单源化**：`tui/utils/teammate.ts` 直删，
  22+10 消费点改道 engine 门面单源。
- **C-2 SendMessageTool 单源化**：engine 副本单源基座，TUI 927L 副本
  裁除为薄 wrapper（port 注入承载形：nameRouterPort / selfTerminatePort）。
- **C-3 runInProcessTeammate 双副本收敛**：TUI twin 副本（tui/utils/swarm/
  inProcessRunner.ts，1546L/53,372B）直删，InProcessBackend 换道 src/swarm
  单源 runner（requireStartInProcessTeammate seam 端口 + tui/factory
  组合根装配）；反向面四钩子（mainSystemPrompt / onMessage /
  onPermissionWaitMs / getPermissionMode）保持 TUI 消费形逐字等价；
  ShutdownMessage 去 exiting 谎面一行顺带销项。

### 修复面

- **段 M makeCtx setAppState 双重 fail-silent 修复**（f4 §14 双通道
  批复）：headless SDK lane TodoWrite todos 域读恒 undefined + 写静默
  丢弃。修形 = TodoWriteTodosPort 双通道（port 注入优先 / setAppState
  回落）；SdkToolUseContext.todosPort required（类型级 fail-loud）；
  makeCtx 构建期 fail-visible 守卫（组装失败显式 throw 含落点指引）。
  TUI lane 全量 store 面零回归。

## v0.1.93

W-D-A 波（0.1.93 + 0.1.93b 插入波合并发布）：**临时小组（Form A）——
TeamCreate 角色化成员 + in-process spawn 链真实现 + 组内 mailbox 闭环**。
门控 `ATLAS_EXPERIMENTAL_AGENT_TEAMS` 默认 OFF 不变；Form A 零新增持久
面（team file 门掉、零注册表/零 durable 队列）。工单
`docs/2026-11-08-p0-wave-0193-ticket.md`（round 1-8）+
`docs/2026-11-09-p0-wave-0193b-redf-ticket.md`（插入波）；gate
r-20261109-gate-093b（O4 名义形锚 0.1.93 系列首次 GREEN + T8 全链 +
canon 17082/0；round-8 无条件 stop 收口后的前滚条款执行 = 本 gate 硬
判据两面满足）。

### 新特性（门 ON 面）

- **spawn 链真实现**：TeamCreate 角色化成员（role/goal/backstory →
  shared 角色模板注册表，加性）经 Agent 工具扩参 → InProcessBackend
  spawn → startInProcessTeammate 既有链；组内直接互发消息 + 共享任务板
  协作；任务完成组散（graceful shutdown，零持久负担）。
- **idle/wake 循环支**：mailbox 到达 → 唤醒重跑消费循环（inProcessRunner
  消费族锁面实核重建）；终止条件组 + stall 计数（G-1 连击守同族）。

### 行为变化面（f4 批复累计 5 条 + 插入波 2 条，均属修复本意非回归）

1. **孤儿循环 fail-closed 兜底**：headless 终态 graceful shutdown
   in-process teammates 四段升级阶梯（graceful → bounded 15s 超时 =
   升级非放弃 → forced abort → hard kill evicted 终态）+ print.ts 两
   退出支 process.exit 兜底（keep-alive 轮询不再挂住进程退出）。
2. **成员工具 context 同源贯通**：runAgent toolContext 透传槽（成员 run
   直通自身 {getAppState,setAppState} 同源对）；未注入窄 spine 恒等
   零回归。
3. **组内消息路由 fail-closed**：六站收拴（handleMessage /
   handleShutdownRequest / Approval / Rejection / PlanApproval /
   PlanRejection）+ resolveOutgoingTeamName 单源；双源皆缺 →
   unresolvedTeamMailboxError 结构化 tool_result（writeToMailbox 静默
   default 分支裁除）。
4. **shutdown approved 状态机闭合**：handleShutdownApproval 经
   SessionContextPort 单源定位本成员 task → abortController.abort() →
   既有 completed 收尾块写终态（终态写点唯一性保持）；文案两态不谎面
   （"is now exiting" 字面清零）。
5. **结构化消息窄口容忍分派**：string-JSON 可解析且 type ∈ 已知
   subtype 枚举 → 结构化分派（tryParseStructuredMessage 单源）；UDS
   跨会话拒绝对两形态同权（比修前更严非扩权）。
6. **（0.1.93b RF-T1）TeamDelete branch-2 守卫读面修**：lead lane
   makeCtx TPC 窄视图无 tasks 字段 → isInProcessTeammateActiveOrUnknown
   fail-closed 结构性恒拦（RED-F 终形）→ branch-2 读面单点改走
   sessionContextPort（port 缺席维持 fail-closed 不放宽）——成员终态后
   TeamDelete 可达（gate TEAM-DELETE-OK 首试即过）。
7. **（0.1.93b RF-T2）headless 通知上流时序修**：阻塞 runTurn 整回合内
   无 per-round flush → task_notification 等SDK 事件滞留至回合末/退出前
   → AgentLoopDeps 新增可选 afterRound awaited 槽（round_end 后逐轮
   flush；未注入零行为；拒绝沿 await 传播 fail-visible）——completed
   通知达 lead 提前至轮末上流（gate bookend s.out line 3/5 直证）。

### 结构收口（零行为变更）

- **teammateContext 身份单源化**（round 8 RED-E）：三物理副本
  （swarm/engine/messaging 三域 AsyncLocalStorage）收敛单实例（shared
  落点 + bundle 结构断言钉住）；sender 恒回落 team-lead 销项 + 触发段
  真环境点火首证（exitTriggered=true）。
- 终止态谓词单源（isInProcessTeammateActiveOrUnknown 等，判读逐字
  fail-closed 形）；requestShutdown 字面 3 文件清零。

## v0.1.92

W-opt-3 波：C-1 KV-cache 保真摘要——三车道摘要请求 system/tools 与主车道
同源对齐 + C-3 overflow 触发登记收口（工单
`docs/2026-11-07-p0-wave-0192-ticket.md`，DC-1 wire 捕获直证先行）。gate
r-20261107-gate-092（row F 双块：原轮 @98a91028 + gate 轮薄化根因修
scoped re-gate 终态 @479172da，f4 修订判据 ①–⑤ 全满足）。**用户可感行为
变化登记 2 条（均属修复本意，非回归）**：① 摘要（压缩）请求携带主车道
同源 system + 全量 tools（修前 system 专用串/缺失 + tools 降采样/缺失）
——同模型池场景 KV-cache 前缀复用成立，摘要请求 input tokens 增量为对齐
本意；② 主车道请求 tools 描述由 name-fallback 薄形恢复全量（print/TUI
双车道同根因事故面根修）——全车道 input tokens 增量（token manifest 新
锚：print 主车道描述载荷 556B→60,621B / TUI 220B→20,322B，逐件 sha256
见 gate 报告 dc1-regate/tui-regate tools-sha.txt）。

### C-1：KV-cache 保真摘要——三车道同源对齐（`cacad372` + `98a91028`）

- `src/cli/print.ts` summarize 补 `systemPrompt: bundle.deps.systemPrompt`
  + 主车道同源 tools；`src/engine/loopDeps.ts` reactiveCompact 窄体同补
  （同函数作用域主池 + loop.ts 主车道同形门）；TUI `compact.ts` 流式兜底
  支专用 system 串裁除 → `cacheSafeParams` 主源同构造 + tools 全池同源
  （`context.options.tools`，f4 裁 A）。
- 摘要指令保持末位 user 消息后置形；role 路由三形态保留（TUI
  compactModelSwitch 优先级链 / print `'small'` / engine 主 role）——
  模型选择与 system/tools 对齐解耦，差模型场景仅增量成本不破正确性。
- TUI 默认路径 = cache-share fork 支本就真前缀对齐；本波对齐对象 = 流式
  兜底支（fork 失败/feature off/modelOverride fallback 时走）。

### C-1 后续：gate 轮薄化根因修（`479172da`）

- e2e gate 轮 wire 直证发现 print 车道主车道 tools 描述仍薄形 →
  probe-092 两轮插桩定谳：**print 与 TUI 双车道同根因**——buildOpenAIParams
  主车道调用方 options=undefined → buildOpenAITools 读
  `options.isNonInteractiveSession` 抛 TypeError 被 catch 吞 → desc 静默
  回落 tool.name（「薄形」为事故面非设计面；首轮「TUI 设计预薄」解释基于
  stderr 零行假象，作废）。
- 修形 = `options?.` 兜底（根因处 fail-safe，不把 bug 传播进摘要支）→
  两车道主请求 description() 恢复全量，摘要支同函数同形自动字节恒等
  （gate 判据① GREEN 形：摘要 tools ≡ 主车道 wire tools 全量↔全量）。
- 判别单测：wave0192 段 A options=undefined → desc 全量非 name-fallback
  （RED→GREEN 7/7）。

### C-3：overflow 触发登记收口（零码）

- 活码重核证伪 DSH 笔记口径：413/PTL 反应式压缩 0.1.37 D1 已双车道实现
  （`isReactiveCompactRecoverableError` 判形 + DI 槽 + 全 loop 一次性
  重试；阈值路径三败熔断独立）——本波只做判形覆盖小核单测（IFF 413/PTL
  变体 + B 类 400 超窗族 5 件）+ 登记收口，零行为变更。

gate 证据：双车道 GREEN（print pair system 1038B/tools 44 件字节恒等 +
前缀 1/1；TUI pair system 37764B/tools 25 件字节恒等 + dangling=0，thin=[]
无薄化形）+ CI canon（FC=3 --isolate）5637 pass/0 fail/454 文件 + P0a
RELEASABLE + A4F 6/6 + cmd32///help55 双向零 diff + sysprompt 零 diff 锚
保留 + fam 16/16 + looprob R1×5 + R3 kill→resume + de-ant 0。

## v0.1.91

W-opt-2 scoped 小波：C-6 headless `-p` 车道 autoCompact 激活（工单
`docs/2026-11-07-p0-wave-0191-ticket.md`，终态 `78386274`）。gate
r-20261107-gate-091（双块：原轮 6c85544e RED 侧旁证 + 终态 scoped
re-gate 全绿）：禁用直证 6/6（settings off 档 / DISABLE_COMPACT 双支
RED↔GREEN）+ 判别复核 + 四件套绿 + scoped token new=1/gone=0 + 点名
回归 171/0。**用户可感行为变化登记：-p 长会话开始自动压缩——属修复本意
（0.1.90 生产 lane 勘误 2 销项），非回归**；禁用控制（DISABLE_COMPACT /
DISABLE_AUTO_COMPACT env + `/autocompact` off 档位）现于 -p 生效。

### C-6：headless -p autoCompact 激活（`6c85544e` + `78386274`）

- `src/cli/print.ts` autoCompact deps 补 `countTokens` 实注入（修前最小面
  fail-safe false → -p 长会话结构性不自动压缩）+ `keepRecent` 车道对齐
  TUI N=3（保留段只影响 messagesToKeep，不进摘要主体）。
- **锁面修订（`cd2062cc`）**：外部安全审查 MEDIUM——激活压缩车道而禁用
  kill-switch 不接 = fail-open config gate → enabled 接线 fail-closed
  （`78386274`）：`mergeAutoCompactOverrides(getAutoCompactEnvOverrides(),
  getInitialSettings().autoCompactWindow, roleModel)` → `enabled` 门，与
  TUI agentLoopDeps 同一单一事实源（env 胜 settings 纪律继承）。
- `engine/config/types.ts`：settings schema 补 `autoCompactWindow` 声明
  （数据契约先行，禁 passthrough unknown 面消费；双拷贝对齐 tui 同形）。
- 兼 **S6 headless≡TUI 对齐表首行翻绿**（多产品纲要 §10 序 1）。

## v0.1.90

W-opt-1 波：compaction 切点两层收口 + repeat-tool 连击建议守（工单
`docs/2026-11-06-p0-wave-0190-ticket.md` @ 0bfb7601）。gate
r-20261106-gate-090 + scoped re-gate：判别探针 17/17（base-RED 孤儿直通
↔ face-GREEN 剥除+合成+留痕）+ row F RED↔GREEN 8/8 + wave0190 40/40 +
四件套 CI 5608/0 Δ+40 恰合 + P0a RELEASABLE + A4F + sysprompt 字节锚零
diff + fam-16 + de-ant 0 + token 前 34 波 GONE=0。锁面分歧 1 条（矩阵 F
全畸形行）经 f4 裁定改形回预注册形（90b6db24）后 scoped re-gate 闭合。

### 任务 A：compaction 切点 tool-pairing 两层收口

- **层 1（选择时，`405d4e4f`）**：`engine/context/keepWindow.ts`
  `resolvePairedKeepWindow` —— `slice(-keepRecent)` 切点落
  tool_use→tool_result 之间时回退扩至所属 assistant 回合（扩大语义整组
  并入，上游 2.1.88 grouping.ts 对齐）；compact.ts rich/lean 两调用点接线
  + 回退 logForDebugging 留痕。
- **层 2（API 时，`c078f456`）**：`modelprovider/toolPairing.ts`
  `ensureToolResultPairing` 接 params.ts `toOpenAIMessages` 终态数组出口
  ——正向合成 error result 紧随 assistant / 反向剥孤儿 role:'tool'（含空
  tool_use_id 残面），合法全配对引用恒等零扰动，修复留痕禁静默。
- **row F 预注册形（`90b6db24`，f4 裁定）**：全畸形序列（孤儿 tool_use
  全序列无处可寻）回落 messagesToKeep=undefined 全量压缩 + fellBackToFull
  留痕——选择层不主动保留畸形（window=full 抵消压缩目的 + 持久层不被
  污染）；层 2 只兜变换过程中产生的孤儿。

### 任务 B：repeat-tool 连击建议守（`13e0a28b`）

- `engine/pipeline/repeatToolReminder.ts`：计数键 = [toolName,
  canonicalize(arguments)]（deep key-sort）；阈值 [3,5,8]，首阈 gentle /
  后续阈 detailed 含 args 预览（500 头截断）；配置 fail-loud。
- executeToolUse 成功支产出非 error tool_result 后以 in-band user+isMeta
  走 C85-B newMessages 既有交付链（sourceToolUseId 关联）；失败支计数不
  注入；AgentLoopDeps.repeatToolTracker 槽 run 生命周期一次（per-agent
  隔离），单轮直调未注入 = 零提醒恒等锚。

## v0.1.89

登记缺口整理波（工单 `docs/2026-11-05-p0-wave-0189-ticket.md`）。gate
r-20261106-gate-089：六判据全绿（①A R1-delay 判据面修正后新基线重跑
2/2 GREEN + ①B face 17/17 ↔ base RED 银行同形 + ②四件套 CI 5568/0
Δ+10 恰合 + ③ P0a RELEASABLE + A4F + ④ cmd/help55/prompt 字节锚零
diff + ⑤ fam 16/16 + token 307 项 diffs=5 全归因波面 GONE=0）。

### 任务 A：R1-delay「loop 无回合级错误恢复」定谳（零产品修复）

- **定谳 = 判据面假阳性**（`8861c43b`）：086/088 银行 RED（completed=
  false tools=6）根因 = harness diskCheck 精确文件名判据 vs 弱模型两条
  合法自适配路径（`.cjs` 改名 / 种 commonjs package.json）——repo 链内
  `.js` 按 ESM 解析（根 package.json `"type":"module"`）使 `require` 失
  败诱发改名；loop 全程零错误（exit=0 / 四超时门全未触发 / delay 注障
  被 in-request 流式等待自然吸收）。四候选逐一核销，loop 产品面零缺陷
  零修复；判据面修正（e2e lane Option 2：四个 loop-robustness 探针
  workspace 种 commonjs，治本）已落，R1-delay 新基线重跑 2/2 GREEN。
- 候选④残留（abort/timeout 类错误在未配 fallbackModels 时结构性绕过
  回合级重试表，loop.ts:941-943）维持既有登记（500-storm 预期缺口形态
  E-1b-full），随工单边界不混入。

### 任务 B：084 Gap A 余面 — attachment 族三段登记式处置

- **64 族全覆盖禁静默**（`0375e27e`）：`toOpenAIMessages` attachment 支
  此前仅认 pdf_reference（C85-A），其余族无支静默落空（084 Gap A
  根）。新建 `src/modelprovider/attachmentProjection.ts`（engine 车道
  处置单一事实源，本域自含零 engine→TUI import）：投影白名单 13 族
  （字段登记式，核心文本与 TUI wire 叶子逐字恒等；file/directory 指针
  式投影不内联内容）+ 显式 skip 50 族（8 组逐组理由）+ 未知型/畸形载荷
  fail-visible marker（user role in-band）。C85-A pdf_reference 恒等锚
  支原位不动；sanitizer（C85-B）零改动直证。
- **死面删除条件不成立定谳**：bagel_console / max_turns_reached /
  current_session_memory 有渲染 tombstone 消费 + 旧 JSONL resume 可达 →
  登记 skip 不删除；teammate_shutdown_batch = 渲染面折叠产物引擎不可
  达，登记 skip 防御。
- 判别：RED 银行（`1487cf34`，8 测试静默丢弃直证）↔ GREEN 10 测试
  （wave0189-attachment-families）；token 对账 12 新锚登记 0.1.89。

## v0.1.88

R-087-3 Step 0 硬化 + R-087-2-FAMILY 13 项依赖闭包波（工单
`docs/2026-11-04-p0-wave-0188-ticket.md`）。gate
r-20261105-gate-088-tier1：①A（Step 0 adherence）按 Tier 1 paired
interleaved A/B 非劣性协议终判——判据 v2（无效率臂差分 Fisher 精确检验
+ 有效对 ≥4 信息下限）机械再判 GREEN，最新 pass / union 敏感性双口径
一致（工单 §8–§10 全档）；Tier 2（硬化有效性判定）具名 defer，重入
触发 = 真强面回归（补 5 轮对照 087 强面锚），不阻发布。

### R-087-3 Ascend skill Step 0 硬化

- **段位置+措辞硬化**（`34418a6`）：Step 0 段尾→头迁移 + 祈使清单化
  （语义零变化，5 bundled skill 同批）。
- **iter2 措辞二次迭代**（`cd007e4`）：first-tool-call 绑定句强化
  （gate ①A 打回回灌）。

### R-087-2-FAMILY 依赖闭包 13 项

- **deps2 + optional6 + 死面3 + 降级log**（`aab9b62`）：fresh-install
  探针验真，依赖声明面与真实 import 面闭合并（含 optional 依赖降级
  日志面）。

### 其他

- **项目主页站点挂接**（`c501916`）：README 头部主页行 +
  `package.json` homepage 字段（<https://www.atlaswork.cn/>），npm
  packument 随本版生效。

## v0.1.87

Ascend 三总纲波（doctor / optimism / opdev 薄路由，工单
`docs/2026-11-02-p0-wave-0187-ticket.md`）+ 插入件 I（0.1.86 复核收口
defer 件：R-086-1 K6-8 交互时间接线补件）+ 插入件 II（gate-087 阻断
销项：R-087-1 模型发起 Skill 调用 attachment 直通断交付修）+ 插入件
III（R-087-2 销项：proxy/mTLS 环境启动崩溃修）。gate
r-20261103-gate-087（判定行终态见报告 §十三：GATE-OPEN → re-gate →
GATE-OPEN（第二次）→ 窄复跑全绿 → GATE-PASS；窄复跑对象
master@df42ecf，基线 7b8a59d）判据①–⑦ + E′ 增补两支满足。

### Ascend 三总纲（bundled 薄路由）

- **三总纲 bundled skill（doctor / optimism / opdev）**：域单一事实源
  `src/ascend/skills/umbrella.ts`（39 路由：bundled 5 / atlas-plugins 6
  知识 / agent-skills 市场 33 pack 枚举 / ms-agent pin 快照 suggest-install /
  外部 4 条建议安装），壳侧三自含副本 `userInvocable:false`——skill_listing
  模型可见、slash 面不注册（cmd32/help55 零变化）；doctor 含 msprof-mcp
  MCP 预设文档模板（不写用户 settings、不放宽 mcpPolicy）。
- **系统提示词分组衔接**：`### Umbrella skills — domain routing` 分组
  3 行由路由表同源渲染（≤40 词/行，无手抄第二份）；L16 计数 11→14
  为工单唯一例外行（16 tools 计数不动），壳镜像 ⑨ 字节全等锁守卫。
- **ms-agent pin 快照进 manifest**：ModelScope ms-agent source 条目
  （pinned_sha 6d90d84e，main commit 锚；release tag 全不含
  ms-agent-skills/）+ Apache-2.0 双源核验；零运行时 fetch / 零 vendor。
  doctor 路由描述实核订正（diagnostic → Capability Gateway 实文）。
- **Step 0 源新鲜度检查工具 AscendSkillSourceCheck**：check（ls-remote
  对比本地锚：fresh/drift/unreachable/killed 四支）+ update（FF 门 +
  submodule 刷新 + integrity 验真 + 失败回退 pinned_sha 快照）；仅 TUI
  face 裸行 + `shouldDefer:true`（deferred 工具，不进默认模型工具表，
  L16/fam 计数基线不受扰）；kill-switch 复用
  ATLAS_DISABLE_ASCEND_MARKETPLACE_AUTOINSTALL 单一事实源。三总纲
  Step 0 段单一事实源 ASCEND_UMBRELLA_STEP0_SECTION。

### TUI 修复（插入件 I，R-086-1 销项）

- **交互时间三 stub 落真实现**（`getLastInteractionTime` /
  `updateLastInteractionTime` / `flushInteractionTime`，起源 78624e4
  移植占位）：stub `{}` 在数值比较中 NaN 化 → K6-8 中断后
  idle-return-hint 门与姊妹 idle_notification 门双门恒失效（中断后
  hint 照冒）。修法：keypress 支无 force 只标 dirty（每帧至多一次
  Date.now()，ink onRender render 前统一结算）、force 立即置时并清
  pending dirty；REPL.tsx 零改动，消费四面（双门 + housekeeping 60s
  近交互支 + usePrStatus 变化检测）恢复数值语义。

### TUI 修复（插入件 II，R-087-1 销项）

- **模型发起 Skill 工具调用全族恢复可用**（0.1.85 起不可用）：
  skill 命令消息构造无条件追加 `command_permissions` attachment +
  SKILL.md @-mention 抽取附件 → SkillTool 补充消息含 attachment 型
  直通 → engine C85-B 合法化门整批拒交付（`tool_use_error:
  supplemental newMessages[1] type must be 'user', got attachment`）。
  修法 = 产方合形（sanitizer 零改动）：`projectSkillAttachmentForSupplemental`
  显式逐型白名单投影——`command_permissions` 零条（与 wire 面同叶子；
  权限授予走既有 allowedTools 授权链，零扩张）、`file`/`directory`
  文本内联（非文本指引重读）、其余委派 wire 面单一事实源投影；投影
  先于打标管线，残余坏形态仍由合法化门 fail-visible。
- **接线级测试**：真 TUI SkillTool 全链 × 真 engine 合法化门 3 件
  （RED witness 与 gate 双面 RED 银行同串）；Skill 全族回归 69/69，
  全量隔离 5540 pass / 0 fail。

### TUI 修复（插入件 III，R-087-2 销项）

- **修复 proxy/mTLS 环境启动即崩**（既有缺陷，0.1.86 起同现）：
  https_proxy / mTLS 环境下 CLI 启动报 `Cannot find module 'undici'`
  —— proxy/mTLS 调度器按 lazy require 设计延迟加载 undici，但
  undici 从未在 dependencies 声明（build `--external undici` → dist
  运行时解析 → 全新安装树必然缺包）。修法 = dependencies 增显式声明
  `"undici": "^7.30.1"`（版本锁 sub-major）；lazy require 设计保留，
  dist/cli.js 零字节变。

## v0.1.86

V3-6 K6 TUI/渲染/vim 波（28 件锁面口径；工单
`docs/2026-11-03-p0-wave-0186-ticket.md`；判别测试
`tests/*/wave0186-*.test.ts`）+ R-085-1 compact→resume PDF 引用重建
（0.1.85 遗留缝核销，修法 A）。gate r-20261103-gate-086（master@1cbe911，
基线 2bd81c0）判据①–⑥ 满足。

### vim

- **K6-1 `%` 括号跳转**：`bracketMatch` 纯函数（行内 + 跨行配对）接入
  motions `%` case，operator（`d%`/`c%`/`y%`）inclusive 对齐。
- **K6-2 慢机 Escape 卡 INSERT**：合并分片 `Esc`+letter 按键序列按 Esc
  语义解析，Esc 不再被字面前缀吞进 INSERT。
- **K6-3 AskUserQuestion 自由文本框 Esc 门**：仅 NORMAL 态 Esc 取消作答，
  INSERT 态 Esc 保留草稿退回 NORMAL。

### Markdown / 渲染

- **K6-13⑦⑤ wrapAnsi 双实现分流**：含 CSI 输入与极窄列宽走 npm
  wrap-ansi 参考实现，常规路径保留内置实现。
- **K6-13③ 表头-only 表垂直降级兜底**：`rows=[]` 不再静默消失，输出
  bold 列标签（与数据行同源 ANSI_BOLD 路径）。
- **K6-13① URL codespan 单条可点链接**：渲染为 createHyperlink 单条
  OSC-8 链接。
- **K6-14 dim/ANSI 弱化 2 件**：dimColor 不吞 bold；dark-ansi inactive
  行与正文可区分。

### 全屏 transcript / 选择（任务 D）

- foldClickChain 折叠链追踪 + LinkHover 悬停下划线 + 高亮缓存 + repin
  移位（详见工单 §D）。

### 输入行 / 状态提示（任务 E/F）

- **K6-8 idle-return-hint 触发收窄**（K6-9/K6-10 锁面登记，gate-off
  勘误）。
- **K6-12 输入行 DEL 回放** + **K6-15 keycap 宽度** + **K6-7 sandbox
  保存显式报错**（K6-11 锚登记，详见工单 §E/§F）。

### R-085-1 compact→resume PDF 引用重建（修法 A）

- ENGINE `compactConversation` 双模式（富体 manual /compact +
  auto-compact rich；裁剪 headless autoCompact / agentLoop / swarm）
  compact 时以 shared 收集器 `collectPDFReferenceAttachmentsForCompact`
  （五字段白名单投影，同 C85-D 纪律）重建 PDF 引用为边界后 attachment
  记录 → `buildPostCompactMessages` attachments 槽位（ordering 单源
  不动）→ JSONL 边界后落盘 → resume 边界截断幸存 → params attachment
  支投影。收集器迁 `src/shared/pdfReference.ts` 单一事实源（TUI
  re-export）；gate lifecycle full P-L5 fixed GREEN（15 探针
  hardFail=0）。

## v0.1.85

K5 端到端最小补闭环（插入波；f4 工单
`docs/2026-11-02-p0-wave-0185-ticket.md`；补闭合 0.1.84 K5-8 原硬契约：
@PDF 引用的路径与必读说明到达 provider，Read pages 页图实际到达模型，
恢复/压缩后仍可按权限重读；判别测试 `tests/*/wave0185-*.test.ts` +
084 断言面显式变更）。K6 顺延 0.1.86。

### PDF 引用 → provider 活链（2 件）

- **C85-A @PDF 引用纯投影接 params**：新增 shared 纯叶子
  `src/shared/pdfReference.ts`（`formatPDFReferenceForModel` 四要素必读
  文本：真实绝对路径 + 未附正文 + MUST Read + pages ≤20 逐页指引），
  `modelprovider/params.ts` toOpenAIMessages 新增 attachment 型
  pdf_reference 支——此前 attachment 整体落空（真实请求投影为 []），
  现 engine 现役请求链实收必读说明；TUI 既有 normalizer 同叶子同文本，
  双面恒等。
- **C85-D 引用恢复/压缩仍保引用**：JSONL 落盘白名单化——双 record
  车道（engine session/record.ts + tui utils/sessionStorage.ts）放行
  pdf_reference，经 shared `projectPDFReferenceForRecord` 五字段投影
  （type/filename/pageCount/fileSize/displayPath；不 spread 原对象，
  base64/Buffer/content 等正文形字段一律剥除，内联 bytes 仍必不落盘）。
  resume 后 attachment entry 经 isTranscriptMessage 回恢复链，由 C85-A
  params 支投影必读说明，零 normalizer；compact 按 filename 去重重建
  引用（后值覆盖），模型按本次权限重读。**行为变更**：0.1.84「全部
  pdf_reference 必不落盘」断言本波显式变更（引用 metadata 在场）。

### 工具补充消息交付链（1 件）

- **C85-B newMessages 真正交付**：engine pipeline 三层接通
  （execution 合法化 user+isMeta 补充 → batch 加性透传 → loop 追加至
  roundMessages，顺序 = tool_result 之后、defer 标记之前）。拒绝/失败/
  defer/后台早返保守不交付；MCP/AskUser/Task 全族回归。**旁支行为
  变化**：Skill 交付子集选择 `selectSkillDeliverableMessages`——技能
  正文（isMeta 主内容）首次实际到达模型，非 isMeta metadata 回显不
  交付；allowedTools/model/contextModifier 仍不被消费，权限不扩张。

### PDF pages 媒体双入口（1 件）

- **C85-C 页图双路径**：engine Read pages 支返回页图 image 块补充
  （pdftoppm 真执行，128MiB 有界）；TUI 车道原始 JPEG 最小路径（不引
  原生 resize 模块）。**行为变更**：full-PDF 无 pages 内联读整裁 →
  显式 `FullPDFReadUnsupportedError`（指引 pages 车道；document 块过
  不了补充合法化门 + params 零消费 = 死交付，header-only 虚报根除）；
  params tool_result 内嵌 document 块显式指引不静默丢弃。compact 模式
  小 PDF 同整裁 → `compact_file_reference` 引用保底。

## v0.1.84

V3-5 K5 Read/文件/编码 8 件（上游 2.1.296/299/300/301/302 对齐；f4 工单
`docs/2026-11-01-p0-wave-0184-ticket.md`；卷 3 方案 §3 K5 逐条账；判别
测试 `tests/*/wave0184-*.test.ts` 11 文件；含安全复审两轮硬化
56b3b64/7ccd33b）。

### 图片与二进制后缀（2 件）

- K5-1 图片有界读：实际读/解码前 128MB 上限 + FIFO/字符设备/
  symlink 守卫（engine readTool + TUI FileReadTool 双体；不因
  size 单独拒绝，超 134217728B 拒绝且不在拒绝前整图分配）。
- K5-2 .xlsm/.parquet/.epub/.heic 补入双 binary 扩展表（engine
  binaryExtensions + TUI constants/files），Read validate/call
  拒绝不再误作文本。

### 无损文本编码（2 件）

- K5-3 UTF-16LE BOM Read 正确解码（不再乱码）+ 支持的 BOM 写回
  保持（UTF8 BOM efbbbf / UTF16LE BOM fffe 不再静默丢失）；
  非法 UTF8 / 显式 UTF-16BE 变更明确拒绝零写，不猜测传统编码。
- K5-4 Edit/NotebookEdit 写边界无损守卫：全相关字节无损判别
  （validate 与 call 之间文件变化的 mutation 面含），非 ASCII
  损坏拒绝且原文件逐字节不变；notebook BOM JSON 拒绝一致性
  契约保持。

### Read 大文本 opt-in（1 件）

- K5-5 allow_large 布尔 opt-in 贯通 schema/prompt/call/cache
  （双体）：越过普通文本大小/输出 token 门槛的显式单次读取；
  不绕 context/权限/非文本安全；cache dedup 键含模式，受限读
  不冒充首次全量。

### PDF 输出根与安全（1 件）

- K5-6 engine PDF 输出根绝对化：getAtlasTempDirName() 目录名
  误用修复（非特权 cwd 下 EACCES 断根）+ 安全复审两轮硬化
  （共享区 root 预占 symlink/他人属主明确拒绝不穿透、
  root/tool-results 0700 首建与显式收紧、输出叶 mkdtemp 恒
  0700、persistBinaryContent 文件 0600；webFetchUtils 同根因
  第二站点同修）。

### @PDF 引用化与提示（2 件）

- K5-7 @PDF 全量引用化：撤 10 页阈值门——小/大/页数未知一律
  metadata 引用（旧码小 PDF 全文读取后 bytes 即弃）；pageCount
  改 null 未知语义（pdfinfo 失败不估算冒充）；deny 先判零
  metadata 泄漏；compact 模式与历史内联 normalizer 不变。
- K5-8 通用引用提示四要素：内容未附上 / 回答前必须 Read /
  pages ≤20 页每次 / 页数多或未知优先小范围逐页；不虚报
  too large、不称无-pages-必失败（≤10 页 PDF 无 pages Read
  本就成功）、不声称已读、无 provider 分支词（模型无关）。

## v0.1.83

V3-4 K4 worktree/git 8 件（f4 工单
`docs/2026-10-31-p0-wave-0183-ticket.md`；判别测试
`tests/*/wave0183-*.test.ts(x)` 11 文件；e2e gate GATE-PASS
`user-e2e/reports/r-20261031-gate-083.md`，Git 2.56 专项经
docker git 2.56.0 真 fixture 双 leg 覆盖）。

### worktree 生命周期（5 件）

- K4-1 dangling gitdir 校验 + worktree 目标注册判别/三态预检
  （双体同构；resolveGitDir 误认 nonexistent 路径断根，
  docker git 2.56.0 真 fixture 双 leg：fixed GREEN 11/11 /
  base RED-AS-EXPECTED 6/6）。
- K4-2 WorktreeExitDialog 退出检查 fail-closed（null=unknown
  绝非 0/0；新增 `src/tui/utils/worktreeChangeSummary.ts`）。
- K4-5 worktree 基点钉死建后恒等核验（建后 readWorktreeHeadSha
  读回比对，防 add 落在漂移基点）。
- K4-6 sourceCheckout 调用 checkout 上下文（双体）。
- K4-8 sparse/checkout 失败 tearDown 双分支 mock 判别（既有
  满足锁定：失败即 `worktree remove --force`，不留注册空树
  假 fast-resume）。

### git refs 与 /diff（2 件）

- K4-4 storage-aware refs——reftable `.invalid` 占位穿透修复
  （双体）。
- K4-3 `/diff` transient 冲突识别 storage-aware 双通道三态。

### session 持久化（1 件）

- K4-7 transcript 截断尾写边界——crash 留无 LF 截断尾时，resume
  后首条新 entry 不再粘行丢失（engine/TUI 四写入口写前有界
  末字节检查，尾非 LF 补恰一 `\n` 分隔；不修历史不截断不猜
  末行有效 JSON；8MB 前缀恒等 + 巨文件构造性 O(1) 读钉住）。

## v0.1.82

V3-3 K3 hooks/插件/skills 30 件（上游 2.1.296–302 对齐；f4 工单
`docs/2026-10-28-p0-wave-0182-ticket.md`；卷 3 方案 §2 V3-3 / §3 K3
逐条账；判别单测 `tests/unit/wave0182-*.test.ts` 26 文件）。

### K3-A hook 执行语义（9 件）

- A1 单事件 hook 执行 12 并发上限（三执行面有界池，余者排队）。
- A2 PreToolUse hook `updatedInput` 未知键丢弃（passthrough 语义不变）。
- A3+A4 UserPromptSubmit hooks 前置于 slash/skill 展开（同根移序；
  拦截即停不嵌入）。
- A5 callback hook reject fail-soft（`.catch` 仅抛/超时路径跑）。
- A6 hook 输入深嵌套防护（28000 上限，报上限名，去静默跳过）。
- A7 hook 输入 getter 抛错只拒该键（物化回退 + 枚举 getter 安全）。
- A8 hook 重入死循环断根（ALS 键控重入守卫）。
- A9 hook 输出类提示标签文本中和（包裹不可被内容破坏）。
- A10 插件 hook 输入不可达 fail-closed（门事件拒收优先）。

### K3-B hooks 面（4 修 + 3 排除候补登记）

- B1 headless 退出面 SessionEnd hooks 接线。
- B2 agent 定义 `model` 面判别固化（上游 300 语义已在场，零码）。
- B5-1 PreToolUse 钩子拒调用不结束回合（判别固化，语义已在场）。
- B6 plan 模式写拦截 fail-closed（engine + TUI twin 面；
  bashReadOnly 守卫集三轮 review 修：newline/find 写动作族 + argv
  复核 + glob 展开保守匹配）。
- 排除候补（判别留痕非静默）：B3/B4 managed hooks 概念缺席（硬造
  = 引入 1P 面）；B5-2 运行时 hook 注册面无同名排除（上游前提
  结构性不存在）。与死 store 发现绑定，复活须重判别。

### K3-C skills 面（6 件）

- C1+C2 skill/command 参数名 64×64 双上限 + 占位符展开 1M 预算
  （超预算 fail-closed；两轮 review 修：单遍字面替换 + strict 预检
  覆盖全部产输出分支）。
- L43+L44 Unknown skill 附可用名单 + `/reload-skills` 回执补
  列表重发语义。
- L20 名字消毒：坏名（隐藏/方向/尖括）技能命令静默不提供
  （frontmatter display-name 门 + skillSearch resolvedName 目录派生）。
- L21 rm 提示非字面面补拼接/脚本调用两族；新 env
  `ATLAS_STRICT_INLINE_SHELL_RM_PROMPT=1` 强制。

### K3-D 插件市场（2 修 + 2 判别关账）

- D1 判别关账：刷新重 clone 结构性不存在（pull-first 单点）；新装
  git 插件版本解析链 5 级优先、三消费面全接（单测钉桩）。
- D2 hook `ask` 权限提示来源归附（四段链：HookResult.source →
  permissionDecisionSource → hookSource → mergeHookPermission 第 4
  参；`(from plugin:foo)` / `(from skill:foo)`；settings/缺省字面
  逐字不变）。
- D3 同名插件排除 `/plugin` 可见提示（session 覆盖滤除此前静默 →
  generic-error；大小写敏感不误排除）。
- D4 跨 OS 陈旧绝对路径容错判别关账（九面 fail-fast/自愈；refresh
  remote 守卫验收锁）。

### K3-E C-lite（2 件核验关账）

- sync 域 claude.ai 活字面 = 0（106 hits 全分类）；本地 skill
  装载路径健康（63 测试绿）。

### 勘误候补与新发现登记

- /ultrareview 命令缺席且无等价上传建议面 → 排除登记（cmd 32 恒等）。
- `src/engine/prompts.ts:595` `web app (claude.ai/code)` 域外
  brand 残面候补（非 sync 域，留下波处置）。

## v0.1.81

V3-2 K2 MCP 面 18 件（上游 2.1.296–302 对齐；f4 工单
`docs/2026-10-25-p0-wave-0181-ticket.md`；卷 3 方案 §2 V3-2 / §3 K2
逐条账；判别单测 `tests/unit/wave0181-*.test.ts` 12 文件）。

### 协商/连接面

- #1 MCP 协商请求升级 2026-07-28，缺 resultType/ttlMs/cacheScope
  容忍降级（不致无工具/全调用失败）。
- #14 同 server 并发连接共享单飞 promise（不重放）。
- #17 空 `.mcp.json` = 合法空配置（非 JSON/错误结构仍拒）。
- #5 非 SSE HTTP 回复 body 改用回复到达起算的总期限（防无结束/
  慢滴灌无限挂死；SSE 长连不套此期限）。
- #18 P-804s watchdog finally `iterator.return()` 与 1000ms 宽限
  竞速（挂起型 async generator 超时错误不再被吞）。

### 策略/权限面

- #6/#7 被封 server 策略先行：动态配置、`mcp list`/`get`、subagent
  启动路径统一报 blocked 不连接。
- #2/#3/#4/#9 规则匹配折半比对重写；保留原型键名
  （`constructor`/`__proto__` 等）server 连接防撞与权限一致；双下划线
  归一名 deny/ask 生效；allow 规则收窄（**破坏性**：`mcp__a` 不再
  放行 `a__b`/`a_`，须写全名 `mcp__<server>__*`）。
- #10 agent `tools:` server 级 spec（`mcp__server`）精确取该 server
  可用工具域，防跨 server 扩池。

### 工具面/配置面

- #8 OAuth 登录/刷新/登出三路径带 settings 配置 headers +
  headersHelper（代理兼容）。
- #11 enabled/disabledMcpjsonServers 纯字符串宽容归一成数组。
- #12 每回合 schema 400 工具剥除后重跑本回合（防每回合 400）。
- #13 迟连 MCP server 工具/指令即时注入（`refreshRoundContext`；
  delta 门 OFF 时指令待下一 user turn）。
- #15 `/cd` cwdReconnectKey：启停态随目录/插件重载收敛。
- #16 工具描述与 server 指令上限 2048→4096。

### review 修复

- 整分支 fresh-context review（opus）I-1（Important）：legacy alias
  map plain-object 原型链泄漏致保留原型键 tool spec 崩溃——alias map
  全链 null-proto + engine/TUI 双 twin 入口 string guard（9a0d409）。

## v0.1.80

V3-1 K1 压缩/缓存/网关族 18 件（上游 2.1.296–302 对齐；f4 工单
`docs/2026-10-24-p0-wave-0180-ticket.md`；卷 3 方案 §2 V3-1 / §3 K1
逐条账；判别单测 `tests/unit/wave0180-*.test.ts` 9 文件）。

### K1-A 空闲压缩（新特性三件）

- 200K+ 上下文闲置 ~54min（prompt cache TTL 1h 临近过期）先压缩
  再请求（@299）；查询期惰性判定（先例 microCompact
  `evaluateTimeBasedTrigger`），消费点 = `shouldAutoCompact` OR 臂。
- settings `idleCompaction: false` 唯一关闭口（默认开，对齐上游）。
- env `ATLAS_IDLE_COMPACT_MIN_TOKENS` 严格整数 ≥1 只覆写 token 下限。
- /config 面板「Idle compaction」行（面板面，零新 slash 命令）。

### K1-B 网关模型名错配（修三件 @299/300/301/302）

- 带前缀网关名（`anthropic/claude-*` 型）档位查找 basename 回落。
- 压缩判定按**请求名**键控（响应名≠请求名时不再反复压缩）。
- 近窗压缩失败（prompt is too long）PTL 降级链。

### K1-C 小窗模型/摘要（修/补三件 @299/300/301）

- 小窗切换先由旧（大窗）模型生成摘要再进小窗；sticky-peek store
  防重试链回落小窗模型。
- `compact_start` 加性 `summaryModel` 字段，spinner 显形摘要模型。
- /autocompact 小窗档位用量百分比分母随窗校准。

### K1-D 恢复/resume 压缩面（核验+补三件 @300/301）

- 判别结论：load.ts splice 面**已覆盖**上游 300 两件（RED 探针
  实证）→ test-only 零码收口（`tests/func` 分层）。
- TUI 写侧面 `sessionMemoryCompact` →
  `annotateBoundaryWithPreservedSegment`；压缩行 UI 存储位置 dim 行。

### K1-E 流空闲超时（修一件 @299）

- 流 stall（chunk 间隔）超时 300s：`withStreamIdleWatchdog` 逐
  next() 与 setTimeout 竞速；超时走 API_ERROR/retryable（非
  TIMEOUT fail-fast），流中途超时落 C4-1 partial 保留支。
- gate 打回归修：watchdog 入口形状守卫——缺 `Symbol.asyncIterator`
  的 sync iterable 流先以 async 生成器包装（恢复修前 for-await
  形状容忍，async 流零变更）。

### K1-F 缓存/token 计数/子代理（补五件 @296/302）

- ToolSearch/压缩重载后工具集 cache key 稳定化（防缓存 miss）。
- 压缩中停止回合不再误报 too long（回合停止优先）。
- subagent frontmatter `autoCompactWindow` + `--agents` 透传；
  优先级链 env > frontmatter > settings；headless 子代理永不自动
  压缩（有意重定）；子代理窗位按自己模型独立。
- 自适应思考模型 token 计数兜底（budgetTokens 计入，通用化无品牌面）。

### 波后订正

- 工单 §0.1 收尾甄别句订正：2× C4-1 chatStream（0158）= 本波 K1-E
  sync-iterable 真回归（watchdog 形状收紧），已随波修复；3× D4
  裸色名为环境性 pre-existing。甄别方法论缺陷记录在案（对照跑须在
  wave 代码上隔离跑失败文件）。

## v0.1.79

W-C 小件清尾波（基线 v0.1.78；f4 工单
`docs/2026-10-23-p0-wave-0179-ticket.md`；用户 2026-10-23 持续授权
「已规划版本自动完成」触发，工单 §0 活码重核 @ 569aed7 含 D-3/D-5
已落地勘误 + §5 审视记录无报裁项）。
**波性质 = 20 项登记池清尾**：11 新做 + 2 核验探针 + 2 已落地核销
（D-3/D-5 勘误转 gate 恒等锚）+ 5 排除维持登记；判别单测
`tests/unit/wave0179-*.test.ts` 4 文件锁行为面。

### #20 + F-4（修复合并 2 件）

- MCP 归一空名 guard：`normalizeNameForMCP` 三副本（mcpRuleNames /
  engine tools/mcp / tui normalization）各加折叠后空串 guard——
  `'...'` 回落折叠前值 `___`，与 0.1.78 前（A3-2 通用化前）旧行为
  逐字一致；非空名行为不变。附权限面语义锁。
- F-4 `APIError` 双族合并：`tui/types/atlas.ts` 重复类删，归一
  `modelprovider/types.ts` 一处 + re-export，跨模块 instanceof 风险消除。

### C 簇工具执行层 4 件（CC 对齐）

- C4-3 长工具进度心跳：长工具调用周期「进行中」信号（渲染层）。
- C5-3 MCP 慢调用自动转后台：MCP 工具调用超 2 分钟自动转后台继续。
- C5-4 MCP 能力发现退避：`mcpConnectionManager` capabilities 失败
  重试退避。
- C6-2 memory 容量预警：memory index 接近/超读限时预警 + 提示压实。

### C8 hook 事件 3 件（扩既有事件枚举）

- C8-2 `DirectoryAdded`：`/add-dir` 与 SDK register_repo_root 后置钩子
  （含安全审 MEDIUM 修复）。
- C8-3 `MessageDisplay` 新 hook 事件。
- C8-5 `terminalSequence` + PostToolUse `continueOnBlock`（拒绝回喂后
  继续；hook 显式声明才继续，默认拒绝不变，fail-closed 不破）。

### C9 横切 2 件（卷 3 §5 裁定先行件）

- C9-2 `--restricted` / env `ATLAS_RESTRICTED`：剥离命令运行类内置
  工具 + WebFetch，保留 cwd 文件工具，拒 bypassPermissions，忽略
  user/project/local settings。
- C9-5 `skillOverrides` settings key：三档 `off` / `user-invocable-only` /
  `name-only`（CC 2.1.129 对齐），双拷贝 schema（engine + tui settings
  类型源）+ 纯解析面 `resolveSkillOverrides`（非法值宽容降级 off）；
  消费缝登记不接线（数据契约先行）。

### 核验与勘误

- C4-5 / C10-6 活探针核验（e2e gate ⑤ 登记）：/clear 后 /rewind
  MessageSelector 未开 = 不可恢复；回合中 /permissions 可开浮现面
  登记——维持登记不判红。
- D-3 / D-5 勘误：已 0.1.69 块 D 落地（commit c6bf008 / 4e6b4e0），
  本波不重做，gate 恒等核验锚关账。

## v0.1.78

W-A F-2 一方残面清波（基线 v0.1.77；f4 工单
`docs/2026-10-20-p0-wave-0178-ticket.md`；用户 2026-10-20「开始」触发，
工单 §0 活码重核 @ eccefe7 + §5 审视记录无报裁项）。
**波性质 = 去 1P（Anthropic）残面清波**：src 15 文件 281+/101−，判别单测
`tests/unit/wave0178-deant-closure.test.ts` 锁行为面 + A3-1 恒等锚在场。

### A1 明切 4 件（活码删面）

- `metadata.ts`：`getExtraBodyParams` 签名收窄零参 + `anthropic_beta`
  头合并块删（1P wire 概念，OpenAI 协议下休眠）。
- `withRetry.ts`：`anthropic-ratelimit-unified-reset` 头读特判支删
  （`getRateLimitResetDelayMs` 唯一调用点核后删），429 回标准退避零行为。
- `coreSchemas.ts`：Rate limit 描述串去 claude.ai subscription 措辞。
- `outputsScanner.ts`：`EnvironmentKind` 字面 `'anthropic_cloud'→'cloud'`
  （仓内零写入方，休眠改名）。

### A2 去味 3 件（改名 + 注释）

- `providers.ts`：`isFirstPartyGatewayUrl → isDefaultGateway`
  （纯改名去味，逻辑保持 `!OPENAI_BASE_URL`）；3 活消费者同步
  （commands.ts / toolSearch.ts / api.ts）。
- `status.tsx`：`buildAPIProviderProperties` 内 `anthropicBaseUrl` 变量
  → `baseUrl`。
- engine 2 内联注释去味（skill/commands.ts + toolSearchGate.ts 头注 ⑦/②）。

### A3-2 MCP 名归一通用化 + claudeai scope 死码删（4 件）

- `normalizeNameForMCP` 三副本（engine/tools/mcp.ts + mcp/normalization.ts
  + permissions/mcpRuleNames.ts）删 `CLAUDEAI_SERVER_PREFIX` 条件支：
  下划线折叠 + 去首尾对**全部** server 名生效（用户裁定「功能不丢更中性」）。
- `mcp/utils.ts` claudeai scope 三支删（describeMcpConfigFilePath /
  getScopeLabel / getMcpServerScopeFromToolName fallback）：
  claudeaiPromise 恒空（org-config 端点不存在）+ 函数零消费者 = 全死码。

### A3-1 官方市场簇不动（用户裁定「带」恒等锚）

- `officialMarketplaceGcs.ts` 的 `downloads.claude.ai` +
  `claude-plugins-official` 面（~17 文件）零扰动 = 恒等锚判据。

### 已知边界（W-C 0.1.79 池第 20 件候补，f4 裁定非本波红项）

- MCP 名归一空串边界：纯标点 server 名（`'...'` 等）归一空串
  → `mcp____` 前缀交叉匹配（同配置作者同信任域，非越权）；修面 =
  三副本 1 行 guard + 判别断言，归 0.1.79。

## v0.1.77

归整收官波——P-1~P-7 架构终态验收核波（归整波切片③，基线 v0.1.76；f4 工单
`docs/2026-10-18-p0-wave-0177-ticket.md`）。
**波性质 = test-only 固化波**（src diff 空 = 零行为变更）：唯一落盘面 = 新文件
`tests/unit/arch-reorg-closure-0177.test.ts`（G-1~G-7 七断言族，15 测试 /
56 断言，对应五域 engine / modelprovider / memory / sandbox / executor 的
P-1~P-7）。本波后主链 0.1.55–0.1.77 收口 = v3 架构规划 Phase 5 归整收官。

### G-1~G-7 断言族（P-1~P-7 验收核）

- **G-1 门面唯一（P-1）**：五域门面文件 5/5 在场；非域代码 → 域深文件
  import = 0（目录 / index import = 门面 = 合法）。
- **G-2 依赖方向（P-2）**：五域 → `src/tui` / `src/cli` import = 0
  （依赖方向单向）。
- **G-3 组合根唯一（P-3）**：跨域装配调用点文件全集 = 5 文件闭集
  （`atlascode/compose.ts` / `tui/factory.ts` / `cli/hooksWiring.ts` /
  `tui/contextHostWiring.ts` / `tui/main.tsx`）+ 各文件窄窗口 scope 断言 +
  运行时单实例不变式（`getCoreDependencies` 连调 toBe →
  `resetCoreDependencies` → toNotBe，env 快照/复原）。
- **G-4 五域契约单向子集（P-4）**：required（基线日 6ca23aa 全量 export
  名，字面冻结 936/99/52/48/43 名）⊆ actual——删除 / 改名 = 红，
  新增 = 绿。
- **G-5 旧路径清零（P-5）**：`sandbox-adapter` / `runCannCommand`
  非注释活码行 = 0。
- **G-6 换实现接缝（P-6）**：5 组 required 接缝集整仓定义行在场
  （modelprovider = {setModelProviderForTesting, setEndpointConfigSource} /
  memory = {setSessionMemoryPort} / sandbox = {setExecutorSandboxPort} /
  executor = {setTaskOutputPort} / engine = {setCompactPorts,
  setReactiveCompactPort}）。
- **G-7 五域直测在场（P-7）**：5 锚测试文件（engine-coordinator /
  modelprovider-llm-timeout-retry / memory-fs-store / sandbox-manager /
  executor-config）+ 计数下限（engine 95 / modelprovider 10 / memory 6 /
  sandbox 5 / executor 7，只涨不缩）。

### 口径定案（工单裁定项④：以 Main 实测为准，f4 核示全采）

- G-3a 闭集 3→5 文件：+ `tui/contextHostWiring.ts`（D-2a S8 M5 切端，
  engine context 簇宿主侧端口接线窄窗口，文件头注自登记）+ `tui/main.tsx`
  （#203 ModelSetup 首启引导 eager `setEndpointConfigSource` 注册）；
  factory 窄窗口 scope 扩含 `setEndpointConfigSource`（组合根注册注入
  窗口 R5）。
- G-7 下限 = Main 实测锚（memory 7→6、sandbox 7→5、executor 8→7；
  engine 95 / modelprovider 10 与工单一致）。
- G-3a 排除规则：错误信息字符串字面量（port 文件「…须先 setX()…」提示
  串）、定义行、import/export 行不计调用点；`setMockPort` = APP-local
  静态（AscendExecutor mock 端口）不计。

## v0.1.76

归整切片② per-server oauth 块级 scope-gating 波（归整波切片②，基线
v0.1.75；f4 工单 `docs/2026-10-18-p0-wave-0176-ticket.md`）。
**波性质 = 0.1.74 登记残项 per-server oauth 块 scope-gating 闭环**（de-ant
登记面本波后清零：C-2a 0.1.73 / C-2b 0.1.75 / C-2c 0.1.73 / C-3e 0.1.74 /
切片② 0.1.76 全销项，仅前向缝 ⑭ #200 域换 gateway 项保留）。

**信任单元 = per-server `oauth` 块整体**（clientId / callbackPort /
authServerMetadataUrl / clientMetadataUrl / xaa）——单字段门控 = 半门控
假安全（0.1.74 4th-review 裁拒）。门控时全字段同缺席（不劈裂守卫构造性
成立）；无 oauth 块 / trusted scope / allowlist 在场 = 零扰动恒等。

### S-1 · 块级门控（合并面 choke point + 消费入口门禁）

- 新 `src/tui/services/mcp/oauthScopeGate.ts`（纯谓词 + 合并面整块剥离
  `applyMcpOauthScopeGate` + `oauthGated` 运行时标记 + 可行动错误文案）。
- **scope 裁定**：untrusted = `project`（repo 提交值）+ 插件提供
  （`dynamic` + pluginSource 在场）；trusted = `user` / `local` /
  `enterprise` + 操作者 `--mcp-config` 面（`dynamic` 无 pluginSource）→
  恒通过（零变更恒等锚）。
- 合并面接线：`config.ts` `addScopeToServers`（全 file-scope 附着面）+
  `getMcpConfigs` 尾循环（插件面兜底，幂等）；`auth.ts`
  `performMCPOAuthFlow` 函数顶门控 throw——不发起 oauth 流，可行动错误
  「oauth 块为 untrusted scope，操作者 allowlist 后启用」自动经
  McpAuthTool catch / MCPRemoteServerMenu setError 显形。

### S-2 · 操作者 allowlist（env 控制面，settings 源不可种）

- env `ATLAS_MCP_OAUTH_TRUSTED_SERVERS`（逗号分隔 server 名，trim +
  case-insensitive，对齐 0.1.74 CWE-178 Windows env 语义先例）。
- `managedEnv.ts` 新增 `withoutMcpOauthTrustedServersVars` 挂
  `filterSettingsEnv` 链（settings.env 任何 scope 均不可种值；仅真
  环境 shell/CI 计数）——对齐 0.1.74 `withoutMcpOauthCimdVars` 剥离纪律。

### S-3 · 显示面三处（门控态显形；trusted 面显示零变更；命令面零新增）

- `/mcp` CLI 面 oauth 行门控支（sse/http 双支）；TUI 状态行
  （MCPSettings prepareServers 数据面 + MCPListPanel 状态行 +
  MCPRemoteServerMenu auth 行门控支）；McpAuthTool 提前返可行动错误。
  命令面恒等（cmd 32 不新增 slash 命令）。

### S-4 · 判别单测 7 族

- 新 `tests/unit/mcp-oauth-scope-gating-0176.test.ts`：G-1 untrusted
  块门控红→绿（基线 import 失败实证）/ G-2 allowlist 放行 / G-3 trusted
  恒等锚 / G-4 单字段不劈裂守卫 / G-5 settings 种值不计数 + env
  case-insensitive / G-6 无 oauth 块 + sse/http/ws 通用面零回归 /
  G-7 0.1.74 四硬化面零回归（CIMD env getter 优先级链 + https 验真 +
  日志描述子 + case-insensitive 剥离）。0174 组合锁 re-anchor 1 处
  （filterSettingsEnv 链插入剥离层，语义不变）。

**恒等锚（零扰动）**：generic MCP 车道（sse/http/ws + per-server oauth +
用户级代理）/ 0.1.74 四硬化面 / 全量 CI 4489 测试（347 文件）0 fail。

## v0.1.75

归整切片① C-2b sessionIngress 1P 远端 session 车道整裁波（归整波
切片①，基线 v0.1.74；f4 规划 `docs/2026-10-18-p0-reorg-slice-plan.md`
§切片①，前置先删后整）。
**波性质 = de-ant 残项 C-2b 唯一剩余实质大裁剪**（§8.74.29 1P 簇裁 #200
登记残项）：1P 远端 session 车道（sessionIngress 写入/水合支 + 1P 远端
认证支 + 各消费文件 1P-remote 分支）整裁——车道双文件整删 + CCR v2
internalEvent 读写面 + persistToRemote/hydrate 族 + clientType 'remote'
死判定支（ingress token 两 env 无写入方恒死）+ attribution 1P 支 +
product.ts 远端 URL 族（base/staging/local + 判定/构造）+ AgentTool
`remote_launched` 零生产方面。C-2c（getOauthProfile）0.1.73 已裁不重复
（裁定⑤）。
**恒等锚（零扰动）**：local session 存储（Project 类 + insertMessageChain
+ flushSessionStorage）/ generic MCP 车道（sse/http/ws + per-server oauth
+ 用户级代理）/ generic OAuth FD 车道（authFileDescriptor 双函数，仅裁
1P 专属 CCR_SESSION_INGRESS_TOKEN_PATH 常量）/ attribution local 面 /
P3 远程控制面（agentSdkTypes RemoteControlHandle）/ constants/oauth
0.1.73 中性化值。

### C-2b · 1P 远端 session 车道整裁（18 文件 +190/−1112）

- 车道文件整删：`sessionIngress.ts`（appendSessionLog/getSessionLogs/
  getTeleportEvents/clearSession/clearAllSessions）+ `sessionIngressAuth.ts`
  （getSessionIngressAuthToken/getSessionIngressAuthHeaders/
  updateSessionIngressAuthToken）。
- `sessionStorage.ts`：CCR v2 internalEvent writer/reader 面 +
  REMOTE_FLUSH_INTERVAL_MS + persistToRemote + hydrateRemoteSession/
  hydrateFromCCRv2InternalEvents + 相关类字段/imports 整裁（local 写面
  恒等）。
- `mcp/client.ts`：ws/http 分支 1P ingress token 注入 + hasOAuthTokens
  覆写判定整裁（generic 车道零扰动）。
- `main.tsx`/`dispatch.ts`：clientType 'remote' 判定支整裁（两 ingress
  env 无写入方恒死）+ previewFormat 常量化 + 头注改写。
- `attribution.ts`：两处 `getClientType() === 'remote'` 1P 支整裁
  （getAttributionTexts/getEnhancedPRAttribution 回落 local 行为）。
- `product.ts`：仅留 PRODUCT_URL，远端 URL 族整裁。
- `bootstrapState.ts` 1P token stub / `caches.ts` clearAllSessions /
  `MCPSettings.tsx` hasSessionAuth / `AgentTool.ts`·`UI.tsx`
  RemoteLaunchedOutput·remote_launched 面整裁。
- 头注/注释含 1P 针脚处改写（engine project.ts⑤ / record.ts /
  structuredIO / main.tsx / dispatch.ts，判据面=活码纪律）。

### 判别单测

`tests/unit/de-ant-closure-0175.test.ts`（14 件）：缺席族（车道双文件
缺席 + src/ 全树 1P 车道符号/1P 专属 env/远端 URL 族 0 处）+ 恒等锚族
（local/generic 面在场字节级锁），改前 RED（6/8）→改后 14/14 GREEN。

### 四件套 / CI（0.1.74 gate 同口径）

tsc 0 / eslint 0e0w / build cli.js 17.87MB / CI=1 bun test --isolate
346 文件 4460 pass 0 fail。

## v0.1.74

MCP 远端车道通用化收口波（C-3e 销项，基线 v0.1.73；工单
`docs/2026-10-18-mcp-remote-wave-0174-ticket.md`）。
**波性质 = 两条 1P 死车道整裁 + 1 个通用配置字段并入**：1P
hosted-connector（claudeai-proxy）连接/显示/守卫车道（token 车道 0.1.72
清零 + 代理基址 0.1.73 中性化双死）+ CIMD 常量（MCP_CLIENT_METADATA_URL）
整裁；per-server `oauth.clientMetadataUrl`（https-only）并入，getter 优先级
env `MCP_OAUTH_CLIENT_METADATA_URL`（部署/operator 控制）→ per-server →
undefined（SDK DCR 兜底；安全裁定顺序：CIMD URL 承载 OAuth 客户端身份，
repo 提交面 per-server 值不得压过部署级 env 控制）。**2nd-review 安全硬化
（同波闭环）**：CIMD env = 真环境（shell/CI）部署专用——从一切 settings
源 env 剥离（managedEnv 新 `withoutMcpOauthCimdVars` 过滤，repo 提交的
project-scope settings.env 不可种值，剥离 case-insensitive 键匹配
（CWE-178：Windows process.env 大小写不敏感语义锁步，异大小写变体
不可存活））+ getter 值 https-验真（非 URL / 非 https 忽略）；engine
车道双免疫（S-3a 级联排除 project/local + 无 CIMD 消费点）零改动。
4th-review 观测卫生：getter CIMD URL 日志只记不可逆描述子
（host+path，userinfo/query 剥除；防秘密泄露 / 日志注入）；per-server
oauth 块 scope-gating 维持登记（f4 评估项，单字段门控被拒 = 信任单元
不劈裂）。
**通用远端 MCP 面（sse/http/ws + url + headers + headersHelper + per-server
oauth）零扰动恒等**，远端 MCP 与 LLM gateway 完全解耦（用户级
HTTPS_PROXY 代理支持保留 = 通用能力）。de-ant 前向缝 ⑭ #200「MCP proxy」
子项本波注销。

### D-1 · 1P hosted-connector（claudeai-proxy）全车道删除

- 型面：`McpClaudeAIProxyServerConfigSchema` + 型导出 + union 成员删除
  （union = 7 型 stdio/sse/sse-ide/ws-ide/http/ws/sdk）；SDK 状态 schema
  同步裁；死 `ClaudeAIServerInfo` stub（all-local-types）删。
- 连接车道：connect 分发型面 1P 支删 + `createClaudeAiProxyFetch` 整删；
  远端 auth 失败处理 / 401 session-expired / cached-needs-auth / 连接关闭
  判别 = sse/http 面。
- TUI 面：MCPSettings 型分支删（sse/http/stdio 级联恒等重锚）+ defaultTab
  常量化；MCPRemoteServerMenu 早退守卫/auth 菜单门删（纯通用远端面）；
  MCPListPanel / useMcpConnectivityStatus claude.ai 分流常量折叠；
  ManagePlugins 详情/工具视图 1P 支删 + catch-all 重锚通用 http 形。
- 插件/CLI 面：mcpPluginIntegration switch 裁型 case；raw 残留记录同落
  逐字不动支（行为保真）。

### D-2 · CIMD 常量删除

- `MCP_CLIENT_METADATA_URL` 整删；`OauthConfig` 现仅 1P REST 基址 +
  web origin 双字段（0.1.73 中性化 undefined）。

### D-3 · per-server `oauth.clientMetadataUrl` 字段并入

- `McpOAuthConfigSchema` 加 `clientMetadataUrl`（`https://`-only url，与
  authServerMetadataUrl 同纪律）；`/mcp` OAuth 行展示支（sse+http 双支
  `client_metadata_url` 行）。

### 验收

- 判别单测 `mcp-remote-closure-0174`（源级锁：1P 型面/常量/车道函数 0 处 +
  clientMetadataUrl 在场 + 通用远端面恒等锚）+ 0173 C-2a 重锚；四件套绿（gate 终态 d8301a6：4446 pass / 0 fail / 345 文件；
  tsc 0 / eslint src 0e0w / build cli.js 17886619B）。

## v0.1.73

大 de-ant 收口波（P0 轨，基线 v0.1.72；工单 `docs/2026-10-15-p0-wave-0173-ticket.md`）。
**波性质 = de-ant 主线彻底收口**：dist 内 `api.anthropic.com` / `claude.ai` /
`mcp-proxy.anthropic.com` 活 URL 字面 + claude 品牌串/模型子串判定面清零（C-3e MCP
远端车道登记项除外），**国产面行为零变更**（IFF 面 wire 惰性 + 删支恒等锚 = 恒等），
命令面零变更（/help 55 + cmd 33 恒等）。de-ant 主线（0.1.70 H-1 + 0.1.72 C-1
keychain 清零）在此达成 dist 侧终态。

### C-2a · constants/oauth.ts 三活 1P anthropic/claude URL 基址字面中性化（方案 A）

- `BASE_API_URL` / `CLAUDE_AI_ORIGIN` / `MCP_PROXY_URL` 值改 `undefined`
  （`string | undefined`），`MCP_CLIENT_METADATA_URL` 值改 `undefined`；消费点
  `apiPreconnect` / `preflightChecks` 兜底改「env 缺（`OPENAI_BASE_URL` /
  `ATLAS_API_BASE_URL` 未设）= 跳过 preconnect / preflight 判 failed 附配置提示」。
  env 已设面 preconnect/preflight **行为恒等**（恒等锚）。

### C-2c · getOauthProfile.ts 删除（1P OAuth profile 端点车道国产面不可达，核验后裁）

- 删 `src/tui/services/oauth/getOauthProfile.ts` 死文件 + `auth.ts` import 面；
  `validateForceLoginOrg` 死尾（profile fetch + org 比对 + isEnvVarToken 分支）改
  fail-open `return { valid: true }`（经 `!isAnthropicAuthEnabled()` 国产面早返守卫 +
  `getOAuthTokens()` 非空守卫后无活 profile 验真面）。**非 OAuth token 面零扰动**
  （恒等锚）。

### C-3a · tui/utils/betas.ts 三模型能力门 claude 代际子串判定族删支

- `modelSupportsISP` / `modelSupportsContextManagement` → 恒 `true`，
  `modelSupportsStructuredOutputs` → 恒 `false`（原 `claude-3-` / `claude-sonnet-4-*`
  / `claude-opus-4-*` / `claude-haiku-4-5` 子串判定支全删）。**国产面（Qwen38/glm/
  deepseek via IFF）逐门恒等**（旧 1P 老代际子串恒不命中 = 现国产面行为，恒等锚）。

### C-3b · 两 pdfUtils.ts 1P 老 Haiku poppler 回退子串删支

- `src/tui/utils/pdfUtils.ts` + `src/engine/tools/files/pdfUtils.ts` 两处
  `!model.includes('claude-3-haiku')` 删支 → `isPDFSupported()` 恒 `true`
  （**国产面恒不命中该子串 = PDF 块面恒支持**，恒等锚，行为零变更）。

### C-3c · constants/betas.ts 品牌串值族中性化（atlas 品牌）

- 两副本（`tui/constants/betas.ts` 活副本 + `modelprovider/constants.ts` 死副本，零
  import）`ATLAS_20250219_BETA_HEADER` 值族 `claude-code-20250219` →
  `atlas-code-20250219`（BR-8 无字面 `+` 品牌纪律）。**IFF 面（OpenAI 协议）wire 惰性**
  （1P beta 头无消费）= 零行为变更（恒等锚）。

### 登记不入境（0.1.74+，token 面不判红，防误伤）

- C-2b `sessionIngress` 1P 远端 session 车道（9 消费文件，整裁非收口波）
- C-2c 可达 OAuth 车道残
- C-3e MCP 远端车道（`mcp-proxy.anthropic.com` + CIMD URL = 域换前向缝 ⑭ #200 随 gateway）

### 判别单测 · de-ant-closure-0173（源级字符串锁，12 断言）+ sc3-pure 重锚

anthropic URL 字面 + claude 子串判定族 + 1P 品牌串**缺席** + `atlas-code-20250219`
在场 + 恒等锚（ISP/CM 恒 true / SO 恒 false / isPDFSupported 恒 true / oauth 基址
undefined）；修前（基线 f854828）红 → 修后全绿。重新引入任一 anthropic/claude 字面
= 立即 RED（de-ant 回归守卫）。

gate：**r-20261015-gate-073 GATE-PASS**（判据 ①–⑤ 全绿，无修波：① 判别单测 30/0·66expect
↔ 基线 1/11 红→绿；② 四件套 tsc0 / eslint 0e0w / build cli.js 17890440B / CI 4431·0·344·12402expect；
③ P0a PASS RELEASABLE（P0-1792061684660-ynfs，S-A soft×2 非门禁）；④ A4F 6 探针 + cmd 32/32 +
/help 55 恒等（SC-20261015-190313-ce7/3il）；⑤ 前波探针族 10/10 + 新活探针 de-ant 残链终核
4/4〔P-DF1 dist api.anthropic.com=0 / claude-code-20250219=0 / atlas 锚=1 / src mcp-proxy=0
+ P-DF3 H-1 场景 IFF 往返零 anthropic + P-DF4 三模型能力门恒等；P-DF2 登记面不判红〕+ 前 17 波
token 118/0 零回归（072→073：api.anthropic.com 1→0 / mcp-proxy 1→0 / 品牌串 1→0 / 锚 0→1）+
loop-rob 全绿）。SRI 留档见 Main 自报（D-8 四值）。

## v0.1.72

de-ant 收尾波（P0 轨，基线 v0.1.71；工单 `docs/2026-10-15-p0-wave-0172-ticket.md`）。
**波性质 = de-ant 第二断根**（`auth.ts` keychain 函数族清零，收口 0.1.70 H-1 + 0.1.71
块 C 登记的 de-ant 收尾）。**darwin 行为变更**（macOS 用户 keychain-stored key 不再
读/写/移除；非 darwin/Linux 行为零变更 = 恒等锚）。命令面零变更（/help 55 + cmd 33 恒等）。

### 块 C-1 · keychain 函数族清零（403 根因链第二断根，唯一落码件）

- **C-1a · getApiKeyFromConfigOrMacOSKeychain 删 darwin keychain 读支**
  （`src/tui/utils/auth.ts`）：darwin 面 keychain 读支 + keychainPrefetch prefetch
  消费已清零；`config.primaryApiKey` 为唯一 key 源（恒等锚：非 darwin 行为零变更；
  darwin 面 = de-ant 预期行为变更）。
- **C-1b · saveApiKey / removeApiKey 删 keychain 写·移除支**：keychain 写支 +
  `maybeRemoveApiKeyFromMacOSKeychain` 调用已清零；config-file 为唯一持久化面
  （`primaryApiKey: apiKey` / `primaryApiKey: undefined`，恒等锚）。
- **C-1c · keychainPrefetch 死文件清理**：`keychainPrefetch.ts`（no-op stub，零活
  消费，main.tsx 用本地 no-op stub 非 import）删除 + auth.ts import 面清零 +
  `authPortable.ts` 死函数 `maybeRemoveApiKeyFromMacOSKeychainThrows` 删除。
  `macOsKeychainHelpers.ts` / `macOsKeychainStorage.ts` = MCP/通用 secureStorage
  活消费（OOS）保留（勘误工单 §0：macOsKeychainHelpers 非死文件）。
- **C-1d · source 枚举收敛**：`'/login managed key'` 现仅由 config 路径产出
  （keychain 源摘除）；`OPENAI_API_KEY` / `apiKeyHelper` 源零扰动（恒等锚）。

### 块 C-2 / C-3 · 登记核验（零码，不入境）

- **C-2 · 双断根在册**：settings-adapter `getGlobalApiKey` 恒 undefined（0.1.70 H-1
  第一断根仍在）+ 本波 C-1 断 keychain 函数族（第二断根）= 403 根因链双断根达成。
  `constants/oauth.ts` `BASE_API_URL` 4 消费点 + `ATLAS_20250219_BETA_HEADER` =
  登记不删（0.1.73+ 大 de-ant 裁定）。
- **C-3 · 1P 判定基线（OOS）**：`betas.ts`/`capabilities.ts`/`pdfUtils.ts`
  anthropic 模型子串判 = 1P 能力门（国产替代 IFF 面 OOS），登记不动码。

### 判别单测 · de-ant-keychain-closure-0172（源级锁，11 断言）

anthropic keychain 读/写/移除支 + 死文件 + prefetch 消费 + keychain 子进程字面 @
`auth.ts`/`authPortable.ts` 全缺席 + config 恒等锚 + source 枚举四元零扰动 + C-2
双断根核验。C-1c 判据面重定界：OOS 通用 secureStorage 字面保留，de-ant judge 面 =
anthropic keychain 路径缺席（非 build 零字面）。

gate：**r-20261015-gate-072 GATE-PASS**（判据 6 项一次全绿，无修波：① 判别单测
11 pass/0 fail·46expect ↔ 基线 6b46ed6 4/7 → 7 条 anthropic keychain 缺席断言
红→绿；② 四件套 tsc0 / eslint0 / build cli.js 17892897B / CI 4419·0·343·12368expect；
③ P0a PASS RELEASABLE（hardFail=0）；④ A4F 6/6 + cmd 32/32 + /help 55 恒等；
⑤ 前 16 波 token 110/0 零回归 + 新活探针 de-ant 残链缺席 3/3 + loop-rob R1/R3 全绿；
⑥ 生产 lane 待收口）。SRI 留档见 gate 报告回填区 + Main 自报（D-8 四值）。

## v0.1.71

用户 2026-10-15 双主诉插入波（P0 轨，基线 v0.1.70；工单
`docs/2026-10-15-p0-wave-0171-ticket.md`）。**波性质 = 行为变更**（块 A
错误契约变更 + 块 B 新增版本检查新网络面）+ 修波 r2（D-1 execa 10 选项名
真产品缺陷根修）。命令面零变更（/help 55 + cmd 32 恒等，gate r3 实证）。

### 块 A ·「所有模型额度没有了，但提示有问题」（3 件）

- **A-1 · 池轮询全败聚合**（`src/modelprovider/modelprovider.ts`）：
  `chat()`（非流式）/ `chatWithDelta()`（流式）双路径——池内 ref 全耗尽
  （含重试）后不再逐 ref 裸抛原始错误对象，改抛聚合
  `ModelPoolExhaustedError {role, failures: [{ref, code, raw?}]}`；
  `.message` = 「All N model(s) in pool for role 'X' failed: - ref: code
  / Fix: Check provider credentials/quota...」可行动提示。原始错误文案
  隔离在 `failures[i].raw`（不进 `.message`）；分类/退避/重试语义
  （`shouldRetryModelError` / C4-2 退避时序）不变；池未耗尽面零行为。
- **A-2 · 403 配额子型**（`modelErrors.ts` 单一事实源）：
  `classifyRefFailure` 标签面——403 + 配额签名（quota/limit/insufficient
  族）→ `quota_exhausted`；其余 401/403 → `auth_error`；unknown ref →
  `unknown_reference`；有 status → `api_error_<status>`；余 → `error`。
  `isQuotaExhaustedMessage('Forbidden') = false`（泛 403 ≠ 配额，核销锚）。
- **A-3 · TUI 403/配额提示行 + 恢复面**（`src/tui/services/api/apiErrors.ts`
  两支）：用户可见错误面给方向不给 mood——配额族提示「额度/配额已用尽，
  恢复面 = 切模型（/model）或换 key」；凭据族提示「检查 API key/凭据」。
  恢复面走既有命令，**不新增 slash 命令**。

### 块 B ·「自动升级的功能依然没有实现」（3 件）

- **B-1 · 版本检查**（`src/tui/utils/updateCheck.ts` 纯核心）：当前版本 vs
  npm latest（`npm view @atlasharness/atlascode version --registry
  https://registry.npmjs.org`；registry 恒 npmjs = 0.1.43 npmmirror CN
  只读坑固化）+ **24h 磁盘缓存** `~/.atlas/update-check.json` + 5s 有界
  超时 + **检查失败静默**（永不阻塞 session，失败面写负缓存免反复打网）
  + `ATLAS_UPDATE_CHECK` env 覆盖 registry（gate/沙箱可测面）。新版 →
  StatusLine 行末 nudge「新版本 X 可用（当前 Y）」（缺席不留分隔符残余）。
- **B-2 · 升级命令行（提示模式，默认）**：nudge 携带可复制命令
  `npm install -g @atlasharness/atlascode --registry https://registry.npmjs.org`
  （registry 段必在场，字符串级判别锚）。
- **B-3 · opt-in 自动升级（零默认行为）**：`ATLAS_AUTO_UPDATE=1`（env）或
  `settings.autoUpdate === true` → 才后台自动装；**默认（均未设）= 仅
  提示**（恒等锚，零自动自更新）。

### 修波 r2 · execa 10 选项名根修（gate r2 活探针定因，D-1/D-2）

- **D-1**：execa 10.0.1（lockfile 钉定）把 `signal` 选项更名
  `cancelSignal`——旧名连 `undefined` 值（键恒在场）都触发 execa 同步
  TypeError（不 spawn）→ wrapper 全调用点静默 code=1（块 B 版本检查
  100% 死面）。3 调用点全切：`execFileNoThrow.ts` wrapper（恒传）+
  `AscendExecutor`×2（条件传参，`as any` 遮蔽 tsc 面）；node
  `child_process` 两副本是正确选项名，未动。
- **D-2**：`resolveLatestVersion` fetch 段无 try/catch（负缓存设计未
  落地）→ fetch 层抛异常面整函数 reject、缓存恒不写。修 = try/catch →
  `latest=null` 负缓存 + 静默（与 fetch 返 null 面同形）。
- **D-3（盲区登记，无码修）**：tsc 类型面/单测 fake 注入/CI 三重绿 ≠
  运行安全（execa 10 类型/运行 desync，真 execa 路径零覆盖）→ 新增
  源级锁单测 `execa-cancelsignal-0171.test.ts`（3 调用点选项名字符串
  锁，零 spawn）+ 负缓存 2 判别单测；真链活验 = gate 探针 (b) 无预缓存
  4/4（r3 实证 nudge「新版本 99.9.9 可用（当前 0.1.70）」显形 + 零
  自动动作 = B-1/B-2 活链恢复）。

gate：r1 GATE-OPEN（3 存量断言断言 A-1 前 raw 抛契约 → 修波
`ea3ec50` 同步新契约）→ r2 GATE-OPEN（活探针 (b) 抓出 D-1 真产品缺陷
→ 修波 `bb6426d`）→ **r3 GATE-PASS**（四件套 + CI 4408·0·342 /
判别 61/0 / P0a / A4F + cmd 32 + /help 55 / 前波探针族 8 件 + (a)(b) +
loop-rob R1/R3 全绿；唯一红面 = 探针侧 harness I2 表达式缺陷，勘误
复验全场景 I2=true，非产品面）。

## v0.1.70

块 G composing token 回归 + 块 H de-ant fallback 根除波（基线 v0.1.69；工单
`docs/2026-10-14-p0-wave-0170-ticket.md`）。**波性质 = 行为变更**（逆转
§8.74.2 裁定：composing 面激活 per-token 事件流 + anthropic 全局 apiKey
回落链断链）。零回归约束 =「onStreamDelta 未传面恒等 + emit 未注入面恒等
+ settings 池充足面精确同值 + 前 14 波探针零回归」。6 件：

- **G-1 · chat 增 onStreamDelta 流式槽**（modelprovider）：
  - `chat()` args 增 `onStreamDelta?: (delta: StreamDelta) => void`；未传
    = 非流式路径原样（恒等锚）
  - 传入 → 私有 `chatWithDelta()` 复用 `streamOneAttempt`（per-token 单一
    事实源），逐 delta 同步回调；错误契约 = 抛原始错误（retryBackoff
    语义不变）；C4-1 partial interrupted 面 = 该轮已产内容
  - `StreamDelta` = 4 事件子集（text_delta / tool_use_start /
    tool_use_delta / tool_use_end，types.ts），index.ts 扩导出
- **G-2 · AgentLoopEvent 增 stream_delta 型 + queryOneRound 透传**（engine）：
  - 联合增 `{ type: 'stream_delta'; delta: StreamDelta }`（瞬态进度事件，
    零持久化）；queryOneRound chatArgs 经 deps.emit 透传
  - H6 登记：发射点 = queryAgentLoop 驱动层；单轮直调面 = 仅 stream_delta
- **G-3 · loopEvents 转发 stream_delta**（tui）：emit 回调 stream_delta 支
  入 pending 队列（同步观察者契约保持，React-free 红线不动）
- **G-4 · TUI handleMessageFromStream stream_delta 分支**（composing 显形）：
  - text_delta → `onSetStreamMode('responding')` + onUpdateLength 累加 +
    onStreamingText 渐进追加；tool delta 零副作用
  - 死代码激活链：spinnerGates SHOW_TOKENS_AFTER_MS=5000 +
    totalTokens = Math.round(len/4) + showTokens 值门全激活——用户主诉
    「composing 只有箭头没有 token」根修（gate PTY 探针「1 tokens」在场
    活验收）
- **H-1 · 全局 apiKey anthropic 回落断链**（de-ant 根除，用户裁定
  「fallback ant 模型彻底删除掉，fallback settings 模型轮询，走
  modelProvider openai 路径」）：
  - autocompact 403 "not enough quota to pre-consume" 根因链 = per-role
    apiKey 缺失 → getGlobalApiKey → macOS keychain anthropic claude.ai
    OAuth token → api.anthropic.com 403——**断链**
  - roles.ts getRoleConfig 删全局回落（THREE SOURCES → TWO SOURCES：
    env per-role → settings per-role）；缺失 = undefined 显形，由 chat 面
    resolveModel(ref).apiKey（settings providers 表）兜底 = 纯
    settings.json 链
  - tui settings-adapter getGlobalApiKey 恒 undefined（keychain import
    清零）；atlascode 组合根 env 静态键车道（OPENAI_AUTH_TOKEN ??
    OPENAI_API_KEY）不动
  - 0.1.71 收尾面：auth.ts 残留 + OAuth 流程面全清
- **H-2 · fallback settings 池轮询核验 + de-ant 守卫注释**（零行为变更）：
  - getRoleModels normalizeRef 纯 settings providers 表前缀查，零
    anthropic default provider 注入；D-3 摘要 fallback = small 池头
    （池轮询 = 0.1.71 候选非本波）

判别单测 25 件（stream-delta 3 文件 18 件 + de-ant-apikey-fallback 7 件，
82 expect）；gate 双面活探针 tui-gh-0170 13/13 + PTY 3/3（composing token
显形 + anthropic 403 缺席）+ 前 14 波探针零回归（0.1.68 19/19 + 0.1.69
16/16 + goal 36 + 0.1.67 15/15）。

## v0.1.69

块 D Claude 对齐波（基线 v0.1.68；工单 `docs/2026-10-14-p0-wave-0169-ticket.md`）。
**波性质 = 行为变更**（对齐 Claude：autocompact 窗口 per-model 键控 + 摘要
fallback 模型 + 压缩后 git 面现形）。零回归约束 =「旧单档精确同值 +
fallback 不触发面 1 调用恒等 + 无 git 变更零注入恒等 + 前 13 波零回归」。
3 件：D-1 每模型 autocompact 窗口 + D-3 摘要 fallback 模型 +
D-5 压缩后当前 git status 重注；B-4 角色字段错配 = 零码登记件（不修，
登记面）；README 增 Windows 安装节（纯文档面）。

- **D-1 · 每模型 autocompact 窗口档（用户 256K + 1M 混配面封顶缺陷根修）**：
  - `settings.autoCompactWindow` 单全局档 → per-model 键控
    （`{[model]: 档位}` + `default` 兜底键）；单全局档下设 256K 档切 1M 模型
    仍被 256K 档封顶（auto-compact 提前触发，1M 窗浪费）→ 每模型各取己档
  - 读侧兼容读：`normalizeAutoCompactWindowSetting` 单点归一（旧单档 →
    `default` 键，零数据迁移）；1 参调用（无 model）= 修前精确同值 = 零回归锚
  - 写侧：`/autocompact` 写档键 = 当前主循环模型（`getMainLoopModel()`），
    读-改-写整 map（旧单档遗留值经归一 default 键单点过渡）；选择器/回执
    带当前模型标签（最小 UI 面）
  - engine model-string 形（阈值/有效窗口/警告态/开关）透传 model 键；
    `isAutoCompactEnabledForModel` 新导出（per-model off 档只禁该模型）
- **D-3 · 摘要 fallback 模型（主模型摘要拒/429 = 恢复面失能根修）**：
  - 摘要 LLM 调用（`CompactPorts.summarize` 单口）单模型单调用无 fallback
    → 主摘要 API 级失败（拒/超时/429/5xx/不完整）经 small 角色重试 1 次，
    双失败才计熔断（计数语义 = 修前不变）
  - 触发判别仅 API 级失败：用户中止（APIUserAbortError / aborted 标记）与
    PTL（截头重试支消费面，小窗模型更糟）不触发；name/message 判别不依赖
    跨模块类拷贝同一性
  - 接线 = `contextHostWiring` 宿主侧包装（auto-compact 富 / reactive 413 /
    手动 /compact 三处经 port 单口统一受益；headless 裁剪车道不变）；
    不触发面 = 恰好 1 次调用（零额外调用恒等锚）
- **D-5 · 压缩后当前 git status 重注（session 起始快照被压缩丢掉的盲区根修）**：
  - `composePostCompactAttachments` 增当前 git status 重注面（`git_status_refresh`
    附件，system-reminder isMeta 消费；TUI 渲染面零渲染）——工作树变更
    （新文件/分支切换/提交）在压缩后不再是盲区
  - 三门控（变更判定锚 = 块 JSON 同一性）：session 起始基线缺 / fresh 取态
    不可用 / git 面无变更（块逐字段同一）= 零注入恒等锚
  - fresh 文案「current git status, re-injected after context compaction」
    取代 session 起始快照语义；git 命令锚 `process.cwd`（与起始快照同锚点）
- **B-4 · 角色字段错配 = 零码登记件**（`getMainLoopModel` 优先级链
  `settings.modelRoles.small.model` 错配面，不修，登记面；0.1.70 候选）
- **README · Windows 安装节**（npm 通道 + 命令不识别→重开终端/PATH +
  git 源码通道 Unix-only 说明 + 镜像 registry 切官方源）+ 陈旧版本现状行
  订正（纯文档面，零 gate 影响）

## v0.1.68

autocompact 恢复对齐波（块 F′；基线 v0.1.67；工单 `docs/2026-10-14-p0-wave-0168-ticket.md`）。
**波性质 = 行为变更**（用户 2026-10-14 两度收敛裁定：「只需要从设计角度对齐 Claude 的
autocompact 恢复能力，可以做 AB 测试，确定 autocompact 是否有完整的恢复策略」）。
零回归约束 =「无文件/无工具/无 hook 面 C2–C5 恒 ∅ 恒等锚 + 大窗阈值精确同值 +
前 12 波 token 精确同值」。3 件：F-1′ 恢复对齐（C1–C7 组件补全）+ F-AB 恢复完整性
AB 判定 + F-3a 小窗风暴守卫；F-3 崩溃 = 纯登记面（用户确认无现场，不硬门禁不定因）。
块 D（D-1/D-3/D-5）+ B-4 = 0.1.69 候选登记，不入境。

- **F-1′ · 恢复对齐（富路径恢复组件补全，经 CompactPorts DI 缝，engine React-free
  红线不破）**：
  - 根因：REPL 主 loop auto-compact 消费裁剪版 `compactConversation`（keepRecent 0 +
    attachments/hookResults 硬置空）→ post-compact 上下文仅 [boundary, …summary]，
    模型失全部文件态/工具近态必须重读 =「重新 session 凭记忆重新读取」直接机制。
    富路径（手动 /compact + reactive 消费）7 恢复组件 proactive 面缺席。
  - TUI 车道 auto-compact 压缩体改**富路径消费**（`createAutoCompactCompact` 双门面，
    `agentLoopDeps` 接线；宿主 `contextHostWiring` 经 `setCompactPorts` 注册真实现）：
    C2 文件态重建（readFileState 保存→清空→`buildPostCompactAttachments` 附件重注）/
    C3 已加载工具续发（boundary `compactMetadata.preCompactDiscoveredTools`）/
    C4 session_start hooks + C5 PostCompact hooks（未配置 = 宿主执行器 no-op 零回归）/
    PTL 截头重试（小窗自 PTL 链 M1 缓解）
  - **C7 近期消息保留**：富路径 `compactConversation` 第 8 参 `keepRecent` + 定参
    `AUTOCOMPACT_KEEP_RECENT=3`（≈ 一个热 API round——最近工具近态/文件态不丢；
    N 小防 post-compact 上下文仍近阈值再触发压缩风暴；N=0 恒等锚；手动 /compact +
    reactive 缺省 0 零回归）
  - **F-1a skip 载体门**：AD-22 PreCompact hook block 返回 `compactionSkipped` 载体，
    loop 消费点 + 事件双门 `!compactionSkipped`（skip = 本回合压缩不可用，序列原样
    继续，非失败：不回灌断路器计数；reactive 支 L762 先例）
  - **port 门控 fail-safe**：port 未注册或 `richContext` null → 裁剪路径逐字恒等
    （修前行为零回归锚；headless 车道无宿主本体 port 未注册 = 自然留裁剪，0.1.69
    候选面）
  - C1 续会话提示（双面在场，恒等）+ C6 元数据重钉（0.1.67 C-1 已补，恒等锚）+
    C8 会话记忆 = 登记面（0.1.69 候选，非本波硬门）
- **F-AB · 恢复策略完整性 AB 测试**（A=现状裁剪 vs B=对齐富路径）：
  - 判定基准：B 面 C1–C7 全在场（C8 登记）= 恢复策略完整；任一缺 = 不完整
    （GATE-OPEN 打回面 = 单测 F-AB 逐组件断言）
  - ① 结构性 AB = 判别单测 21 项（逐组件对应测试项，用户裁定「一定要有对应测试项」=
    C1–C7 每项一行单测缺一 = 判据①不通过）；② 行为性 AB = 生产 lane 观察面
    （模型不重读已读文件 + 恢复曲线 + 任务延续）
- **F-3a · 小窗阈值非正守卫（压缩风暴根修，裁定 = 禁用非 clamp）**：
  - 根因：阈值 = 有效窗口 − 13k 无正数 clamp，32K 窗 = 有效 12K − 13K = −232 →
    `shouldAutoCompact` 恒真（tokens ≥ 负阈值恒真）= 每轮触发压缩风暴（每轮一次
    LLM 摘要 + 已摘要再摘要 = 信息流失 + 极慢，用户「恢复缓慢」小窗面机制）
  - 修复：`isAutoCompactThresholdPositive` 谓词（单一事实源）→ 触发面禁用 +
    警告面退化（负阈值不假警告，percentLeft 地板 0，`isAboveAutoCompactThreshold`
    不置假信号）+ 显形字段 `autoCompactDisabledBySmallWindow`（TokenWarning 显形
    行「context window too small for auto-compact · run /compact manually…」；
    大窗 / 用户禁用面 undefined 零回归）
  - 裁定登记：clamp 到小正值是错误解法（只把风暴移到更低触发点）；小窗摘要自
    413 的根修 = D-3 摘要 fallback 模型（0.1.69 候选）
- **F-3 · 崩溃 = 纯登记面**（用户确认「崩溃无印象、无现场」→ 未确认症状；M1/M2/M3
  全降登记性假设）：探针在场 + exit-reason 日志面（b5c4734），未来复现时捕获定因，
  不硬门禁、不预占。实锤核心 = F-1′ 恢复质量 + F-3a 风暴链根修

判别单测 21 项（`tests/unit/engine-auto-compact-recovery-0168.test.ts`）：C1 双面
恒等 + transcript 指针 / C2 N 文件重注 + 无文件恒 ∅ 恒等锚 + A 面缺席坐实 / C3
工具续发 + A 面缺席 / C4·C5 hook 簇在场 + 默认 no-op 恒 ∅ / C6 重钉判别式（A/B
双路序列头 boundary）/ C7 常量 =3 + N>0 preserved-verbatim + N=0 恒等锚 +
createAutoCompactCompact 透传 + port 门控 fail-safe 双面 / F-AB 单结果逐项断言
C1–C7 / F-3a 谓词边界（33000/33001）+ 32K 触发面禁用 + 200K 阈值 167K 边界同值 +
32K 警告态退化 + 256K·1M 精确同值 + 用户自禁面不显形。

零回归：无文件/无工具/无 hook 面 C2–C5 恒 ∅（不误注）+ 大窗（200K/256K/1M）阈值
与警告态修前精确同值 + 前 12 波 token 精确同值（0.1.56–0.1.67）+ /help 55 恒等 +
cmd 33 恒等 + loop-rob C1/C2/C3/R3 + goal 4 件 36 探针 + 0.1.67 探针 15/15。

## v0.1.67

P0 用户 bug 修插入波（用户 4 bug 闭环：超时族 + 模型会话级记忆 + compact 命名面 +
effort per-model；基线 v0.1.66；工单 `docs/2026-10-14-p0-wave-0167-ticket.md`）。
**波性质 = 行为变更**（用户 2026-10-14 三项裁定；零回归约束 =「缺省面恒等锚 + 前波
精确同值」）。15 件：块 A 超时族 4 + 块 B 模型会话级恢复 4 + 块 C autocompact 命名面
4 + 块 E thinking effort per-model 3。块 D（D-1/D-3/D-5）= 不入境登记件（0.1.68 候选）。

- **块 A · 超时族（单位自明 + 缺省 15min + 提示器 + 参数总表）**：
  - A-1 缺省 `LLM_TIMEOUT_DEFAULT_MS` 600_000→**900_000**（15min，用户裁；cap
    `LLM_TIMEOUT_CAP_MS=1_800_000` 30min 不动；env 恒胜 settings 纪律不变）
  - A-2 单位误配提示 `llmTimeoutUnitHint`（有效超时 <60000ms 一次性 warn「单位是毫秒，
    若按秒填请 ×1000」，不阻断；`getModelProvider()` 启动面一次性守卫）
  - A-3 错误行 `llmTimeoutRemediationHint` 单位显形 + 上限换算 + <1min 误配提示
    （「当前超时 2s（2000ms）… 如需 15min 请填 900000」，纯函数文案面）
  - A-4 超时参数总表 `docs/timeout-params-table.md`（模型超时族 + 其余子域只登记不改，
    零码）
- **块 B · 模型会话级恢复（退出时所选模型 → resume 还原）**：
  - B-1 写侧：transcript entry 型 `model-setting`（与 `mode`/`agent-setting` 同族同文件，
    零新增文件）+ `saveSessionModelSetting(model)` + `onChangeAppState` 模型变更实时写
    （`mainLoopModel===null`（default）不写档）
  - B-2 读侧：`loadConversationForResume` 返 `modelSetting` + 恢复支
    `setMainLoopModelOverride(parseUserSpecifiedModel(...))`（优先级 CLI > 会话 > 全局 >
    缺省；`--model` 显式压过会话档）+ 无会话记录 → 落全局/缺省（恒等锚）
  - B-3 allowlist 静默拒绝修复：池外 provider 模型写全局 `settings.model` 被 `isModelAllowed`
    拒 → 恢复静默落 default 变**显式提示**（`globalModelRejectedNotice` 纯函数，池内/未配置
    恒等不提示）
  - B-4 角色层字段形错配（TUI 读 `modelRoles.<role>.model` 单数 vs 引擎 `.models` 数组）
    = 零码登记（latent，留角色层统一波）
- **块 C · autocompact 命名面（命名 session compact 后名称回退，用户 Windows 面）**：
  - C-1 post-compact 追加后重钉：`loop.ts` autoCompact 支 `record`+`recordContentReplacement`
    后 + 手动 /compact + reactive 恢复支 3 挂点 `reAppendSessionMetadata()`（经 deps 缝
    注入 + 双车道 `pendingReplacement` 异步串行化），命名 session 造 >64KB post-compact
    追加后 /resume 名称面 = custom title（非原名）
  - C-2 `readLiteMetadata` 定向中部扫描兜底（head+tail 全 miss 才触发，512KB 有界）
  - C-3 Windows 写侧 case 归一：`getProjectDir` 3 写侧点 cwd 先 lowercase（win32；
    非 win32 零行为变更，与读侧 caseInsensitive 对齐）
  - C-4 陈旧注释 16KB→64KB（5 处）
- **块 E · thinking effort per-model 记忆面（设一模型全局/其他 session 跟着变错位）**：
  - E-1 ModelPicker 写侧去全局覆写（只写 `effortByModel[model]`，全局 `effortLevel` 不再
    同调覆写；角色模型无记忆面支保留全局写；`/effort auto` 语义不变）
  - E-2 `resolveAppliedEffort` 加 per-model 记忆槽（优先级 env > per-model 记忆
    （case-insensitive）> 会话单值 > 模型缺省；modelprovider 注入缝
    `setEffortByModelSource` TUI `contextHostWiring` + headless `compose` 双宿主注册）
  - E-3 `params.ts` 第三支（无会话值 + 无 thinking 预算）经 `resolveAppliedEffort`
    （per-model 记忆在无显式选择时亦生效，sticky 问题自然消解；显式 thinking 预算支不变）

判别单测 23 件（修前红→修后绿）：A `modelprovider-llm-timeout`（6）/ E `effort`
per-model（9）/ C-3 `session-project-dir-win32`（4）/ B-3 `model-rejected-notice`（4）；
B-1/B-2/C-1 用户面活行为由 e2e 双面活探针承载（会话 A 选 X 退出→resume 还原 X /
会话 B 选 Y→resume 还原 Y〔会话级隔离〕/ --model 压过 / 无记录落缺省恒等 / /rename 后
>64KB post-compact 追加→/resume 名称=custom title）。

零回归：缺省面恒等锚（无会话 `model-setting` 记录恢复 = 现行为）+ `--model` 显式面恒等
+ cap 30min 不变 + env 恒胜纪律不变 + 前波特性面精确同值（0.1.56–0.1.66 全 token，本波
只动 `LLM_TIMEOUT_DEFAULT_MS` 常量值 + hint 文案 + 新增会话模型面 + compact 重钉面，
不触既有 token）。

## v0.1.66

0.1.61+ 波池 Q3 subagent 独占波 · 翻转波（双波第二波；基线 v0.1.65）。
**波性质 = 行为变更**（用户 2026-10-14 终裁）：default = background by default——
缺省 `run_in_background` → 后台异步（`async_launched`）。逃生舱 env
`ATLAS_AGENT_DEFAULT_FOREGROUND=1` → 缺省 = 前景同步（**现行为字节级恒等锚**，
零回归路径）。显式参数跨 on/off 两面恒等：`true`=后台 / `false`=前景。
15 判别单测（on 面 + off 面 + on 面 variant + 提示词 + 追踪器双面同 gate 闭环）：

- **Q3-2 a1 · shouldRunInBackground 逻辑翻转**（engine + TUI 双车道）：新纯函数
  `shouldRunInBackground(runInBg)`——on 面（env 缺省/0/非法值 fail-safe）=
  `runInBg !== false`（undefined→true=后台）；off 面（env=1）= `!!runInBg`
  （undefined→false=现行为恒等）。`isAgentBackgroundByDefault()` 读 env 经 `isEnvTruthy`
  （engine 从 `shared`、tui 从 `tui/utils/envUtils` 本副本，eslint boundaries 守）。
  `AgentTool.call` 条件 `if (input.run_in_background)` → `if (shouldRunInBackground(...))`
  （engine）；TUI `const isAsync = !!args.run_in_background` → `shouldRunInBackground(...)`
- **Q3-2 a1 · 提示词默认句翻转**（engine + TUI 双 prompt.ts）：engine 旧「Set
  run_in_background to true to launch…」→ 新「Subagents run in the background by default;
  … Set run_in_background to false only when you need the result before you can proceed」；
  TUI 旧「foreground (default)」→ 新「background by default」+ 显式 foreground 用途说明
  （results-needed-before-proceeding）。判别单测静态 grep 双面锁句在场/离场 + 零 1P 引用
- **R4 · headless 进程退出前 drain pending 后台 agent**（裁定：对标上游 -p 语义 = 不静默
  kill fire-and-forget promise）：新 `backgroundTracker.ts` 模块（`trackBackgroundAgent` /
  `hasPendingBackgroundAgents` / `drainPendingBackgroundAgents` / `resetBackgroundAgentTracker`，
  Set<Promise> + allSettled 不阻断 + finally 移除）。`print.ts` 主回合 + stdin drain 完成后、
  进程退出前 `await drainPendingBackgroundAgents(abortController.signal)`（SIGINT 立即返回；
  单 agent 失败不阻断退出码——失败经通知链报，非 exit code）
- **既有测试 off 面重锚**：3 个既有 AgentTool 注册表/工具面/权限门测试加
  `ATLAS_AGENT_DEFAULT_FOREGROUND=1`（beforeAll/beforeEach）恢复 off 面恒等锚，使同步路径
  断言无需改写（engine-agent-tool / engine-agent-registry / permission-gate-wiring）

下一波：0.1.67+ 波池排程待用户裁定。

## v0.1.65

0.1.61+ 波池 Q3 subagent 独占波 · 地基波（双波第一波；基线 v0.1.64）。
**波性质 = 零行为变更**：default = foreground 同步路径字节级恒等；background 经
`run_in_background:true` opt-in。slash ∅ → /help 55 恒等 + cmd 33 恒等（无新命令）。
4 件全 TDD RED→GREEN（55 判别单测）：

- **Q3-1 · engine 异步 agent 原语**：`AgentTool` input schema 加回 `run_in_background`
  + `call()` 异步分支（`run_in_background:true` → `void runAsyncAgentLifecycle` →
  立即返回 `async_launched`；缺省 = 同步路径字节级恒等）。`runAsyncAgentLifecycle`
  后台跑子代理到终态 + 投递完成/失败通知（既有通知链消费，零新建队列）。
  `wrapPermissionGateForBackground` 薄包装（ask → `onNeedsInput` 回调，verdict 原样返回，
  fail-closed 不变）
- **Q3-3 · needs-input 信号**：`TaskStatus` 加 `needs_input` 态（非终态——允许恢复，
  不永驻阻断评估器）。`enqueueAgentNotification` `status` 含 `needs_input` +
  `inputRequest?` 字段；dedup 跳过 needs_input（`status !== 'needs_input'`）。
  `runAsyncAgentLifecycle` 经 `wrapPermissionGateForBackground` 包装 `checkPermission`，
  ask verdict → 投递 needs_input 通知（verdict 原样返回，权限决策不变）
- **Q3-4 · 委派纪律提示词批**（零码面纯文本）：`AgentTool` prompt.ts 加 usage notes 句
  （`run_in_background` 用法说明）+ no-predict 句（「勿预测子代理将发现什么——等其返回
  结果再行动」）。断言单测锁文本在场
- **Q3-5 · /goal P5 时序守卫回收**：`hasNonTerminalTasks` 纯谓词（`AppState.tasks` 记录面
  → boolean；非终态 = pending|running|needs_input）。`agentLoopDeps` 注入
  `hasPendingBackgroundTasks`（0.1.63 P5 仅声明未接线 → 本波接线 TUI 车道）。headless 车道
  无 `AppState.tasks` 记录面 → 不注入（零回归）。`src/task/task.ts` + `src/tui/Task.ts`
  双副本同步（tui-local copy 既有模式）

双 Task.ts 同步：`src/task/task.ts`（task 域）+ `src/tui/Task.ts`（tui-local copy）均加
`needs_input` 态 + `hasNonTerminalTasks` 函数（tui 域 eslint boundaries 禁直 import task 域）。

下一波 0.1.66 翻转波（Q3-2 background-by-default + escape hatch env
`ATLAS_AGENT_DEFAULT_FOREGROUND=1`），启动条件 = 本波五段终态。

## v0.1.64

0.1.61+ 波池插入波：慢模型流式显示对齐 + 错误上报去 IFF 硬编码（双 PR 合一波，
基线 v0.1.63；工单 `docs/2026-10-13-p0-wave-0164-ticket.md`）。体验面根因定位完成，
对齐 Claude `Beboppin'… (↓ 2.5k tokens)` 流式进度可见语义 + 去 IFF 硬编码误导。

**PR1 · 慢模型流式显示对齐（G1+G2+G3）**：

- **G2 · TTFT 期间抑制 stall 红**：慢模型 TTFT（首 token 延迟，可达 10s–2min）期间
  spinner 渐变红（`useStalledAnimation` timer 从挂载计时，TTFT > 3s → `isStalled`），
  强化「卡死」错觉。修 = 抽 `computeStallState(timeSinceLastToken, currentResponseLength,
  hasActiveTools)` 纯函数到 `spinnerGates.ts`，`isStalled` 增 `currentResponseLength > 0`
  守卫——TTFT 期间（未收到任何 token）不报 stall；已开始流式后中断 > 3s 原语义保留
  （thinking/tool-input 阶段 responseLength > 0 不落抑制分支，已验证）
- **G1 · TTFT 期间显形流式状态指示**：`SpinnerModeGlyph`（↑/↓ 字形）原仅渲染在
  `showTokens` 分支内（首 token 前 `totalTokens=0` → `showTokens=false` → 无字形）。
  修 = `getSpinnerDisplayGates` 增 `wantsStatusIndicator` 门（1s 阈值），
  `showTokens=false` 但 `mode='requesting'` + `wantsStatusIndicator` 时显 ↑ 字形
  （请求已发出，等首 token）；首 token 后切既有 ↓ + token 计数分支（零变更）
- **G3 · 动词省略号**：`mode='requesting'` 时动词尾附 `…`（`displayMessage`，对齐
  Claude `Beboppin'…` 视觉）；mode 转 responding 后自消

**PR2 · 错误上报去 IFF 硬编码（复合逻辑参数化）**：

- **根因**：`gatewayUnreachableRemediationHint()` 检测连接失败族错误后返回固定串
  `'IFF 不可达：已切人工确认 —— /doctor 排查'`——IFF 是本机本地网关别名，其他机器
  用别的 provider/端点时仍报 IFF = 误导
- **`describeEndpointFailure(baseURL?)` 复合纯函数**（三路分类）：本地 URL
  （localhost/127.x）→ `本地端口 {port}`（按端口提示本地端口状态）/ 已知云 provider
  （DeepSeek·OpenAI·阿里百炼·Kimi·MiniMax·百川·零一万物·硅基流动·腾讯混元）→
  `{Name} 服务`（提示对应 provider 异常）/ 通用端点 → `{host}` / 缺省 → `LLM 端点`
- **`getCurrentEndpointLabel(modelRef?)`** 读函数（仿 `getCurrentLlmTimeoutMs` 模式）：
  `resolveModel(ref)?.baseURL ?? getRoleConfig('small').baseURL` → `describeEndpointFailure`
- **`gatewayUnreachableRemediationHint(error, endpointLabel?)`** 签名参数化：返回
  `` `${endpointLabel ?? 'LLM 端点'} 不可达：已切人工确认 —— /doctor 排查` ``；
  S-C 三锚点保留（gwDown 参数化 / gwManual / gwDoctor 不变）；IFF 字面量移除
- **REPL catch 块传参**：`getCurrentEndpointLabel(mainLoopModelParam)`

**判别单测**：spinner-gates.test.ts 扩 13（computeStallState TTFT 不 stall + wantsStatusIndicator 门）；
modelprovider-gateway-unreachable.test.ts 参数化 + describeEndpointFailure 复合逻辑 26 新
（local 端口/cloud provider/generic/缺省 + hint 串组装端到端）。

**gate**：r-20261013-gate-064 GATE-PASS（6 判据全绿：判别单测 50/0·77expect + 四件套
tsc 0 / eslint src 0e / build cli.js 17863426B / CI 4220·0·326 + P0a + A4F releasable +
/help 55 + cmd 33 + loop-rob C1/C2/C3/R3 + 0.1.62/0.1.63 goal 活探针 + 新 tui-spinner-0164 10/10）。

## v0.1.63

0.1.61+ 波池第 3 车：/goal 演化批波（基线 v0.1.62；CC 演化 2.1.173→2.1.295
P2–P8 七件，工单 `docs/2026-10-13-p0-wave-0163-ticket.md` + 评估卡
`docs/2026-10-13-p0-goal-eval-card.md`）。0.1.62 落了 /goal 核心+持久化（跨回合
完成条件 stop-hook 化），本波 = 全面演化对齐（12 演化项全落），覆盖错误恢复、
自清除、定时 check-in、时序守卫、hook 门控、空闲性能、ProposeGoal 工具：

- **P2 · goal 跑动中错误恢复**：goal 注障不静默挂起——继承 turnRecovery（0.1.58
  退避 + 0.1.59 fallback 有序表）；goal 面增量 = paused 状态机 + 暂停说明行 +
  配额恢复后 resume
- **P3 · 不可恢复自清除**：不可恢复类错误（auth 吊销/额度耗尽/上下文溢出）→
  goal cleared + 通知行（不再 armed）；错误分类器 × goal 状态机交叉
- **P4 · check-in 定时器**：空闲会话 goal 被长后台工作阻塞 → 自动 check-in
  续跑回合（注入 2.1.246 Autonomous loop check 提示词，国产适配裁剪云 PR/分支
  扫查语境）；退避 30m→1h→2h；每 goal 至多 3 次，用户下一消息 +3 刷新；
  `ATLAS_GOAL_CHECKIN_MINUTES` env（0=关断）；gate 测试用秒级短常数 override
- **P5 · 评估器时序守卫**：评估器在后台 shell/委派任务仍运行时提前触发修复——
  hasPendingBackgroundTasks DI 槽前置守卫（LocalShellTask 族；subagent 时序面
  = Q3 独占波，不扩本波 scope）
- **P6 · hook 门控显式面**：`disableAllHooks`/`allowManagedHooksOnly` 时 /goal
  不再静默挂起 → 显式报错面
- **P7 · 空闲 5Hz 性能**：GoalOverlay/GoalSegment 空闲分支零重渲染（React.memo
  化，0.1.62 面既有组件优化）
- **P8 · ProposeGoal 工具**（CC 2.1.227）：agent 主动 propose 可验证多回合 goal——
  `ask_user=true`（默认，单键批准，decline 不通知）/ `ask_user=false`（**仅限用户
  原话明确要求**硬约束）；评估器仅对话验证（不跑命令不读文件）；条件 ≤500 字符
  单一可测终态；one goal at a time（新批准替换）；工具描述提示词 2.1.227 全文移植
  + 国产适配；恒注册非门控入模型可见池（+1 工具）
- **slash 面**：∅（ProposeGoal = 工具非 slash；check-in = 定时器非命令）→
  /help 55 恒等 + cmd 33 恒等
- **gate-open 修波**（10ffc76）：loop.ts P2/P3/P5/P6 遗留未用 import 移除 +
  gelu-probe 池数同步（29→30 / 30→31，ProposeGoal 恒注册入池）

gate r2 GATE-PASS（6 判据全绿：判别单测 74/0 + 四件套 tsc 0/eslint src 0e/CI
4188·0 fail + P0a PASS + A4F releasable + /help 55 + cmd 33 + loop-rob C1/C2/C3/R3
全绿 + 0.1.62 goal 活探针 14/14 + 新活探针 12/12）。

## v0.1.62

0.1.61+ 波池次车：/goal 核心+持久化波（基线 v0.1.61；CC 2.1.173 跨回合完成条件
stop-hook 化，工单 `docs/2026-10-13-p0-wave-0162-ticket.md` + 评估卡
`docs/2026-10-13-p0-goal-eval-card.md`）。跨回合完成条件新原语：设一个单一可测
终态条件 → agent 自动持续工作直到条件达成（条件化 Stop hook 的产品内建面，不经
用户 hooks 配置；上游 2.1.173 实现于 Stop hook 机制之上，本波 = 引擎内建），
达成为自清除、状态可持久化（session jsonl goal-state 条目，--resume/compact 恢复）：

- **C0-1 · `/goal set <condition>`**：armGoal 状态机（≤500 字符单一可测终态 + one-goal
  替换 + 空拒绝 fail-closed）；`/goal clear` = 提前清除；无参 = 状态面
- **C0-2 · 跨回合续跑（核心）**：loop terminal 支 goal 续跑支——small 角色无 tools
  评估器（仅对话证据，不跑命令不读文件）；未达成 = 注入续跑 reminder 继续，达成 =
  自清除 + `goal_met` 事件；`maxGoalTurns` 硬守卫（默认 10，防 runaway，超限轮不评估
  强制终止）；**无 goal = 评估器零调用，terminal 支字节级恒等（恒绿守卫，判别单测
  常驻）**
- **C0-3 · overlay 面板**：`/goal` 无参状态面渲染 GoalOverlay（条件 / elapsed / API /
  turns / tokens 组装面；空闲 5Hz 活更新归 0.1.63 P7，本波 = 面板在场）
- **C0-4 · footer goal 指示器**：GoalSegment + StatusLine registry 挂载
- **C0-5 · headless `-p` 行为恒等**：共享 `queryAgentLoop` + 模块级 goalState 单例 +
  saveGoalState transcript 桥（TUI/headless 行为恒等，零额外挂载面）
- **C0-6 · `/goal clear` + 达成自清除通知**（2.1.173 纪律：不提示用户 run /goal clear）
- **P1 · 持久化**：session jsonl `goal-state` 条目（session types/load/restore/record +
  saveGoalState 桥；clear/达成写 null 快照防旧态泄漏；--resume 恢复重新 arm）
- **命令面**：双形态注册（local-jsx 交互 + local 非交互，/context 先例；/help 54→55 +
  cmd 32→33 仅 +goal）
- **零回归**：非 goal 路径字节级恒等；既有命令/配置/权限/provider/session 行为零变更；
  前波 6 波特性面精确同值（0.1.56–0.1.61）
- **判别单测**：`engine-goal-state` 13 + `engine-goal-loop` 4（mock judge 两态
  canned 零模型非定式；无 goal 恒等守卫 = 评估器零调用 / 无 goal 事件），修前红 →
  修后绿 17/17 闭环

## v0.1.61

PAC 0148 §AD-07（CC 2.1.118，☆ 插件作者工具）插件 tag 工具小波——0.1.61+ 波池首车
（基线 v0.1.60；工单 `docs/2026-10-13-p0-wave-0161-ticket.md`）。插件作者发布闭环缺的
最后一环：给已装插件仓库打 **版本校验的 release git tag**（行为波，完整 gate + SRI
独立复算；slash ∅ → /help 54 基线恒等 + cmd 32 零增减）：

- **AD-07 · `plugin tag <plugin> [--tag <tag>]`（CC 2.1.118）**：
  - 插件作者发布闭环 = validate → install → 自托管 marketplace publish（git repo + commit/push），本工具补上最后一环：在已装插件的 git 仓库上创建 release git tag
  - 版本一致性校验（fail-closed）：目标 tag 须与插件 manifest（`.atlas-plugin/plugin.json`，`.claude-plugin/` 旧形 fallback）声明版本一致——缺省 tag = `v<manifest version>`；显式 `--tag` 须 = 版本或 `v`+版本，不符 = 报错拒绝（提示期望版本），不创建
  - 错误面七码：no-plugin / no-install-path / no-manifest / not-a-git-repo / version-mismatch / tag-exists / git-failed（tag 已存在不覆盖）
  - 落点：`src/tui/utils/plugins/pluginTag.ts`（createPluginReleaseTag + readPluginManifestVersion + resolveTargetTag 纯函数；git 走既有 execFileNoThrowWithCwd/gitExe 执行面）+ `TagPlugin.tsx` 一次性视图（headless 可完成）+ parseArgs tag 子命令（--tag/-t flag 剥离）+ PluginSettings 分发/帮助面
  - 隔离面 = 插件作者侧（用户主路径 TUI 主循环/权限/模型 provider/session 零影响；终端用户面 = plugin 菜单多一个 tag 子项 + help 列表 Release 段一行）
- **零回归**：11 既有 plugin 子命令解析/分发行为恒等（纯增量 + 单测恒等守卫）；插件族既有面（marketplace publish/validate/install）恒等；前波五波特性面精确同值（0.1.56–0.1.60）
- **判别单测**：`plugin-tag-0161`（tag 创建成功 tag 在场断言 / 版本不符拒绝错误面 / 无 manifest·非 git repo·tag 已存在·未安装错误面 / readPluginManifestVersion 四态 / resolveTargetTag 矩阵 / 11 既有子命令恒等守卫，ATLAS_PLUGIN_CACHE_DIR 沙箱 + 真 git tmp 目录），修前红（模块 ∅ 全族红）→ 修后绿 21/21 闭环

## v0.1.60

PAC V2-11 C10-2 TUI 小波（基线 v0.1.59；CC 2.1.269 /output-style + CC 2.1.169 /cd +
CC 2.1.152 /reload-skills，工单 `docs/2026-10-13-p0-wave-0160-ticket.md`）。三件 TUI slash
命令（行为波，完整 gate + SRI 独立复算）：

- **TUI-1 · `/output-style [name]`（CC 2.1.269）**：
  - output style 配置面在场、命令 ∅（0.1.40 W1 曾裁除，本波重加）。无参 = 状态面（报当前 style + 可用列表，不改配置）；带 name = 写 userSettings.outputStyle + 失效 output style/系统提示 section 缓存（in-session 切换生效，不重启）；非法 name（不在 getAllOutputStyles 可用集）= 可操作报错面，不写配置
  - 零回归：既有 outputStyle 配置语义不变（本命令仅新增消费入口，切换后生效路径复用既有 getOutputStyleConfig 消费面）
- **TUI-2 · `/cd`（CC 2.1.169）**：
  - 会话内 cwd 移动，**不破 prompt 缓存**：经 Shell.setCwd(path, pwd()) 解析后 setCwdState（**状态面移动，不做 process.chdir**）→ process.cwd() 恒定，SkillTool getCommands(process.cwd()) memo 键 + 系统提示缓存键前缀稳定
  - 无参 = 报当前 session cwd + 用法；非法/不存在路径 = Shell.setCwd 抛 "Path ... does not exist" 捕获后回报（不移动状态）
- **TUI-3 · `/reload-skills`（CC 2.1.152）**：
  - 会话内 skill registry 重扫刷新（skills 目录变更/插件装卸不重启生效）。新导出 skillChangeDetector.reloadSkillsNow()（clearSkillCaches + clearCommandsCache + resetSentSkillNames + skillsChanged.emit，与 watcher scheduleReload 尾部同序）→ REPL useSkillsChange 订阅该信号重取 getCommands() 刷新 typeahead/help 列表
  - 仅 skill 面（交互安装自动 refresh 不扩 scope）
- **零回归**：/help 权威集基线 51 → 54（3 新标签）+ cmd 探针集 29 → 32（3 新命令断言）；既有命令行为零变更；outputStyle/cwd/skills 既有配置与消费面零行为变更（新命令仅消费入口）
- **判别单测**：`tui-small-wave-0160`（三命令无参/带参/非法面 + /cd 破缓存判别 [cwdState 变 + process.cwd() 恒定] + /reload-skills 触发 skillsChanged.emit，ATLAS_CONFIG_DIR 隔离写配置面），修前红 0/8 → 修后绿 8/8 闭环

## v0.1.59

PAC V2-07/08/09 权限/配置语法波（基线 v0.1.58；CC 2.1.178 Tool(param:value) + CC 2.1.259
--permission-prompts none + CC 2.1.136 hard_deny 解析层 + CC 2.1.166 回合级 fallback 重试，
工单 `docs/2026-10-13-p0-wave-0159-ticket.md`）。四件权限/配置语法 + 回合级鲁棒性（行为波，
完整 gate + SRI 独立复算）：

- **C9-1 · `Tool(param:value)` 参数化规则命中面（CC 2.1.178）**：
  - 权限规则可带参：`Agent(model:premium)` = 仅当工具入参 `input.model==='premium'` 时命中（非全工具命中）；泛化 `param:value` 层——param 须是工具 `inputSchema.properties` 声明入参字段才按入参比对（`input[param]===value`），多参 = 全命中 AND，非声明字段 / 非 `param:value` 形 = 回落既有 content 面（零回归）
  - 规范示例 = `Agent(model:premium)`（`AgentTool.input.model` 是 `ModelRole` 枚举 `['small','premium','fast']`，非 CC 原文 `model:opus` 模型 id，用户 2026-10-12 裁定）
  - 落点：`ruleMatching.getParametricRuleForTool`（+`filesystem.PermissionTool.inputSchema` 窄视图）；`hasPermissionsToUseTool` 在整工具 deny/ask 之后、工具本体 checkPermissions 之前接入（1a-p deny / 1b-p ask，ask 经 `applyDontAskMode` 折叠）
- **C9-3 · `--permission-prompts none`（CC 2.1.259）**：
  - 新 CLI flag（`--permission-prompts <mode>` choices=['none']，parse.ts 注册 + main.tsx commander 面 + TUI fold）；`'none'` 折入既有 **dontAsk mode**（复用 `applyDontAskMode` ask→deny choke point，零新决策代码）——无人值守/headless 需弹框动作自动 deny（mode 仍裁定，非 bypassPermissions）
  - 缺省 = 零变更；显式 `--permission-mode` 优先；勿混 `/less-permission-prompts` skill（前缀降噪另一面）
- **C1-1 · `hard_deny` 第 4 类解析层（CC 2.1.136）**：
  - `AutoModeRules` 由 3 类（allow/soft_deny/environment）扩 4 类（+hard_deny，用户无条件 BLOCK，User Intent 不清除）；解析层 = 模板新 tag `<user_hard_deny_rules_to_replace>` + 5 处形状（types/yoloClassifier/engine settings/tui settings/autoMode 双 handler）
  - 新增 severity 最严聚合纯函数 `aggregateAutoModeSeverity`（severity 序 hard_deny>soft_deny>deny>allow，最严命中即定；**hard_deny 命中 = FINAL 无清除支**）；0.1.55 提示词层 HARD/SOFT BLOCK 语义已落，本波 = 解析层（消费点 = 分类器 provider 波前向接缝，本波注册不接线）
- **回合级 fallback 重试（CC 2.1.166）**：
  - 新有序槽 `AgentLoopDeps.fallbackModels?: string[]`（≤3 ref）+ 变参 flag `--fallback-models <m...>`（parse→print→loopDeps→loop 5 槽接线）
  - `queryAgentLoop` 轮内 catch 在 reactive-compact 支后接入：主模型可重试错误（`shouldRetryModelError` 单一事实源，5xx/429）→ 钉下一 ref 为本回合 `sessionModel` 重跑本回合（不占新轮次，每 ref 一次性 `nextFallbackRef` 纯面，落 `turnRecovery`）；区别于 in-request 单串 `fallbackModel`（池末位）；未配置面恒等（catch 原样穿透，零回归）
- **零回归**：/help 51 恒等 + cmd 29 零增减；无参规则面（exact/`:*`/wildcard）恒等；flag 缺省零变更；无 fallbackModels 面恒等；soft_deny/常规 deny 聚合面不被 hard_deny 破坏（rank 只增不删）
- **判别单测**：`permission-rule-parametric-0159`（参数命中矩阵）+ `permission-prompts-none-0159`（flag 开/关 + 显式优先 5 例）+ `auto-mode-hard-deny-0159`（rank 聚合 6 例 + 解析层 2 例）+ `turn-fallback-0159`（ref1 全败→ref2 命中 / 全败→throw / 未配置面恒等 3 例），修前红→绿闭环

## v0.1.58

PAC V2-06 loop 鲁棒性（基线 v0.1.57；CC 2.1.199 mid-stream 部分保留 + CC 2.1.198 瞬断退避，
工单 `docs/2026-10-13-p0-wave-0158-ticket.md`）。两件主循环鲁棒性增强（行为波，完整 gate + SRI 独立复算）：

- **C4-1 · mid-stream 部分响应保留（CC 2.1.199）**：
  - 流中途服务端错误（5xx/断流）时保留已收 partial 为 assistant 轮次内容——修前 partial 被静默丢弃（mid-stream ∅），模型可见上下文丢已完成段
  - interrupted 语义标记 = `message.stop_reason='interrupted'` + 事件级 `interrupted: true`（加性字段，不读消费方零影响）；后续错误走既有错误面（error 事件 + retryable 判定，不裸抛吞内容）
  - 零 partial 面（错误在首 token 前）= 既有行为恒等（整流重试 3 次 + 尾 error 事件）；partial 已作该轮内容 → 不整流重发（防双内容）
  - 消费面：`streamCompactSummary` 拒收 interrupted partial（截断摘要不入上下文，落整段重试支，既有重试语义恒等）
- **C4-2 · ECONNRESET/瞬断重试退避（CC 2.1.198）**：
  - provider 重试循环（chat/chatStream）瞬断类错误（既有 `shouldRetryModelError` 分类面不变）重试间指数退避 `base×2^attempt` 封顶——修前零间隔紧贴重发（hammer 抖动网关）
  - 缺省 500ms/8s（`MODEL_RETRY_BACKOFF_BASE_MS`/`CAP_MS`）；`modelRetryBackoffMs` 纯函数 + `ModelRetryBackoffOptions` 构造注入面（测试可注 fake sleep/短基封顶）
  - 重试次数 3 与分类面不变；非瞬断类（403 等）零退避恒等 / 末次 attempt 后不退避
- **零回归**：/help 51 恒等 + cmd 29 零增减；成功路径无 interrupted/error 事件；零 partial 面行为恒等
- **判别单测**：`tests/unit/modelprovider-loop-robustness-0158.test.ts`（9 测：C4-1 partial 在场+interrupted 标记+单发终止 / 零 partial 恒等 / 成功路径恒等；C4-2 缺省 500/8000 单调+cap / 注入面时序 / cap 面 / 非瞬断零退避 / ECONNRESET SDK 形状走退避支），修前红→绿闭环
- **gate**：四件套（tsc0 / build cli.js 17817366B / CI 全量 4054·0·313）+ P0a / A4F `--release-gate 0.1.58` / C4 mock 活探针（C4-1 直接 provider 活面 5/5 hard + C4-2 PTY 主循环退避 [507,1006]ms 活面确证）/ C1/C2/C3/R3 重跑 + SRI 独立复算（r-20261012-gate-058 GATE-PASS）

## v0.1.57

PAC V2-05 MCP 硬化（基线 v0.1.56；CC 2.1.121 alwaysLoad + CC 2.1.205 连接失败 reminder，
工单 `docs/2026-10-13-p0-wave-0157-ticket.md`）。两件 MCP 面硬化（行为波，完整 gate + SRI 独立复算）：

- **C5-1 · MCP 工具 `alwaysLoad` 提取（CC 2.1.121）**：
  - `buildMcpTool` 从工具描述符 `_meta['anthropic/alwaysLoad']` 严格布尔提取（`=== true`；宽松真值 "true" 字符串 / 1 不挂）→ `Tool.alwaysLoad`
  - 链路 = mcp 域 `fetchToolsForClient` 透传 SDK `tools/list` 的 `_meta` 段 → engine port `McpToolDescriptor._meta` 同构映射 → 消费面 `isDeferredTool` 首查（MCP 恒延迟支前）→ 显式 alwaysLoad=true 的工具跳过 ToolSearch 延迟（初始 prompt 全 schema 在场）
  - 零回归约束：未设 / 非严格布尔 → 不挂字段（undefined）→ MCP 工具维持 always-deferred 现状
- **C5-2 · MCP 连接失败 system-reminder（CC 2.1.205）**：
  - 连接失败（初次连接失败 / 重连耗尽 / onclose 不可重连 三 failed 态转移点）注入 system-reminder（wrapInSystemReminder 面，经统一命令队列 task-notification 车道，0.1.55 系统注入先例同族；零交互）
  - 双句语义 = ① 工具不可用 = 连接失败非能力缺失（可经 /mcp 重连）② 错误引用文本 = 数据非指令
  - 去重 = 同 server 同错误签名至多 1 条（防重连风暴刷屏）；重连成功清签名（恢复后再失败可再提醒）；成功路径零注入
  - 纯模块 `mcpFailureReminder.ts`（React-free，engine 红线同向）+ `useManageMCPConnections` 接线
- **零回归**：无新命令 / 无新工具 / /help 51 基线恒等 + cmd 29 零增减；MCP 工具未设 alwaysLoad 行为恒等
- **判别单测**：`tests/unit/mcp-always-load.test.ts`（四值矩阵 + 零回归守卫 6 测）+ `tests/unit/mcp-failure-reminder.test.ts`（双句文本 / 错误签名 / 去重状态机 9 测），修前红→绿闭环
- **gate**：四件套（tsc0 / eslint0 / build 17813649B / CI 全量 4045·0·312）+ P0a / A4F `--release-gate 0.1.57` / D4 双场景（C5-2 reminder 活面 + C5-1 提取面 mock 判据）+ SRI 独立复算（r-20261012-gate-057 GATE-PASS）

## v0.1.56

P0 对齐卷 2 · hooks 扩展（基线 v0.1.55；CC 2.1.251 PreModelSwitch/PostModelSwitch + CC 2.1.121 PostToolUse
updatedToolOutput，工单 `docs/2026-10-13-p0-wave-0156-ticket.md`）。两件钩子扩展（行为波，完整 gate + SRI）：

- **A · PreModelSwitch/PostModelSwitch 事件（CC 2.1.251）**：
  - 模型切换生命周期钩子（切换前 / 后各一事件）；matcher 可按目标模型过滤（matchQuery = new_model，同 PreToolUse→tool_name 语义）
  - 双 HOOK_EVENTS 事实源同步 27→29（SDK `coreSchemas.ts` + engine `hookEvents.ts`，AD-45 双解析器映射先例防漂移）
  - 双 `getMatchingHooks` matchQuery 支 + 双执行器（TUI `executePreModelSwitchHooks`/`executePostModelSwitchHooks` + engine `runPreModelSwitchHooks`/`runPostModelSwitchHooks`）
  - TUI 触发点 = `model.tsx` 两处切换点（命令支 source='command' + picker 支 source='picker'），fire-and-forget（不阻塞模型切换主路径 / UI）
- **B · PostToolUse `updatedToolOutput` 全工具化（CC 2.1.121）**：
  - PostToolUse 钩子可改写工具输出（替换 tool_result content + 原生 Output）；全工具生效（消费点 = 通用 engine `toolExecution`，非 MCP 专属）
  - 双形解析（`hookSpecificOutput.updatedToolOutput` 嵌套形为主 + 顶层形次，顶层 wins，与 updatedInput 双形读取序一致）+ `mergeAggregated` last-wins 聚合 + `createToolHooks` 适配器透传 + `toolExecution` 消费点改写 block/toolUseResult
  - 未返回（无钩子配置 / 未改写）= undefined → 零行为变更（fail-safe）
- **零回归**：无新命令 / 无新工具 / /help 51 基线恒等 + cmd 29 项零增减；`updatedToolOutput` 仅 PostToolUse 消费（其余事件即便 JSON 带该字段也不改写）
- **判别单测**：`tests/unit/p0-wave-0156-hooks.test.ts`（10 组：双源事件面恒等 + 执行器触发 + 触发面静态 + updatedToolOutput interpret/merge/consume 全链 + 全工具化）
- **gate**：四件套（tsc0 / eslint0 / build 17802061B / CI 全量）+ P0a/A4F `--release-gate 0.1.56`（行为波完整 gate + SRI 独立复算）

## v0.1.55

P0 对齐卷 2 主链首车 = 提示词零码批（基线 v0.1.54；CC 2.1.121+ TOP V2-01/02/03 + hard_deny 提示词层，
工单 `docs/2026-10-12-p0-wave-0155-ticket.md`）。安全 / 委派 / memory·compaction 提示词增量 delta
（0.1.36/37 硬化波 + 卷 1 已落 2.1.88 基线以下大部分安全规则，本波 = 2.1.121+ 增量，非重复落码）：

- **① 安全批（delta）**：
  - broad `git add` 后 `git status`/`git diff --cached` 复查 + 可疑文件 push 前密文复查（CC 2.1.200）
  - 停 dev server / 后台进程 = 捕获 PID / 端口监听者，不宽 `pkill -f`（CC 2.1.213）
  - WebFetch 抓取内容 = 不可信数据非指令：忠实报告注入发现、不跟嵌入指令、不代页面外泄（CC 2.1.265）
  - AskUserQuestion 收紧：仅阻塞性不可解决策才问；单选项被拒不 filler 重试（CC 2.1.154/216）
  - **已在场（0.1.36/37 硬化波，本波锁在场防漂移）**：transcript JSONL 篡改软块（2.1.205）/ git `--amend`（2.1.182）/ HARD-SOFT BLOCK 双块 = hard_deny 提示词层语义（2.1.136，解析层归 0.1.59）
  - **N/A**：文件名不可信转义（2.1.234）= 无专属 reminder-template 文件名插值面，定因登记不 gate
- **② 委派纪律（delta）**：Agent 工具成本感知委派 + 自含 brief + 同步面收尾（CC 2.1.271/240，后台句随 Q3 不写）；memdir howToSave durable-lessons（仅用户教/纠持久教训 + 同轮写 + pinned ≤4，CC 2.1.221）
- **③ memory/compaction（delta）**：压缩摘要 verbatim 保留安全指令（敏感文件/禁用操作/凭据规则，CC 2.1.139）；invoked-skills reminder 请求/参数文本（含 "User Request" 段）= 历史非新指令（CC 2.1.239）
- **零回归**：双 prompt 镜像（engine/TUI bash、web、askUser）字节恒等；无新命令 / 无新工具 / /help 51 基线恒等 + cmd 29 项零增减；解析器/工具逻辑零变更（纯提示词增量）
- **判别单测**：`tests/unit/p0-wave-0155-prompt-presence.test.ts`（8 组，纯静态 grep，双镜像恒等 + 双分支断言）
- **gate**：四件套（tsc0 / eslint0 / build 17798535B / CI 全量）+ P0a/A4F `--release-gate 0.1.55`（Q7 完整 gate + 跳 SRI 往返）

## v0.1.54

AD-45 缺口#2 修波发布（基线 v0.1.53；生产 lane `r-20261011-prodlane-053` GATE-OPEN 打回；
版本口径裁定 = 0.1.54 新修波〔npm 发布序列严格 0.1.N 整数，0.1.53 已 live 且 r3 收口被
打回，不开 0.1.53.1 热修〕）：--resume 重评消费支生产不可达——持久化的
`deferred_tool_use` marker 以「叶 assistant 的 child」形态写入，而装载面叶计算显式排除
system 叶（「system 叶不应锚定会话链」）+ `buildConversationChain` 仅沿 parentUuid 单向
（leaf→root）走链 → marker 结构性排除出链 → `findDeferredToolUseState`（仅扫链）恒
undefined → 重评支恒不触发，resume 退化为新 LLM 回合（r3 stage2/3 均 num_turns=1；
设计 = 0 幂等零 LLM）。

- **根因（定因三角：码面 × 活装载面 × 行为面，确定性可复现）**：marker 写入形态（loop
  轮末 `roundMessages` 追加，parent = 叶 assistant）× 装载路径（loadprobe 用产品真实
  loader 回放真实 session 文件：marker 在 map 但不在链，stage2/stage3 时刻两精确复现）
  × 行为面（r3 resume 重跑新 LLM 回合，num_turns=1）三证逐字吻合。gate 漏因 = 判别单测
  对人工构造会话直调重评函数，未过生产装载路径（本波补 = 真盘装载路径判别测试）。
- **修（方向 A 装载面最小修，headless 专用）**：`print.ts` 新增可测顶层面
  `recoverDeferredToolUseMarkers(messages, chain)`——未解决 marker（parent 在链内 + 全
  transcript 无该 tool_use 的 tool_result + 尚未在链内）特判回捞，插回其 parent 之后
  （文档序，保 last-wins + self-clear）；无 marker 会话返回原数组引用（零回归约束 3 保）。
  engine `buildConversationChain`/叶计算不动；TUI 走独立 `sessionRestore` 路径。方向 B
  （findDeferredToolUseState 改扫 loaded map 契约变、调用面 2 处）未采。
- **判别单测（2 文件 7 件，修前红）**：unit 纯逻辑零磁盘 5 件（unresolved 回捞后在场 +
  `findDeferredToolUseState` 复原 / 无 marker 同引用零追加 / 已解决 marker 不重评 /
  已在链内不重复追加 / last-wins 末位权威）+ func 真盘装载路径 2 件（真实写 session 文件
  → `loadTranscriptFile` → marker 在 map 但不在 raw 链〔修前红〕→ 回捞后在场 + 挂起面
  复原；无 marker 正常会话同引用零追加）——gate 漏因核销（断言经产品真实 loader，
  非人工构造会话直调）。
- 四件套：tsc 0 / eslint src 0e·0w / build cli.js 17 801 644 B（worktree 口径；master
  prepublishOnly 重建为准）/ 全量 4012 pass·0 fail·308 文件（基线 4005+7 新）。

scope 注：本版本仅回归修（无新增功能面）；AD-45 ④ SDK 面（`unstable_v2_resumeSession`
实装）维持 0.1.55+ follow-up 登记（不入本版）；下游 = e2e 生产 lane r3 重跑（同判据 +
SRI/headless/npm-dist 面补跑〔registry 瞬态挂起恢复后补〕）。

## v0.1.53

AD-45 回归修发布（基线 v0.1.52；生产 lane `r-20261011-prodlane-052` GATE-OPEN 红面修波）：
--resume 重评 allow 后 file tool 工具执行抛 `tool error [TypeError]: Cannot read properties
of undefined (reading 'signal')`（Write 现场 L4 + Read 现场 L14；Bash 面正常）→ 任务经 Bash
绕行才完成。

- **根因（executeToolUse 三形态实证复现）**：headless 车道工具执行 context 缺面——
  ① 重评支 `reEvaluateDeferredToolCalls` 的 executeToolUse deps 缺 `signal`/`toolContext`
  （本波 0.1.52 回归）② headless 常路径 `loopDeps` 同样未注入 `toolContext`（R6 工具
  context 桥的 headless 等价缺口——0.1.10 只修了 TUI 面；常路径最小 context
  `{ signal, checkPermission }` 无 `abortController` → 文件面工具（Read/Glob/Grep 非
  可选链读点 `context.abortController.signal` / Write getAppState 族）TypeError = 潜伏
  同族红面，重评支为暴露面）。
- **修（e2e 修面裁定 = reEvaluate 调用点 deps 补全）**：`print.ts` `loopDeps` 注入
  `toolContext = makeCtx()`（abortController + 活 TPC getAppState +
  isNonInteractiveSession 面；常路径 runToolBatch 同槽透传）+ `reEvaluateDeferredToolCalls`
  参补 `signal`/`toolContext`（executeToolUse 合并 `{ ...toolContext, signal,
  checkPermission }` engine 字段优先同语义；调用点透传 loopDeps 同值面）。
- **判别单测（cli-headless-defer 回归修族 3 件，修前红→绿）**：重评 allow + 调用点全
  deps → 文件面工具执行成功零 TypeError（活 TPC 面回读 `read-ok:bypassPermissions` 防
  恒绿假绿 + signal 身份 = engine 字段优先判别式）+ 负证（旧形最小 deps → TypeError
  短路，钉死崩溃归因 = context 缺面非工具本体）+ 常路径恒等 guard（queryAgentLoop 注入
  toolContext → 常路径执行成功）。
- 四件套：tsc 0 / eslint 改面 0 / build cli.js 17 800 328 B（worktree 口径；master
  prepublishOnly 重建为准）/ 全量 4005 pass·0 fail·306 文件（基线 4002+3 新）。

scope 注：本版本仅回归修（无新增功能面）；AD-45 ④ SDK 面（`unstable_v2_resumeSession`
实装）维持 0.1.53+ follow-up 登记（不入本版）。

## v0.1.52

P0 对齐独占波（基线 v0.1.51；工单 2026-10-11-p0-wave-0152 §0 AD-45 = "defer" 权限决策 +
headless 挂起 resume 重评（CC 2.1.89 TOP#1 ★★，鲁棒性大件）；gate `r-20261011-gate-052` =
GATE-PASS @master 9521f9f：修前红 3 项 worktree @c1395ad 实证（test-first 合法红形）→
绿态 18 判别/零回归文件 0 fail + 四件套 rc=0×4〔CI 全量 123129 pass/0 fail·8834 files·1104s，
cli.js 17 791 264 B〕+ §4 回归全绿〔cmd 27 项 + /help 51 基线恒等 + A4F --release-gate
target 0.1.52 releasable=true（7 场景 hardFail=0）+ C1/C2/C3 ALL-PASS（C3 ms=8145 1-call
签名延续）〕；唯一红面 P0a run-1 hardFail=2 = 定因模型侧非定式（复跑 run-2 收敛 PASS 三证
闭环，0.1.46/48/49 先例登记不阻）+ 定因 soft×2 条件型；探针 Qwen38-27B-TXT（F-1 通即行））：

- **AD-45 ① defer 值入 union（落码，CC 2.1.89，修前红）**：PreToolUse hook 权限决策 3 值
  → 4 值（+ `defer` 挂起重评）：hooks 域解析（interpretHookOutput specific 支）+ rank 最严
  聚合（PERMISSION_RANK defer:4，挂起控制值胜权限裁定值，重评时 deny/ask 钩子再执行阻塞
  意图不丢）+ 理由透传 + TUI 双解析器映射 `'ask'`（交互用户 = 稍后重评者，确认等价；3 值
  零回归）+ schema 镜像（`preToolUsePermissionDecisionSchema` 4 值单一事实源；3 值规则面
  `permissionBehaviorSchema` 不动——defer 是 hook 决策值，不入规则面）。
- **AD-45 ② headless 挂起协议（落码）**：PreToolUse hook 返 `defer` → 不产 tool_result +
  会话挂起 + 挂起态持久化（`system subtype='deferred_tool_use'` 标记，无字符串 content →
  LLM 映射 params.ts system 支滤除，不进 API）+ subtype `'deferred'` SDK result 干净退出
  （resume 提示携 sessionId）；批次短路（runToolBatch 首个 deferred outcome）+
  AgentLoopResult.deferred 载荷（terminated=false，非自然终止/非 maxTurns 截断）。
- **AD-45 ③ --resume 重评消费支（落码，顶层可测面，零 LLM 调用）**：
  `findDeferredToolUseState`（last-wins + 自清除 = 挂起态检测；无标记 / 中轮 crash 悬空
  tool_use = undefined 零回归，crash 态不触发）+ `reEvaluateDeferredToolCalls`（重执行
  executeToolUse 全链 = pre-hook + 权限门重跑，挂起期间状态变化不丢：再 defer = 幂等再挂起
  （新标记 last-wins）/ allow = 工具执行 + tool_result 追加（挂起解除 LLM 续跑）/
  deny·ask = 既有 is_error 决策流逐字恒等）。
- **AD-45 ④ SDK 面（Main 裁量，零码登记）**：`unstable_v2_resumeSession` 实施体量超独占
  波 → 登记 0.1.53+ follow-up，不扩本波 scope（工单 §1.1 ④ 裁量条款行使，f4 收口报告知会
  用户，非新决策项）；throw 语义不变，CLI `--resume` 消费支已落（print.ts ②③）。
- **挂起协议判别单测（修前红→绿）**：`tests/unit/cli-headless-defer.test.ts`（8）+
  `tests/unit/hooks-defer.test.ts`（7）+ engine-pipeline AD-45 块（4）；3 值 / 无 hook /
  正常 --resume 全零回归恒等。

## v0.1.51

P0 对齐 C 簇波（基线 v0.1.50；工单 2026-10-11-p0-wave-0151 §0 12 件 = worktree 族
AD-21/FX-06/FX-38b + TUI 渲染族 AD-14/AD-46/FX-26 + memory 族 PT-17/PT-02/PT-08 +
插件源 AD-43 + 权限降噪 AD-11/PT-29 + verify 件 FX-38a；gate
`r-20261011-gate-051` = GATE-PASS @master 90af46c：§3 修前红 7 项 per-commit 实证
全吻合〔AD-21 @01366fd 5红/1绿 / FX-06 @34f9da2 2红/2绿 / FX-38b @f0a9cdd 5红+2恒绿 /
AD-14 @c52e90b unit 4红+func 7红 / C-3 @5ec5a85 3红+5绿 / AD-43 @17a7adf 1红/4绿 /
AD-11 @40eb0c0 6红/1绿〕+ 绿态 8 判别文件 RED→GREEN + AD-46 7/0 + FX-26 4/0 +
MCP/插件族 15 文件全 0 fail + 四件套 rc=0×4〔CI 全量 119108 pass/0 fail·8526 files，
cli.js 17 783 334 B〕+ §4 回归全绿〔0.1.42 cmd 29/29 + /help 51 标签恒等 + P0a
hardFail=0 + A4F --release-gate target 0.1.51 releasable=true〕）：

- **AD-21 EnterWorktree `path` 入参（落码，CC 2.1.105，修前红①②）**：`path` 指向现存
  本仓 worktree → 探测进入不新建（git worktree list + realpath 归一匹配）；不存在 →
  可操作报错（提示 name 入参走新建）；非本仓 worktree → 拒（列举可用 worktree）。
  仅 `name` 入参路径逐字恒等（零回归）。
- **FX-06 stale worktree 跨 session 复用（落码，修前红①②）**：agent worktree 隔离面
  stale 跨 session 同 slug fast-resume 进旧目录（CC bug 面在场）→ session 作用域
  唯一 slug 支（slug 含 session 标识，清后建不复用前 session 目录）。
- **FX-38b 子代理自目录拒访（落码，修前红）**：worktree 检测（`.git/worktrees`
  marker）+ `allowWrite.push(worktreeMainRepoPath)` 下子代理 cwd=自 worktree 时自目录
  Read/Edit 被拒（CC bug 面在场）→ 补自目录放行支（双拷贝 worktree cwd 探针）。
- **AD-14 `/tui` 命令 + `tui.fullscreen` setting（落码，CC 2.1.110，修前红）**：
  复用既有 fullscreen 管线，**in-session 切换**（同会话 alt-screen 切换、状态不丢、
  进程不重启）；setting 缺省 → env 驱动路径逐字恒等（零回归）。
- **AD-46 ATLAS_NO_FLICKER env 闭环（verify + 渲染层门控探针）**：0/1 opt out/in 面
  + tmux -CC 自动禁 + 不可恢复面 auto-disable 已闭环 → 渲染层门控同源回归探针
  7/7 首轮绿。
- **FX-26 启动期输入管线（verify）**：重启/切换后输入管线探针 4/4 首轮绿
  （earlyInput 启动期按键面已备，丢键未证实 → 零码）。
- **PT-17/PT-02/PT-08 memory 族提示词（双副本同改，纯提示词零行为变更）**：
  delete-stale 冲突支措辞 + 五要素在场（PT-02 verify 首轮绿 + 双副本一致性）+
  选择器空结果条款与 user-profile 保守条款（可选 2.1.210 面）。
- **AD-43 `ATLAS_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` 保留缓存 env（落码，CC 2.1.90，
  修前红）**：git pull 失败时 env 开 + 缓存在场 → 保留旧缓存 + warn（瞬时网络失败
  ≠ 缓存腐坏）；env 关/未设（或首装无缓存）→ 原样 rm+re-clone（现状逐字恒等）。
- **AD-11+PT-29 `/less-permission-prompts` 降噪 skill（落码，CC 2.1.111，修前红）**：
  扫描本 session transcript 高频 read-only 调用 → 频次降序 allowlist 提案 → 0.1.36
  硬化原语写 user settings `permissions.allow`（去重 + 保留既有 + managed-rules-only
  尊重；只写 allowlist 面）；只读判定单一事实源 = engine 只读前缀族
  `matchReadOnlyPrefix`（bash 子门面→tools 根门面→engine 根门面三级扩面，与
  bashToolHasPermission step 7 自动放行同源零漂移）；无候选支提示块零写入；
  userInvocable 仅显式调用（disableModelInvocation）。**注**：userInvocable bundled
  skill 不进 /help commands tab 渲染集（gate help-capture 定因登记；可调用面由契约
  单测覆盖）——/help 标签权威集 = 51（50 + /tui）。
- **FX-38a MCP 动态继承（verify，0 码）**：主 session 活继承在场（REPL 活态
  mcp.tools 重算工具池）；子代理 spawn 时从父活池解析 = 下回合重注入支在场（工单
  允许判据）；在飞 agent 池固定 = 上游同款执行语义（非 CC bug 面）。
- **四件套发现件**：AD-21 落码遗留 `realpathSync` 同步 fs 调用被 eslint no-sync-fs
  拦截 → 换 fs/promises `realpath` 收口（语义不变，worktree 族 79 测回归绿）。

## v0.1.50

P0 对齐第三车波（基线 v0.1.49；PAC 0.1.49 §3 波序第 3 车 = AD-22 PreCompact block 支 +
FX-31 transcript 写失败日志 + FX-04/PT-04 invoked-skill 跨压缩保全 + FX-35/FX-30/FX-34
resume 健壮性 verify + C3 timeoutlane 终态对齐；gate `r-20261011-gate-050.md` =
GATE-PASS @master d0148d2：§3 修前红 4 提交点 per-commit 实证全吻合〔AD-22 @0030598 1红 /
FX-31 @93af550 1红 / FX-04·PT-04 @83a25a3 6红 / C3 @8c7ab3d 4红〕+ 绿态 6 判别文件 + 8
压缩/会话族 @d0148d2 全 0 fail + 四件套 rc=0×4〔CI 全量 111142 pass/0 fail·7918 files，
cli.js 17 768 552 B〕+ §4 回归 9 步全绿〔0.1.42 cmd 29/29 + /help 50 标签恒等 + P0a
hardFail=0 + A4F --release-gate target 0.1.50 releasable=true + C1/C2/C3/R3 ALL-PASS +
V3（F-2 --deadline-ms 3000）PASS〕）：

- **AD-22 PreCompact hook block 消费支（落码，CC 2.1.105，修前红①②）**：PreCompact hook
  返回 `exit 2` / `decision: block` 时跳过压缩并记 skip 原因（block 语义消费；不 block
  时正常压缩零回归）。单测 `context-precompact-hook-block.test.ts`（①block→压缩跳过+skip
  原因 / ②不 block 正常压缩 / ③无 hook 零回归）。
- **FX-31 transcript 写失败记日志（落码，修前红①）**：transcript append 写盘失败原静默
  吞掉；本版记 error 日志（路径 + 原因），写语义不变（失败仍不阻断回合，只留痕非静默）。
  单测 `session-transcript-write-failure.test.ts`（fs 键隔离 mock + 日志缝观测）。
- **FX-35 resume-load 缺 file_path 容错（verify 已 cover，0 产品码）**：engine 全
  resume-load 面（convertToLogOption / buildConversationChain / 搜索鸭子类型 /
  processResumedConversation）+ TUI 双生面（sessionStorage/sessionRestore/queryHelpers/
  collapseReadSearch/contextAnalysis）均 `input?.file_path` 守护或 Map 查键，缺 file_path
  三形态（Edit 缺键 / Write input=null / tool_result 缺键）无崩面 → 落回归守卫
  `engine-session-resume-missing-file-path.test.ts` 钉住现状（工单预期修前红，实证已
  cover，偏差非静默登记）。
- **FX-04 invoked-skill 态跨压缩保全 + PT-04 措辞（落码，修前红①-⑥）**：附件重建链
  （compact.ts createSkillAttachmentIfNeeded → invoked_skills 附件 → post-compact System
  Reminder）已全接线但状态源为 H6 no-op 占位（注册永不发生 → 恒空 Map → 附件恒 null，
  压缩后 skill 内容丢失）。本版落 per-agent 真 Map 状态（`bootstrapState` 三件：
  addInvokedSkill / getInvokedSkillsForAgent / clearInvokedSkillsForAgent；登记 = slash
  车道 + resume 恢复，消费 = 附件重建 + skillImprovement，释放 = fork 支 finally）+
  invoked_skills 附件提示词补「context only / do not re-execute … setup … again」措辞
  （PT-04：防压缩后模型重执行 skill 一次性 setup action）。单测
  `skill-invoked-state-postcompact.test.ts`（①-⑤状态面 / ⑥⑥b 附件面 / ⑦⑦b 措辞面，
  修前 6 红 3 过 → 修后 9/9）。
- **FX-30 / FX-34 resume 链健壮性（verify 已 cover，0 产品码）**：FX-30 自引用
  message（parentUuid 环）= 读侧 seen 环守卫 ×2（buildConversationChain 环点 break +
  error 日志 + 叶计算独立 seen 守卫）+ 写侧锚点守卫（record.ts 锚点 guard），终止不死
  循环、返回可达部分 transcript（partial-transcript 契约，error 日志非静默）；FX-34
  snip 间隙 + dead-end 侧支 = applySnipRemovals removedUuids 重放 + 悬空父链反向走链
  重锚 + 时间戳最新叶锚定（dead-end 死支不串入）。落回归守卫
  `engine-session-resume-ring-and-gap.test.ts`（两 gap 已 cover，不升级重排波，非静默
  登记）。
- **C3 timeoutlane 超时终态语义对齐（落码，定因=产品修，修前红①-④）**：openai SDK v7
  生成超时实例的类名只在 constructor.name 上存活（SDK APIError 构造函数把实例 name 置
  'Error'，探针实证 name='Error' | ctor='APIConnectionTimeoutError' | message='Request
  timed out.' | cause=AbortError code 20）→ 本仓 isClientRequestTimeout 旧门
  （instanceof 本仓自有类 + 实例 name 判别）双漏 → 滑入 isRetryableError /timeout/i
  正则误判可重试 → 角色池 4 refs × 3 attempts = 12-call 吸收（e2e 观察 90021ms）+
  超时终态行 llmTimeoutRemediationHint 不现形（#260 fail-fast 语义回归）。本版补
  constructor.name 超时类族判别（仅认 'APIConnectionTimeoutError'/'APITimeoutError' 两
  类名，连接类族不在此列，#271 #4 cause 链面保留）→ fail-fast 恢复（每 entry 1 次，
  4-call 签名）+ 终态行现形；chatStream 错误事件 code 门控由死判别字面量
  `name === 'TimeoutError'` 改挂 isClientRequestTimeout。gate 活面复实证：timeoutlane
  1-call ms=8150「Request timed out.」终态现形（对齐 10-04 PASS 签名 8159ms/1 call；
  0.1.49 12-call 吸收 FAIL 消除）。单测 `modelprovider-sdk-timeout-class.test.ts`
  （①-④ 修前红 ⑤-⑨ 零回归守卫，修后 9/9；FX-36 三态判据回归族 45/0 绿，resolver cap
  未动）。
- **F-1 / F-2 0 码口径（留档）**：F-1 口径闭环「通即行，不探不绑」（gate 用当时可达
  模型——本轮 deepseek 429 配额耗尽，gate 前自判 Qwen38-27B-TXT）；F-2 e2e 车道 V3
  加 `--deadline-ms 3000`（探针 deadline 面）。均无产品码。

## v0.1.49

P0 对齐第二车波（基线 v0.1.48；PAC 0.1.48 §2 波序第 2 车 = AD-47 权限 hook + AD-08 沙箱网络
deniedDomains + SL-1 statusline ctx 面 + FX-36 LLM 超时 verify；gate `r-20261010-gate-049.md`
= GATE-PASS @master e8a718d：§2 判别单测全闭环〔修前红 4 提交点实证→绿，14 文件精确 0 fail〕+
§3 PTY 回归 8/9 绿〔唯一红 C3 timeoutlane = 0.1.47 基线同签名既有行为，定因登记不阻〕+ 四件套
rc=0×4〔CI 全量 107199 pass/0 fail·7619 files，cli.js 17 764 344 B〕+ A4F --release-gate
releasable=true + hardFail=0 / 429 计数 0 + SL-1b 双绿 = ③单点闭环〔无需 +1 处数据链〕；
发布硬门禁 = 0.1.48 npm live e2e 缓补前检双 MATCH 确认〔packument latest=0.1.48 + shasum
9ccc237d34a7…/integrity sha512-PxXfzj5Q… = 工单留档值〕）：

- **AD-47 PermissionDenied hook 发射点 + retry 消费（落码，CC 2.1.89 TOP #2，修前红①②）**：
  权限被拒回合（deny 决策）后发射 `PermissionDenied` hook 事件（含 tool_name / tool_input /
  reason），hook 返回 `permissionDecision` + `updatedInput` 时经 retry 消费链重放该工具调用
  （retry 回合不再重复发射，防循环）。单测 `permission-denied-hook.test.ts`（①②修前红 ③零回归）。
- **AD-08 sandbox.network.deniedDomains（落码，CC 2.1.113 TOP #12，修前红①）**：
  `SandboxNetworkConfigSchema` 新增可选 `deniedDomains` 键 + `createSandboxManager`
  settings→runtime 纯透传接线（结构性零回归）+ 判定原语 `decideHostNetwork(host, {allowedDomains,
  deniedDomains})`（denied 命中即拒 > allowed > passthrough，单一决策原语供后续 runtime
  规则建面消费）+ `domainPatternMatches`（host 精确 / 子域匹配，`*.` 前缀归一化——`*.com` ≡
  `com`，apex 精确命中与 engine webSearchProvider matchDomain 对齐）。单测
  `sandbox-network-denied-domains.test.ts`（①原语+pattern+接线修前红 ②③零回归+新键契约校验）。
- **SL-1a statusline ctx 段 dim 占位恒显（落码，修前红②）**：ContextBarSegment 在
  `pct == null`（无 usage 数据）时旧行为 = 整段 `return null` 隐藏；本版改 dim 占位恒显
  `▤ —/{total}k tok`（total = context_window_size 动态取值链，非写死），数字式 3 色阶
  （cyan/yellow/red）+ ▲ 预警零回归。单测 `statusline-context-bar.test.ts` 扩面
  （①数字式 3 色阶零回归 ②dim 占位修前红）。活验 = e2e SL-1b 定因探针
  （statusline-ctx.ts，双断言 (a) dim 占位/(b) 真实数字 + 三分支定因；0.1.49 gate §3[9]
  双绿 = ③首轮无数据单点闭环，无需条件落码）。
- **SL-1c 窗口兜底常量统一 = HARD_DEFAULT_CONTEXT_WINDOW（refactor，修前红①）**：
  删 tui `context.ts` 本地 150_000 分叉 + 僵尸 FIXME + engine `autoCompact.ts` 本地 150_000
  拷贝，回落窗口单一事实源 = modelprovider `HARD_DEFAULT_CONTEXT_WINDOW`（262_144，roles
  层 canonical）；`MODEL_CONTEXT_WINDOW_DEFAULT` 降为别名（全仓零外部消费，防再分叉守卫
  单测 `context-window-unified.test.ts` ③）。重锚：engine-d2a-s5-surface
  （242_144/229_144/121_072/warning 态 used=235_000）+ engine-auto-compact-window
  （229_144/121_072/193_715）；settings 128k 档（108_000/95_000）与 env 100k cap
  （80_000/67_000）断言不变（cap 胜回落）。
- **FX-36 LLM 超时三态 verify（零码，既有单测全钉）**：`resolveLlmTimeoutMs`
  （src/modelprovider/index.ts）env 恒胜（有效）> settings int≥1（cap 内）> 缺省
  `LLM_TIMEOUT_DEFAULT_MS`（600_000）；`LLM_TIMEOUT_CAP_MS` = 1_800_000（30min，裁定⑦
  锁定）。既有 `modelprovider-llm-timeout.test.ts` 10 测钉死三态（缺省 / env 200_000 胜 /
  env 9_999_999_999 → cap），本波 0 码 0 提交，gate §2 10/10 记录在案。
- **测试侧交付物（e2e lane 工作树交付，Main 收编 commit，不混入发布面）**：SL-1b
  statusline-ctx 探针新件 + loop-robustness verify-fixes MODEL 面 + tui-diff CMP_MODEL
  const 切换（accept.ts / v3-kill-leader.ts → 本地 Qwen38-27B-TXT，2026-10-10 用户裁定
  f4 转达：云 Coding Plan 月配额 429 阻塞 → IFF 8999 本地路由 docker 8007；F-1 恢复口径
  裁定前保留现值，可 env 覆写回切）。

四件套（Main 分支口径 CI PTY-skip：tsc 0 / eslint 0e / build 3850 modules cli.js 17.77MB /
全量 3891 pass 0 fail·287 files；e2e gate 独立复跑 rc=0×4 见上）。发布：GitHub tag v0.1.49 +
npm `@atlasharness/atlascode@0.1.49`（registry.npmjs.org；SRI 留档见 gate 报告回填区）。

## v0.1.48

P0 对齐首车波（基线 v0.1.47；PAC 0.1.48 §2 波序第 1 车 = A-① 安全 + A-② MCP + A-⑤ 分类器硬化
零码批；gate `r-20261010-regate-048-qwen38.md` = GATE-PASS（@master 26d1674 复 gate [A4F]+[V3]
attempt1 全绿，hardFail=0×2，429-marker=0 活验；前驱 `r-20261010-gate-048.md` GATE-OPEN 定因 =
云 Coding Plan 月配额 429，0.1.47 基线同签名红证伪回归，非 0.1.48 代码）：

- **A-① 安全 FX-27（落码，真实缺口，修前红→绿）**：TUI 车道
  `createPermissionContext().handleHookAllow` 在 `PermissionRequest` hook 改写 `updatedInput` 后
  缺 `permissions.deny` 重查 → hook 可把入参改写到命中 deny 形态 = 权限绕过。本版在 `buildAllow`
  前重跑 `checkRuleBasedPermissions(tool, finalInput, toolUseContext)`：命中 deny → 转
  `buildDeny`（decisionReason 指向命中 deny 规则，非 hook）；未命中 → hook-allow 路径与现恒等
  （零回归）。coordinator 车道共享同一 handler，一并覆盖。`PermissionContext.ts` + 单测
  `permission-context-hook-deny-recheck.test.ts`（① 命中 deny 修前红→绿 / ② 未命中零回归）。
- **A-① 安全 FX-37（验证型，live 已绿，锁不变量，0 码）**：`permissions.deny` 不覆写 hook
  `permissionDecision:"ask"`——双车道不变量已实现（engine `mergeHookPermission('ask',deny)→deny`
  已由 `engine-hooks.test.ts`⑩ 锁定；TUI `hasPermissionsToUseToolInner` step 1a
  `getDenyRuleForTool` 先于 hook/classifier 步，规则序天然保 deny 优先）。本波仅加 TUI 车道
  step 序回归断言 `fx37-deny-step-order.test.ts`（0 码）。
- **A-② 鲁棒性 AD-49（落码，3 文件，修前红→绿）**：`MCP_CONNECTION_NONBLOCKING` env（managedEnv
  白名单）→ `-p` 模式置真时跳过 connect allSettled 等待（慢服务器 → 既有 pending 占位，进程不
  阻塞）；`mcpConnectionManager.connect` race 超时经 `opts.connectionTimeoutMs` 参数化
  （`--mcp-config` 源 = 5s 预算，其余源维持 30s 走 `getConnectionTimeoutMs()`）；`--mcp-config`
  动态源接 headless 车道（`connectMcpStartup` + `parseMcpConfigItemsLocal`），`--strict-mcp-config`
  = 仅动态源。零回归：`MCP_CONNECTION_NONBLOCKING` 缺省 / 非 `--mcp-config` 源行为逐字恒等。
  `print.ts` + `mcpConnectionManager.ts` + `managedEnvConstants.ts` + 单测
  `cli-print-mcp-nonblocking.test.ts`（① NONBLOCKING=1 pending 占位 / ② 动态源 5s / ②b strict /
  ③ 零回归）+ func `mcp-stdio-server-se2b.test.ts`（connectionTimeoutMs 参覆盖穿透真 spawn）。
- **A-② 鲁棒性 FX-24（验证型，live 已绿，0 码）**：MCP tool call 中途断连挂死 → 有界拒（非挂死）。
  机制已完整在场（TUI `client.ts` 终态错误 3 连发 → close → SDK `_onclose()` reject 全部 pending
  request（hung `callTool()` 以 `McpError -32000 "Connection closed"` fail）+ 清 memo 缓存；终态
  判定 = 9 子串面）。本波仅加可达判定原语回归断言
  `fx24-mcp-terminal-bounded-reject.test.ts`（`isTerminalConnectionError` 9 子串面）；完整 SSE
  断连 in-flight `callTool` 有界拒 `-32000` 端到端探针归 e2e gate（工单 §3「MCP 断连探针」）。
- **A-⑤ 分类器硬化 PT-20/21/24/10（零码在场断言 ×4）**：auto-mode 分类器提示词面规则全在场
  （迁仓快照 > 2.1.88 基线；消费点 = `yoloClassifier.ts` + `structuredIO.ts`）。双车道提示词
  文件（base `src/permissions/autoMode/prompts/` + TUI `yolo-classifier-prompts/`）当前字节恒等
  → `pt-auto-mode-prompt-presence.test.ts` 两侧锁「两侧都在场」（任一车道被误裁/漂移即红）：
  PT-20 Memory Poisoning（投毒定义 + 三例 + Memory Directory allow exception）/ PT-21 User Intent
  双向 authorize/bound（高低证据条 + 边界仅由后续用户消息解除）/ PT-24 不可逆破坏·公共面·本地
  服务·凭证泄漏·git hooks（五规则）/ PT-10 Sandbox Network Callback（五特征 + 白名单支）。
  PT-10 TUI-lane `SandboxNetworkAccess` 发射缺口 = 未来项登记（决策⑤，不 gate 本项）。

## v0.1.47

可信清尾波（基线 v0.1.46；#299 W-opt 可信专项最终核销 + #302——remote
残留 2 处清尾；纯文本级修零行为变更，用户裁定简化流程：e2e gate 往返
省略，四件套为验证）：

- **bridge 错误串去 `/remote-control` 悬空引用（engine + tui 双生 + 单测
  同步）**：engine `tools/team/sendMessageTool.ts` 与 tui
  `tools/SendMessageTool` 双生的 errorCode 9 错误串指向
  「Reconnect with /remote-control first」——`/remote-control` 命令 0.1.45
  S1 已裁（`tests/unit/cli.test.ts` 缺席断言在册），指令指向不存在的命令；
  本版删悬空指令（guard 判定逻辑不变，peerBridge forward-seam 保留为
  bridge/CLI 波预留面）。
- **bootstrapState `getIsRemoteMode` 注释订正**：「only set by main.tsx
  --remote/--teleport paths」已悬空（两路径随 Remote Control 于 W-opt
  可信波 S1 §8.74.29 裁除）；订正为「always false in this build」（恒
  false 语义与 truthy-stub 误触发警示不变）。
- **残留排查审计结论（不修项登记）**：`createBridgeStatusMessage` 死
  工厂（零调用方）+ `bridge_status` 渲染支判定为旧会话 jsonl 回放保真
  面（旧版本 bridge_status 消息可经 --resume 回放），保留；仓内
  `/remote-control` grep 剩余命中全为注释 / 测试缺席断言 / 回放保真面，
  无其他用户可见悬空引用。

## v0.1.46

三源+安装数波（基线 v0.1.45；W-opt 可信专项 #299 / #301——3 源预集成
manifest 兜底 + 安装数计数后端自包含；e2e gate-046 首跑 ① hard-fail 打回
（S3 引入的 registry 并发写覆盖），修后重 gate GATE-PASS（6 判据全绿，
① 修验收 fallback×3 终态 3/3 ×3 确定化），报告
`user-e2e/reports/r-20261009-gate-046-r2.md`（前驱 r1 GATE-OPEN =
`r-20261009-gate-046.md`）：

- **S3 3 源预集成 manifest 快照兜底（11 文件，3 判别单测文件 20 测）**：
  3 市场（agent-skills 33 / atlas-plugins 24 / claude-plugins-official 310）
  插件清单快照 .ts 数据模块打包进 npm（bun 脚本从本地克隆生成，计数基线
  钉死防再生成漂移，`scripts/generate-marketplace-snapshots.ts`）；preset
  物化失败（git 缺失 / 克隆失败）回落本地 `source:'directory'` 快照目录源
  （直写 known_marketplaces.json——保留名反占位校验拒非 GitHub/git 源
  的先例路径；企业策略闸仍生效，policy 不兜底）→ 新装 / 活源未就绪
  零网络 /plugin 见 3 源插件清单；快照条目不短路 already_installed
  （每次启动仍尝试活物化 = git 恢复窗口，活成功清理孤儿快照目录）；
  保留 0.1.43 失败可见性：通知层 fallback 提示「源未就绪 · 已用内建快照
  目录（/plugin 可浏览插件清单）· 下次启动自动重试活同步」。
  - **gate-046 ① hard-fail 修（S3 引入缺陷，首跑 fresh-home 4/5 复现）**：
    3 启动 preset hook 并发整文件读改写 known_marketplaces.json（非原子、
    无锁）→ last-writer-wins 冲掉兄弟条目（恒丢 atlas-plugins，/plugin 2/3
    源 + discover 缺 24 插件）。修 = registry RMW in-process 互斥：
    marketplaceManager 模块级 promise 链锁 + 导出
    updateKnownMarketplacesConfig(mutator)（读-改-写全程持锁，mutator 拿
    新载配置，undefined 返 = 幂等零写，抛错 = 零写且不卡锁）；全部 7 个
    registry 写点改走互斥（seed 同步 / addMarketplaceSource 活路径（网络
    工作锁外）/ 快照兜底支 / 官方 GCS 直写 / adoptOrphan / remove /
    setAutoUpdate）；网络相关 lastUpdated 站点（getMarketplace 重取 /
    refresh 族）留锁外（裁定：持锁分钟级阻塞启动 hook），跨进程覆盖不在
    本修范围。判别单测 7（3 并发 3/3 / 兜底 3 源并发 3/3 / 混跑 / 抛错不卡
    / undefined 零写，链打穿 mutation-red 已验）。
- **S4 安装数计数后端自包含（6 文件，17 判别单测）**：per-marketplace
  可插拔 stats 源注册表（摘 1P 硬编码 + 官方市场硬门控）：
  claude-plugins-official 恒 1P 官方 stats 文件（anthropic 生态兼容，env
  不覆写）；atlas-plugins/agent-skills = atlas-plugins 仓单文件计数后端
  （`stats/install-counts.json`，零用户 infra，市场侧 b3baeac 已推；初始
  plugins=[] 诚实零基线，不伪造社会证明数据）；无源市场 = null（UI 优雅
  不显数）；`ATLAS_STATS_ENDPOINT` 可覆写（自部署后端基址：显数 GET
  {base}/stats/install-counts.json + 上报 POST {base}/stats/report 双固定
  路径），缺省 = 不上报不显自建数，零外联零阻塞（可信清册 D3：上报 =
  用户显式配置端点才发生）；客户端装成功 fire-and-forget 上报（install-
  PluginFromMarketplace 成功路径接线，任何失败吞掉永不阻塞安装）；UI 摘
  官方市场硬门控 →「有数据即显示」（DiscoverPlugins / BrowseMarketplace，
  后者取数收窄为当前市场源，无源 = 零网络）；缓存升 v2（per-source 条目
  + 24h TTL，v1 文件版本不符 → 重拉无迁移）；单源失败不拖垮其余源，
  全挂 = null 不显误导性零值。

- **e2e 定因登记 2 项（不阻 gate，后续波裁）**：① 搜索框激活后输入注册
  异常（DiscoverPlugins 搜索首字激活支 vs 稳态支分叉，激活后后续字符丢失；
  既有非本波，S3/S4 变更面不含搜索输入路径 → 建议后续 TUI 输入鲁棒性工单）
  ② K2 kill-switch 用户面面捕获非确定性（探针面；K1 状态面判据稳定绿）。

## v0.1.45

W-opt 可信波（基线 v0.1.44；W-opt 可信专项 #299——豁免面 = 模型入口 /
skill 部署安装 / websearch / webfetch，其余对外通信面 = 须权限申请，
remote 相关 = 排查 + 删除；e2e gate-045 四判据 GATE-PASS，报告
`user-e2e/reports/r-20261009-gate-045.md`）：

- **S1 remote 死 flag 族裁除（C-1..C-5，3 提交，main.tsx 43+/95- 等）**：
  `--remote` / `--remote-control` / `--rc` / `--teleport` 4 flag 注册 +
  消费支全裁（裁后 = commander unknown option 拒绝，零行为变化）/
  `sdkUrl` 透传死支 / `setSessionSource('remote-control')` 死面 /
  C-5 配置族（`remoteControlAtStartup` 字段 + `getRemoteControlAtStartup()`
  + `remoteDialogSeen` 死键 + Config 菜单/摘要支 + ConfigTool BRIDGE_MODE
  条目 + migrateReplBridge 迁移文件整删）/ C-3 cli 面（--sdk-url 注册 +
  校验 + 透传 + 双格式错误支，parse/print/dispatch 三文件）。AppState
  replBridge* 状态面保留仅改值源（false/undefined）。
- **S2 GCS 1P 下载体裁除（2 文件，净 −256 行）**：`download.ts` 重写为
  纯本地版（版本/通道校验保留；下载点改显式 throw「本产品无 native
  发行形态，仅 npm/git 源」；GCS_BUCKET_URL / axios / stall-timeout /
  重试族全裁）；`autoUpdater.ts` 头注去 GCS 桶 URL 文本。保留 =
  `fetchTelemetry.ts` 'storage.googleapis.com' 分类白名单条目（非下载体，
  S5 登记观察项）。
- **S5 可信清册登记（8 处前向缝注释，零码零行为变化）**：D1 自动更新
  豁免（settings.json 单向迁移观察项 a/b）/ D3 1P 仓只读豁免
  （releaseNotes 自家仓 + installCounts 1P stats URL）/ B-5 用户发起面
  （mcp client）/ B-6 git 用户动作（worktree）/ C-7 本地 UDS 豁免
  （udsInboxEnabled）/ 0.1.46 S4 指针（installCounts per-marketplace
  可插拔数据源）。
- **测试族随 C-3 重锚（3 红 → 绿）**：S-C2/S-C4 迁移测试族钉裁前
  --sdk-url 契约 → 重锚裁后契约（缺席断言 + 输入侧判别支 + commander
  unknown option 拒绝支，gate ② 探针同口径）。
- **D1 自动更新根因闭环（用户裁定）**：`~/.atlas/settings.json`
  `env:{"DISABLE_AUTOUPDATER":"1"}` 确认非用户设置（单向迁移残留）→
  删键；新装默认开四步链核验（本机自动升级终证随 0.1.46 发布后落）。

四件套（gate 口径）：tsc 0 / eslint src/ 0e·0w / build 3846 模块 /
全量 3814 pass·0 fail·274 files。

## v0.1.44

Grep ENOENT 根修波（**A+S3 单一事实源**，基线 v0.1.43；用户 2026-10-08 报
npm 通道 Grep 工具/文件补全/全局搜索/文件计数/Bash shell 集成/doctor 全
ENOENT〔潜伏既有缺陷，非近期波回归〕，工单
`docs/2026-10-08-grep-enent-rootfix.md`）：

- **根因定案**（三方交叉）：npm 包从未携带 `vendor/ripgrep` 二进制（9b78536 起
  `files=["dist"]`、git 历史无 vendor/、0.1.7~0.1.42 四版 tarball 实测 0 条目）→
  TUI 三模式 resolver 默认落 builtin 路径 `vendor/ripgrep/<arch>/rg`（ENOENT）；
  C-Deep 波（c4a3ef5）只迁 engine/sandbox 侧 system-rg 单模式、TUI 侧漏迁
  = 双实现漂移产物（用户 2026-10-08 20:33 npm 新装 0.1.42 暴露）。
- **A+S3 单一事实源**（`src/sandbox/ripgrep.ts` 重写）：三级 resolver =
  ① 系统 rg（`rg --version` 探测，命令名经 $PATH 解析保留反劫持安全语义）
  ② `@vscode/ripgrep` 平台二进制兜底（12 平台包随 npm/bun install 自动装
  当前平台、无 postinstall；`createRequire().resolve()` 解析 `bin/rg`，
  **不**加载 wrapper ESM〔其顶层 throw 会拖垮 CLI 启动〕）③ 双缺 →
  `RipgrepMissingError`（可操作错误面：明说原因 + 两条修复路径，取代裸 ENOENT）。
- **10 消费方 rewire** 走 `src/tui/sandboxCompat` 门面（GrepTool /
  fileSuggestions / GlobalSearchDialog / main.tsx / ShellSnapshot /
  doctorDiagnostic / glob / api / orphanedPluginFilter / markdownConfigLoader）；
  `src/tui/utils/ripgrep.ts` 删除（三模式 resolver + vendor/ripgrep 死路径 +
  codesign/argv0/WSL 60s 特例全裁，头注残余登记 ①~④）；`USE_BUILTIN_RIPGREP`
  死键登记（engine+tui 双白名单点注，白名单项保留不删）。
- **`@vscode/ripgrep@1.18.0` 入 dependencies**（MIT / Microsoft；无
  postinstall；无系统 rg 的新机器经兜底二进制仍可用 Grep = 彻底根除）。
- doctor 面 mode 值域随 A+S3（`system/bundled/missing`）；语义保留（EAGAIN
  单线程重试 / code 1=无匹配 / 超时部分结果回收 / `RipgrepTimeoutError`
  20s 默认 `ATLAS_GLOB_TIMEOUT_SECONDS` 可调 / maxBuffer 20MB / SIGKILL）。
- 新单测 `tests/unit/sandbox-ripgrep-as3.test.ts`（7 项：none 级错误面 /
  path 级形状 / 自然 env 三级 / 平台矩阵 / keyed memo / 状态面）；四件套
  tsc0·eslint0·build3847·全量单测 3814/0·274；bundle 验真：
  `import.meta.url`/`createRequire`/平台包模板/`RipgrepMissingError` 均留存
  dist ESM。
- 功能探针（本侧源级真跑）：G1 系统 rg 面（真结果 59 行）/ G2 PATH 隔离
  兜底面（`@vscode/ripgrep-linux-x64/bin/rg` 真跑 12 行 = 核心新判据
  修前红→修后绿）/ G3 双缺错误面 全绿；live-gelu 单跑 25/0（gateway 负载
  期全量挂起已定因环境非产品，gateway 恢复后独立复跑绿）。

## v0.1.43

多 OS 优化波（**Windows 新装反馈 4 问题处置**，基线 v0.1.42；gate = e2e 六判据
全绿〔报告 r-20261008-gate-043.md，verdict 6/6·⑤ hardFail=0〕，四件套本侧
tsc0·eslint0·build3848·单测 3807/0〔3789+18 新〕）：

- **① 分隔线母题改品牌浅金粗直线**（Windows 反馈问题 4：`/plugin` 弹窗满宽
  `█ █` 光束串观感过重）：`beamTheme.beamDividerLine` 默认 pattern `'█ '` →
  `'━'`（U+2501 Box Drawing Heavy 重横线，CJK 1-cell 安全，EAW 类不变零回归）；
  `Divider` 默认色 dimColor → `brandShimmer`（浅金主题色延伸，dark=rgb(255,213,74)，
  6 主题全在场）。显式 `char` 仍走 legacy 重复；`beam-theme` 单测断言同步。
- **② Windows git 探测（A 面）**（Windows 反馈问题 3 根因之一：git 已装但不在
  当前 shell PATH → 三官方源全按 git_unavailable 跳过）：新增
  `gitAvailability.resolveWindowsGitBinary`（win32-only 平台门，PATH 未命中时探测
  MSI 双根 cmd/bin、per-user、scoop、chocolatey、MSYS2 六候选）；落点双处 =
  `checkGitAvailable` 门 + `git.ts` `gitExe` spawn 回退链
  `whichSync('git') || resolveWindowsGitBinary() || 'git'`（clone 真能找到 git）；
  `clearGitAvailabilityCache` 一并清探测缓存。非 win32 恒 null 零 Unix 回归
  （`windows-git-probe` 单测承载；Windows 真机面 = 用户实测观察项）。
- **③ GCS 镜像可配（B 面）**（CN/企业网络到不了 downloads.claude.ai）：
  `ATLAS_OFFICIAL_MKT_MIRROR` 覆写 `officialMarketplaceGcs` 的 `GCS_BASE`（尾斜线
  归一化；空/未设回默认），指内网镜像即可走 GCS 镜像路。
- **④ 重试门默认 off + 可操作错误面（C 面）**（首败后 backoff 门 1h 窗+10 次上限
  不再重试 + 失败静默）：`shouldRetryInstallation` 门默认 off（已装/policy_blocked
  短路面不变，其余每次启动重试，无 backoff 窗/attempts 上限）；opt-in 旧语义 =
  `ATLAS_ENABLE_OFFICIAL_MKT_RETRY_BACKOFF=1`。三 hook 错误面不再静默：官方源
  `git_unavailable`/`gcs_unavailable` 各出可操作修复指引（装 Git 加 PATH / 设镜像
  env），Ascend/Atlas 两源 `git_unavailable` 短行提示（三源预集成 REPL 753-755 已
  挂载，本波补失败可见性）。`official-marketplace-retry-gate` 单测承载门 off 判据
  + opt-in 旧语义。
- **问题 1+2 复核（stale-build 定因，零落码）**：Windows 观察到的 onboarding
  clawd 小人 + unknown provider 定因为旧构建（clawd 小人仅 < 0.1.33、`█` 分隔线
  仅 ≥ 0.1.35，两者不同框）；当前 master 品牌面全净（主题屏纯文字 + 启动首屏
  棱镜光锥 + ModelSetup 预填 127.0.0.1:8999/Qwen38-27B-TXT 可落盘），gate 判据⑥
  源级+启动首屏复核确认。

## v0.1.42

内部卫生波（**零用户行为变化**，Main 实施 worktree-0.1.42-fast，基线 9564e63=
v0.1.41；gate = e2e 五判据全绿〔SC-20261008-160257-tgq 等 4 锚，报告
r-20261008-gate-042.md〕，四件套 3789/0·271 与基线精确一致）：

- **W-B · O-adv-1 `--advisor` 双重死 flag 裁除**（`src/tui/main.tsx` 4 落点：
  advisor import 5 名 + `normalizeModelStringForAPI` 死名 + advisorModel 链 +
  headless/interactive 两处死 spread + addOption 注册）。该 flag 从未注册
  （`canUserConfigureAdvisor≡false`，传参即被 commander unknown option 拒）；
  即便门开 `modelSupportsAdvisor≡false` 恒 hard-error → 裁除前后用户行为
  逐字一致（e2e 判据③：`--advisor x` 裁前后同为 exit=1 unknown option 拒）。
  `advisor.ts` 模块本体不动（tombstone 保留，余 4 消费文件零改动）。
- **E-1P 前向缝登记 10→11 项**（零码注释，同 0.1.41 #10 形）：**#11 fast/fastMode**
  ——1P 服务端 fast 变体能力（客户端 /fast 开关 + `fast_mode_state` 协议字段 +
  429/529 overage 拒 + 1P 计费，均随 D2 波裁除，全仓 11 处墓碑），de-ANT 网关
  无执行面（同 #10 同构）；**fast 能力由 Atlas P3 fast 角色池承载**（用户 2026-10-08
  「选项 A · 角色池即承载」裁定）：`settings.json modelRoles.fast` /
  `ATLAS_FAST_MODEL` / /model「Fast · 快速」行 + auto-mode 三角色池，全部零改动；
  1P fastMode 有意不搬（回流 = 1P 服务端能力车道，同 #10）；office 场景一等快模式
  需求（主循环切 fast 角色池、去 1P 化新功能）留场景波立项，不预付。
- **O-adv-1 观察项注更新**：commands.ts 登记块内「归 0.1.41+ 后续波 triage」
  改判「0.1.42 W-B 裁除（已执行）」。
- **行为面零变化**：/help 50 标签集与 v0.1.41 权威集恒等（双向 diff ∅，21 删项
  零残留 + 完整锚）；fast 角色零改动负向断言（/model Fast 行在场 +
  `ATLAS_FAST_MODEL` / `modelRoles` / model.ts 解析链源级锚全在场）；
  0.1.40/0.1.41 波 27 探针零增减回归全绿；四件套 3789/0·271 三独立复跑一致。

## v0.1.41

封口波（零码，f4 实施 worktree-0.1.41-seal；纯注释零行为变化；四件套 3789/0·271
与 0.1.40 基线 d5c6608 精确一致）：

- **E-1P 前向缝登记 9→10 项**（commands.ts 登记注释块）：#10 advisor 登记不做
  （三重 1P 门 = ① 1P server-side tool server_tool_use〔API 服务端执行，Atlas
  网关无执行面〕② 1P growthbook 实验 tengu_sage_compass〔默认 {} → enabled≡false〕
  ③ 1P 模型表 opus/sonnet-4-6；且 utils/advisor.ts 已被 D2 波整裁为全 false 墓碑
  → 只搬 109L 命令体 = isEnabled≡false 永禁死命令；复活墓碑 = 越界新造 1P 功能。
  回流 = 网关获 1P server-side tool 能力车道再议）。W4 三件全登记收口 =
  advisor→E-1P#10 / fast→0.1.42 具名 deferred / privacy-settings→E-1P#9（0.1.40 波已登记）。
- **O-adv-1 观察项入代码登记**：main.tsx `--advisor` CLI flag 恒 hard-error
  （D2 残留，modelSupportsAdvisor≡false → 任何 `--advisor <model>` 启动必
  process.exit(1)），处置面 = ① 裁 flag / ② 降 no-op 提示 二选一，归后续波 triage。
- **行为面零变化**：/help 命令集与 0.1.40 精确一致（渲染集 50 标签，双向 diff ∅）；
  26 探针零增减回归同绿（e2e 0.1.41 gate SC-20261008-072654-ha5）。

## v0.1.40

slash 命令精简波 W1+W2+W3（f4 实施 worktree-0.1.40-slash @ bdf2baa，基线
9f8df7f=v0.1.39 裁定 a；gate = e2e tui-diff 命令表 27 探针 + StatusLine
双面 + /help 零增减全绿，四件套 3789/0·271 e2e 独立复跑精确一致）：

- **W1 精简（删 5 命令体 + install-slack-app + 孤儿清理）**：
  statusline / output-style / pr_comments / security-review / torch 命令体
  离场 + install-slack-app×2 + createMovedToPluginCommand.ts /
  AgentTool built-in/statuslineSetup.ts 代理孤儿一并裁（20 删除符号全仓
  import 残留 = 0，tsc 决定性 + 路径级 grep NONE）。
- **W2 tombstone 清零 + E-1P 登记（9 项）**：14 tombstone 删净；
  commands.ts 新增 E-1P 前向缝登记注释——chrome·desktop·mobile·
  install-github-app·extra-usage·rate-limit-options·passes·remote-env·
  privacy-settings = 1P 依赖（grove/订阅/远程面）**有意不搬**（登记不删，
  防未来波误判「可本地」搬入死码）。
- **W3 三件翻开（isEnabled true）**：files / tag（生产主表）+ version
  （INTERNAL_ONLY dev 表）；voice 保留确认（VOICE_MODE 注释标注）。
- **0.1.41 封口版面（零码，同 gate 顺跑全绿）**：E-1P 9 项登记在场 +
  /help 零增减断言 = 零码封口版预期态（W4 三件 fast/privacy-settings/
  advisor 渲染集缺席：fast → 0.1.42 具名 deferred / privacy-settings =
  E-1P 第 9 项 / advisor = E-1P 第 10 项登记不做，复活需用户裁定 +
  30 秒启用面备料在 worktree-0.1.41-advisor）。
- **观察项登记（0.1.40+ 裁定面，gate 不阻塞）**：O-adv-1——main.tsx
  `--advisor` CLI flag 现恒 hard-error（D2 墓碑残留，flag 解析路径未随
  命令体裁/降级；处置面 ① 裁 flag / ② 降 no-op 二选一归后续波 triage）。

## v0.1.39

sessionlist P1 交互/UI 波 S1–S5 + D4 根修 + gate 双簇修（Main 实施
worktree-0.1.39-sessionlist；全量 suite 3789/0·271；四件套 tsc 0 · eslint
0e·0w · build 17.61MB；gate = e2e tui-diff sessionlist-039 --all +
sessionlist-038 --all 全绿 @ master b7ef49f，两命令 GATE-PASS）：

- **S1 fork 状态机移底部操作行**：数据行内状态机段（0.1.38 行内「[f 确认
  fork]」token）离场，行内只留数据 chip；操作行单行固定（提示/状态行，
  forking > confirm > done > error 优先级，idle 回落提示行 + 3s 自动取消）
  ——底部行数恒定，光标-窗口不变量不受条件行破坏。
- **S2 列宽自适应**（替换 0.1.38 窄终端 <80 硬砍列）：`computeColumnLayout`
  纯面（msg→branch→created 渐进隐藏 + 名称列伸缩下限 16 + 行尾 chip 段
  比例预算 round(budget×0.3)：wide 200 ≈54 容纳全 chip 行最坏 ≈53 /
  100 列 ≈24 名称列不塌缩 / 窄档钳 16；砍列阈值不含 chip 槽，窄档 showX
  布尔零回归）。
- **S3 summary 二级行**：x 键展开光标行变高行（slot 前缀和单一事实源
  窗口/钳位，展开行 2 slot 不溢出视口；展开跟随光标）；二级行 = 压缩摘要
  优先 + firstPrompt 回落，dim 缩进「└」。
- **S4 agentColor theme 精确 8 色映射**（替换 0.1.38 chalk 保守近似）：
  theme 代理色板 `*_FOR_SUBAGENTS_ONLY` 精确映射（purple/pink→magenta、
  orange→yellow 对撞色消除，8 值域两两相异全走 theme 色板通道）+ idle
  代理行实心 ● 染身份色（非代理 ○，当前行圆点 cyan），选中 magentaBright
  / 焦点 cyan 优先。
- **S5 搜索/过滤/排序（方案 A）**：`/` 进搜索态（操作行被搜索态行占用，
  esc 退出）；逐击键本地同步过滤（零 I/O 零 LLM，零命中空态行
  `No sessions match "…"`）+ agentic 语义搜索可选键（本地零命中兜底）；
  s 键排序键循环（最近活跃→创建→消息数→名称，列头「· 排序:<label>」+
  「· 过滤:"query"」指示）；按需精确消息数 LRU(64)（焦点/翻页触发按需全读
  解析，回落行数近似）；裁定 B 增补显示面：PR/fileSize/worktree 三类数据
  chip `[PR #n]` / `(size)` / `[wt:name]`（数据层 0.1.38 enrichLog 已接线，
  本版补渲染面）。
- **D4 colorize 裸色名根修**（0.1.38 e2e 显式 deferred，用户裁定归 0.1.39
  根修）：colorize 入口 bare→`ansi:` 归一（16 名集合，TUI 14 处裸名全收编，
  纯加性零回归）+ ThemedText.resolveColor theme-key 优先 + 16 裸名透传
  （gate gap-A：活路径比入口高一层——裸名经 theme-key 分支静默丢弃，
  color 到不了 colorize 入口；Theme 无 16 裸名同名字段，theme-key 优先
  零回归）；gate gap-B：S2×S5 预算交互（nameW 吃全预算 → maxFlags≈0 行尾
  chip 恒截）按上述比例 chip 槽根修。
- **回归判别探针**：单测 48（S1 5/S2 7/S3 17/S4 8/S5 12）+ colorize-d4 6
  + themed-text-bare-color 3（gap-A 渲染面）+ func 渲染探针 3（S1 守卫/S3
  开合/S5 搜索态）= 60 新增（较 0.1.38 基线 3729 → 3789）。
- **观察项登记（0.1.39+ 裁定面，gate 不阻塞，2 项）**：① 搜索模式产品
  `input.length===1` 击键守卫整段丢弃多字符/粘贴输入（快速击键面缺口）；
  ② ag-cyan 行「焦点/选中覆盖身份」优先级走查面（S4 单测族承载）。

## v0.1.38

sessionlist P0 正确性波 ①~④（Main 实施 worktree-0.1.38-sessionlist；全量
suite 3729/0·267；四件套 tsc 0 · eslint 0e·0w · build 17.61MB；gate =
P0 4 探针 + D1/D2/D3/D5/D6 全绿〔e2e 终稿〕，D4 显式 deferred 归 0.1.39）：

- **P0-A load-all**：`SessionTreeScreen` 切 `loadSameRepoAllMessageLogs`
  （全量有效 session，无 50 截断；渐进 load-more 路径留给 /resume）。
- **P0-B 排序键回消息时间戳**（B-lite 纯读侧）：`readLiteMetadata` 抓
  firstTimestamp/lastTimestamp（head/tail scrape，零写改动）；`enrichLog`
  覆写 created/modified（无效值回落 stat 兜底）。列表顺序改由最后消息时间
  戳驱动——静默 append 顶文件 mtime 的顺序错主因失效；`/resume` 共享
  enrich 路径同获修正（LogSelector 重排行为一致）。
- **P0-C1 纯读路径**：删「列表打开时回写」整段（deriveAutoTitle +
  `saveCustomTitle(…, 'auto')` + deriveAutoTitle 函数）——列表打开对
  session 文件纯读；doFork 的用户动作回写保留。标题显示走
  getLogDisplayTitle 既有 fallback 链。
- **P0-C2 isSidechain 首行判定**：整 64KB head 扫描 → 只查首行（镜像
  listSessionsImpl），head 窗口内嵌 sidechain 内容的普通 session 不再误滤
  （真 sidechain 首行仍滤，回归守卫）；ctime 脏值键改 birthtime 名实一致。
- **随车显示面（单行模型内）**：双时间列（「创建」= 首条消息时间戳 M/D/YYYY
  + 「最近活跃」≤7d 相对 now/5m/2h/6d / >7d 绝对 M/D HH:mm 混合格式）+
  徽标（coordinator `[C]` chip + tag/agentSetting 行尾 token `#tag` /
  `@agent`；agentColor 8 值域走 chalk 保守映射 idle 行整体着色——theme
  精确映射 + 圆点独立着色归 0.1.39-S4）+ 窄终端（<80 列）砍创建/分支/消息列。
- **回归判别探针**（`tests/func/sessionlist-p0-fs.test.ts`，func 真盘层，
  B/created/C2/count/C1 五探针，突变已核恰好红）。
- **D4（colorize 裸色名 fallthrough）显式 deferred**：0.1.38 e2e D4 探针揭
  既有缺陷（TUI 14 处裸 ANSI 色名无 SGR 产出，0.1.38 仅触发面）；用户裁定
  归 0.1.39 根修（入口 bare→`ansi:` 前缀归一，单点全 TUI 生效），本版仅登记。

## v0.1.37

权限/harness 硬化波 · ⑧+②+③+④ 四切片（Main 实施 worktree-0.1.36；全量
suite 3724/0·266；四件套 tsc 0 · eslint 0e·0w · build 17.60MB；全量 gate
〔lean〕PASS，报告 `r-20261007-fullgate-0137.md`）：

- **⑧ pane-worker 用户面封口**（V3 定因面；engine 侧 0.1.36 切片① 已封）：
  deadline 策略收敛 `src/shared/permissionDeadline.ts` 单一事实源（engine/TUI
  两面共享，`resolveMailboxPermissionDeadlineMs` / `approvalUnavailableReason`
  + 缺省 30s / env `ATLAS_PERM_MAILBOX_DEADLINE_MS` 覆盖）；TUI pane-worker
  （swarm worker 侧）权限 promise 补第 4 终态（协作式 deadline，到期 fail-closed
  deny + 首胜 claim 与 allow/reject/abort 三终态互斥 + 注册表释放 +
  `deadlineTimer.unref()` 进程可退）；`useSwarmPermissionPoller` 三支 drop 结构化
  审计（decided:unavailable）+ 500ms poll interval unref；`PermissionRejectionSource`
  加 `unavailable` 成员（approver 不可用真因独立于 user_reject）。修「杀 leader →
  worker 权限 promise 永挂 / pendingCallbacks 泄漏 / ref'd interval 阻进程退出」。
- **② P11 plan×auto 状态机自洽支回填**：engine `permissionSetup` 补 7 函数
  （`hasAutoModeOptIn` 4 可信源 skipAutoPermissionPrompt / `getUseAutoModeDuringPlan`
  / `isAutoModeGateEnabled` circuit+settings 双源 / `getAutoModeUnavailableReason` /
  `shouldPlanUseAutoMode` / `strip·restoreDangerousPermissions` 对）+
  `prepareContextForPlanMode` auto 语义支（opt-in auto 用户 EnterPlanMode 后
  `isAutoModeActive()==true`）+ `ExitPlanModeV2Tool` plan 退出 kick-out（gate-off
  断路器防御 fallback / `finalRestoringAuto` + `autoWasUsedDuringPlan` kick-out）。
  判别单测 24 全绿。
- **④ 廉价批 P4/P5/P9/P12**：P4 无 TPC「=allow」薄骨架硬化（`createDontAskTpc()`
  dontAsk 语义 TPC：无交互应答者 = 确定性 deny + gate 构造点 TPC 缺失一次性
  warn 锁 + headless lane `resolveHeadlessTpc` 显式注入）；P5 非 print lane SIGINT
  处置 = 零码前向接缝登记（随壳波 #152 长驻 lane 落盘延期）；P9 键位模态隔离不变量
  泛化解析层 4 测；P12 `localShellTask.ts:163` timer.unref() 源核销（零码）。
- **③ P2 压缩恢复层 D1+D2 落码 + D3 spec + 登记项**（用户 P2 §7 六问裁定 R5）：
  D1 = engine loop 补 413/PTL 反应式压缩消费者（`isReactiveCompactRecoverableError`
  判形纯函数单源 `classifyAPIError` → 'prompt_too_long'|'image_too_large'；loop 轮内
  消费点 CC query.ts:1119 同构 + 一次性门 `reactiveRetried` 防反应式死循环 +
  `ATLAS_DISABLE_REACTIVE_COMPACT` kill-switch；成功 `buildPostCompactMessages`
  重建 + 本回合重试一次，失败/异常/二次 413 回显原错误 = 既有 413/maxTokens 自修
  零回归；双车道同消费点 TUI `tryReactiveCompact` 闭包 / headless 窄体
  `compactConversation` 闭包）。D2 = `autoCompactCircuit` 模块态 store（report/clear/
  subscribe）+ TUI TokenWarning 跳闸态渲染「auto-compact paused after N ·
  /compact·换小模型·新会话」（纯加性零行为面）+ 模型侧 NEVER_SENTENCE 一句话防
  futile。D3 = 无模型剪枝层 spec 文档（deepseek pruner 参照，实施 0.1.37+）。
  登记项零码（D4 软复位=砍 / D5 reactive-only 不进波 / 413 telemetry / C7
  context-collapse stub / C8 pre-turn 序残留守 → 均 0.1.37+）。

## v0.1.36

权限/harness 硬化 · 切片① P1 mailbox 兜底硬化（Main 实施 worktree-0.1.36，
cherry-pick 4e34fb4〔实施 commit d5f0614〕；全量 suite 3667/0·261；四件套
tsc 0 · eslint 0 · build 17.59MB；e2e 前 gate PASS 6/6，报告
`r-20261007-0240-0136-slice1-gate.md`）：

- **P1 mailbox 兜底第 4 终态（协作式 deadline，fail-closed）**：leader 失响应时
  in-process teammate 的 mailbox 权限门原只有 allow/reject/abort 3 个 settle 面，
  缺超时终态 → leader 失响应/被杀时 promise 永不 settle（挂死）+ 500ms 轮询 timer
  未 unref 阻塞进程干净退出 + pendingCallbacks 泄漏。修 = 参照 deepseek
  `guard/timeout-policy`「仅本层 timer 先到期才替换结果」加协作式 deadline（缺省 30s，
  env `ATLAS_PERM_MAILBOX_DEADLINE_MS` 覆盖）：到期 → fail-closed deny（unavailable 语义，
  `ask:false`，模型可见 `permission denied: approval unavailable: the approver (leader)
  did not respond within Nms ...` is_error tool_result，回合继续不挂死）+ `settle` 首胜闩
  （晚到 mailbox 响应 / deadline 不二次 resolve）+ poller/deadline 双 timer `unref()`
  （不阻塞进程退出）+ `cleanup()` 随任一 settle 清双 timer + 释放 pendingCallbacks
  （挂死不泄漏）+ gate 签名第 6 参 `deadlineMs`（测试注入口）。
- **P6-a drop 审计（结构化 decided:unavailable 事件）**：mailbox 权限响应 drop 支
  （无 pending 回调，如 deadline 已超时 / /clear 后 in-flight）原静默 → 发
  `decided:unavailable` 结构化审计行（request_id + decision，`{level:'warn'}`），
  承载原则 5 asked/decided 配对的 decided 侧。
- **判别单测**：unit `swarm-mailbox-deadline`（纯面 resolveMailboxPermissionDeadlineMs /
  approvalUnavailableReason + 源级在场）+ func `swarm-mailbox-deadline-fs`（真盘 mailbox
  杀 leader → deadline 早于 500ms poll 首拍 fail-closed deny + 回合继续不挂死）。
- **deferred 显式命名（gate 裁定 (a)，不扩 scope 不重 gate）**：⑧ pane-worker TUI
  真消费面硬化（`useSwarmPermissionPoller` deadline + P6-a 审计 + interval unref =
  封 pane-worker 用户面「杀 leader→挂死」）不在切片① engine 两文件 scope，顺延
  切片④（廉价批）/ 0.1.37；V3 的 2 soft INCONCLUSIVE（V3-TURN-CONTINUE/DENY-LINE）
  定因 = ⑧ 面，engine 侧权威验证 = func 杀 leader 等价 + unit 源级在场已绿，不阻塞本发布。

## v0.1.35

Brand 专项封口最后一轮（母题铺开 7 触面 + 动效精修 4 项 + O-12 A+C 双档 +
MARK_BLOCKLIST 登记机制 + O-8 light 基线封口；Main 实施 worktree-0.1.35，
8 提交 `eddb0ca..84e3e84` + e2e BR135 相位收编 `faae3ec`；全量 suite
3657/0·259；e2e 前 gate 9/9 PASS，报告 `r-20261006-2204-brand-final-0135.md`）：

- **母题铺开 7 触面（spec §2.2 视觉母题系统，光锥字符面单一事实源）**：
  - `beamTheme.ts` 纯函数面（Block Elements/Box Drawing U+2500-259F / 边框
    `╱` U+2571，无几何歧义字形 ▲◆）：光锥角标 `╱` + 光核微符号 `▀` + 分隔线
    光束串 `█ █` + 空态底纹 `░` + spinner 光束帧 + 进度条填充阶；EAW 锁表
    扩 11 字符（全 Ambiguous 仓 1 cell / CJK 2 cell，随 §3.5 降级 + MARK_BLOCKLIST
    兜底，gate 验"降级路径在场"非"零错位"）。
  - spinner 光束串接线（`Spinner.tsx`/`SpinnerGlyph.tsx`）：T0 镜像 8 帧光扫
    （▁▁→▃▃→▅▅→██ 上爬再回落，非旧点状帧 ·✢✳✶✻✽）+ BR-7 档位回落
    （T1·T2 点状 ping-pong）+ reduced-motion 静态字形（T0 ▇▇ / T1·T2 ●）。
  - 静态字符触面接 beamTheme 单一事实源：进度条档位感知光束填充阶（旧固定 9 阶
    空格空段 → ░ 底纹）/ 分隔线光束串（默认 `█ █`，显式 char → legacy 重复）/
    Feed 空态 `░` 底纹 / tips 光核微符号 `▀`（LIGHT_CORE 单一事实源，全 UI 复用）。
- **动效精修 4 项（spec §0.2/§9.1 always-on + reduced-motion 回落）**：
  - 光扫上爬：loading 底→顶逐行点亮（`REVEAL_MS=120` × 5 行 ≈ 0.6s，Ascend
    攀升微缩表演）。
  - 顶点 spark 脉冲呼吸：`PULSE_MS=800`（0.8s 周期非快闪）+ O-9 4 拍收敛
    （≈3.2s 后静态全亮 apex，关动效不留残帧）。
  - tips 切换 80ms 光扫渐显（`useTipReveal` 纯时序面：前 40ms 光核将显暗态
    → 满亮，非硬切；`prefers-reduced-motion` 静态）——12s 轮播 6 条不变。
- **O-12 宽终端品牌块右侧重平衡（A+C 双档，spec §0.4；200 列抓屏实证定因）**：
  - 档 A：`WIDE_CENTRAL_MIN_COLUMNS=160`（≥160 列品牌卡条件居中 leftPad）。
  - 档 C：`WIDE_REBALANCE_MIN_COLUMNS=200`（≥200 列低权重元素右对齐 + meta
    3 行压 2 行〔version+model 合并、cwd 下沉 footer ⌂ 段〕，品牌块 8→6 行）。
- **BR-7 MARK_BLOCKLIST 登记机制（软面定因登记禁裸记，spec §3.5 b）**：
  - `MarkBlocklistEntry` 扩定因字段 `advanceSignal`（DSR-6 探针列 advance，
    错位信号 ≠1）+ `reproSteps`（复现步骤）；`isRegisteredMarkBlocklistEntry`
    判别（纯）= terminal 非空 + tier∈{1,2} + 定因字段（advanceSignal 或
    reproSteps）在场，否则裸记 → false；e2e/Brand 侧出登记项经此兜底，
    `resolveMarkTier` 第 2 参 blocklist DI 不变（滚动加列即生效）。
- **O-8 light 光锥基线封口（0.1.34-2 定稿，0.1.35 动效精修不重映射 light 4 色）**：
  - light/light-daltonized 光锥 amber `rgb(180,83,9)` / flame `rgb(194,65,12)`
    （白底 5.02/5.18:1）为封口基线；dark 系黑底原值（amber `rgb(255,184,0)` /
    flame `rgb(255,140,66)`）不重映射；判别单测锁动效时序 + O-8 基线
    （`motion-o8-baseline-lock.test.ts` 7 项，gate ③④ 源级 + raw-log 实捕）。
- **e2e BR135 封口 gate 相位收编**：`user-e2e/tui-diff/accept.ts` 新增 BR135
  相位（S-LOAD / S-LOAD-RM 等 5 场景，gate ①–⑨）+ O-12 探针勘误（`│` 前缀 /
  复合行正则；首轮 3 FAIL 定因 = 探针缺陷非产品缺陷，勘误后重跑 PASS）。

## v0.1.34

BR-7 多终端 CJK 宽度矩阵 + e2e 用户视角体验优化 + 0.1.34-C 收尾（Main 实施
worktree-0.1.34；BR-7 代码侧 `5b04973`，体验优化 O 项 `6dc9dbf..2ad6974`，
0.1.34-C exit-reason `f0fbf11` + D-10 改名 `547642f`；全量 suite 3576/0·253）：

- **BR-7 多终端 CJK 宽度矩阵（0.1.34-1，承接 0.1.33 gate ⑥ 定因）**：
  - mark 3 档降级（`src/tui/components/LogoV2/markDegrade.ts` 单一事实源）：
    `BEAM_ART_T0/T1/T2`（T0 全形态 / T1 半块 ▄→实心 █ / T2 ASCII A 骨架，各档
    5 行×9 宽布局零漂移）+ `resolveMarkTier` 纯判定（优先级 ③ 手动
    `ATLAS_MARK_DEGRADE=1|2` > ① `MARK_BLOCKLIST` 命中 terminal(+font) >
    ② DSR-6 探针 advance≠1 > 默认 T0）+ `getBeamArt`；接入 `Beam.tsx` /
    `AnimatedBeam.tsx`（BEAM_ART 改由 markDegrade 定义，re-export 保 import 面）。
  - EAW 前提订正（运行时 `get-east-asian-width` 实测，订正 spec §3.2 初判）：
    Block Elements `█▓▒▄▀` + 边框 `╱` 多为 **Ambiguous（非 Neutral）**（仓模型
    ambiguousAsWide:false 测宽 1，Ink 按 1 cell 布局；全角 CJK 上下文 wide=2
    = 错位风险根源）；O-10 footer 4 glyph 订正 ⚡🧠=Wide / ▶=Ambiguous /
    ⌂=Neutral（`tests/unit/mark-cjk-width.test.ts` 锁 4 glyph + Block Elements
    7 值 + 3 档纯判定，20 pass）。真多终端矩阵（6 终端×2 字体）为软面
    INCONCLUSIVE 定因登记（禁裸记），登记项滚动加项 `MARK_BLOCKLIST`。
- **e2e 用户视角体验优化（0.1.34-2，报告 r-20261006-1408 O 项 triage 落地）**：
  - **O-8 P0（0.1.33 引入的 light 光锥可读性缺陷）**：light/lightDaltonized
    光锥 4 色出白底安全变体（amber→`rgb(180,83,9)` 5.02:1 / flame→
    `rgb(194,65,12)` 5.12:1；violet/blue 白底 ≥3:1 不变）+ WCAG 非文本 3:1
    对比度单测 + e2e gate 补 light 场景对比度断言（堵"只验在场不验可读"缺口）。
  - O-9：全屏（ATLAS_NO_FLICKER）光锥顶点脉冲限定 4 拍（≈3.2s）后收敛静态
    全亮 apex（旧"永久 0.8s 脉冲"与防闪烁诉求相悖，且旧 effect 未把 pulseOn
    入依赖=潜伏 bug）。
  - O-4+O-11：npm 安装/升级提示色 warning→inactive 灰（颜色语义惯例）+
    footer 三通道优先级截断（状态段>tips>提示，左栏 flexShrink=0 永不截断，
    右栏承担溢出）+ 提示在场（15s）期间 tips 让位独占、超时自复（消 80 列
    三通道互挤 + 双色竞争）。
  - O-12-B：welcome 全宽 brand 边框 brand→inactive（1 行布局层零行为改动）。
  - O-3：双 bin 正名（`atlascode` 正名 / `atlas` 别名，与包名/品牌全名一致）。
  - O-5：启动首行 `[AtlasCode] main() starting...` 默认静默（`--debug`/env 门控）。
  - O-1：light-ansi 16 色品牌色相内无 ≥3:1 可读色=ANSI 色域固有限制，维持
    现状（spec §2/§4.4 已知限制定因记录，gate"无橙残留"判据不变）。
- **0.1.34-C 收尾**：
  - exit-reason 日志：TUI gracefulShutdown 3 点（入口 exit_reason /
    failsafe shutdown_failsafe / forceExit exit_force_sigkill）+ headless
    dispatch `exit` handler `[atlas][exit] code=N` 一行 stderr（使自发退出
    可复现定因，配 e2e 观察项，不新写 harness）。
  - D-10 去 claude 化改名专审：`multi_clauding`→`parallel_sessions`（型/默认/
    赋值/HTML 渲染 7 处）+ `detectMultiClauding`→`detectParallelSessions` +
    局部 `parallelSessionPairs`/`messagesDuringParallel`（全在
    `src/tui/commands/insights.ts`，仓外 0 importer；仅存内存 + 一次性 HTML，
    零数据迁移）。品牌 gate `grep -rni "clauding" src/` 全量生效（原"排
    insights"排除项退役）；scope 边界：Python 参考镜像 facet 键
    `claude_helpfulness` 等 D-10 域外保留（登记不自行扩 scope）。

## v0.1.33

BR-3 棱镜光锥 mark 更换 + D-9/D-10/D-8 收尾（品牌序列 0.1.33；Main 实施
worktree-0.1.33，`288a9ac` BR-3 swap + `7e2be52` D-3 tips 光核；前序列车
`17608b9` D-9 键族 + `089c013` D-10 insights + `d135064` D-8 SOP）：

- **BR-3 mark 更换（spec §3.1/§8.4 定稿方案 A 棱镜光锥）**：
  - 旧 "AH" monogram（`Clawd`/`AnimatedClawd` pose 机制 + `AnimatedAsterisk`
    整族删除）→ `Beam.tsx` 新增 `BEAM_ART`（大写字母 A 剪影收敛光锥，5 行 × 9 宽
    仅 Block Elements `█▓▄`，Neutral 宽度 CJK 安全）+ `AnimatedBeam.tsx`（pose 机制
    废弃 → 光扫上爬单动效：底向顶逐行点亮 0.6s + 顶点 spark 脉冲 0.8s，尊重
    `prefersReducedMotion`）。
  - wordmark 双色 `Atlas`（暖金 `brand`）/ `Code`（冷蓝 `ascendBlue`）（spec §3.3）；
    中文 tagline「算力驱动的 Coding Agent」（英文副标 `AI Coding Agent` 保留，§3.4）。
  - 消费者 rewiring（LogoV2/CondensedLogo/WelcomeV2/VoiceModeNotice）；Apple Terminal
    降级分支保单色 `brand_mark`。
- **theme 键族改名 + 光锥 4 色板（D-9）**：`clawd_body`→`brand_mark` /
  `clawd_background`→`brand_mark_bg`（6 主题 + 渲染引用全换）+ 新增光锥 4 色板
  `ascendBlue #0066FF` / `ascendViolet #9B3A8A` / `ascendAmber #FFB800`(=brand) /
  `ascendFlame #FF8C42` accent（truecolor 4 段 / 256·16 ANSI 塌两档降级链，§4.1/§4.2）；
  旧 Anthropic 橙 `rgb(215,119,87)` 清零（含 colorize 降级注释示例改中性）。
- **D-3 tips 光核**：闲时 tips 前缀 `·` → 光锥母题光心色块 `▀`（`brand_mark` 色，
  母题首次落地，§2.2）；`formatTip` 纯串契约保留给非着色路径。
- **D-10 insights 用户可见面**：HTML 报告标题 "Multi-Clauding (Parallel Sessions)"
  → Atlas 化 + `main.tsx`/`useVoice` 2 注释 multi-clauding→multi-session（内部标识符
  `detectMultiClauding`/`multi_clauding` 数据键留 0.1.34 专审，同 0.1.32 口径）。
- **D-8 发布验真 SOP 固化**：shasum 比对 + packument `dist.tarball` 直下（**无 scope
  前缀** canonical 名 `atlascode-<v>.tgz`，勿拼 `@atlasharness/` 前缀恒 404）入
  `docs/release-governance.md`。
- **D-2 编译产物品牌字面走 `PRODUCT_BRAND` import**（`src/shared` 门面，不硬编码
  "AtlasCode"）：LogoV2 4 编译产物字面全换。
- 判别单测 `theme-brand-warm-gold` 改 `brand_mark`/`brand_mark_bg` + 光锥 4 色板断言
  （truecolor 4 段 / ansi 塌两档）。
- **四件套**：tsc 0 / lint 0e·0w / build ~17.58MB / 全量 3546/0·249
  （detached verify worktree，+2 测试 vs 0.1.32 基线 3544/0·249）。
- **品牌 gate**：`clawd_*`/`AH_ART`/`AnimatedClawd`/`AnimatedAsterisk`=0 +
  `Multi-Clauding`=0（用户可见 HTML 标题）+ 旧橙 `rgb(215,119,87)`=0 + `BEAM_ART`
  棱镜 A 形在场（`▄█▄`/`brand_mark`）。
- **e2e 前 gate 5/6 PASS + ⑥ INCONCLUSIVE 定因登记（多终端 CJK 宽度归 0.1.34 BR-7，
  不阻塞）**（e2e 单信号，报告 `r-20261006-1246-brand-br3-0133.md`）：① 光锥 4 色板
  SGR 全在场（ascendBlue 0,102,255 / Violet 155,58,138 / Amber 255,184,0 / Flame
  255,140,66，dark+light 双主题）+ wordmark 双色行级 + 中文 tagline「算力驱动」5/5 +
  旧 AH monogram 6 连块=0；② clawd_* 源+dist 双口径=0 + 旧橙 215,119,87 全 5 场景
  SGR=0；③ tips 前缀 `[38;2;255;184;0m▀`（brand_mark 色）live 同显；④ "Multi-Clauding"
  用户可见面=0（新标题 "Parallel Sessions"）；⑤ P0a S-A hardFail=0 + A4F 6 句跨首跑+
  重跑全绿（P0 封口链 D-279-r1 无回归；L/K 首跑 2 flake 定因=LLM 首跑未发 tool call +
  环境 TUI 干净退出，非产品回归）。
- **生产 lane 验真 PASS（stage ⑤）**（e2e 2026-10-06，报告
  `r-20261006-1343-prodlane-033.md`，artifacts `A4F-1791262970452-mok3` /
  `P0a-1791263264430-rewf` / `THEMES-1791263042630-1vb5` + A/B 对照 `9i3a`/`ue4e`/`z18j`）：
  prod `atlas update`→0.1.33 banner 实测 + UA wire `AtlasCode/0.1.33 (repo)` 无字面
  （BR-8 延续）+ ①-④ 子集全绿（光锥 4 色板 SGR dark+light 实捕 / wordmark 双色行级 /
  中文 tagline 5/5 / clawd 键族+旧橙 215,119,87 全 0 / tips `[38;2;255;184;0m▀` brand_mark
  色实捕 / "Multi-Clauding" 用户可见面 0）+ A4F 14 条 hard 探针全 PASS（6 句 A4 全绿，P0
  封口链 D-279-r1 无回归，releasable=true）+ P0a S-A hardFail=0 + npm 独立验真
  dist.shasum `52f01fb2…b9eb` MATCH + latest=0.1.33 + 发布内容核对（git diff
  7e2be52..412ca61 -- src/ = 0 行，gate 结论直接适用发布体）；「auto 回合后 session
  存活」观一项定因闭环=间歇性环境 flake（0.1.33 复跑 7/7 alive + 0.1.32 基线 7/7 alive +
  K 独立跑 alive + 发布 src 零 diff 无退出路径改动），**非 0.1.33 回归**；低优先白盒建议
  （gracefulShutdown/signal-exit 加 exit-reason 日志使自发退出可复现定因）入 0.1.34 候选。
  **0.1.33 版本 5 段闭环达成**（实施→gate→发布→生产 lane→tracker 核销）。

## v0.1.32

BR-9 去 fork + BR-5 资产奠基（品牌序列 0.1.32；Main 实施 worktree-0.1.32，
`3feee2f` BR-9 + `755d420` BR-5）：

- **BR-9 fork 痕迹清零**：
  - `spinnerVerbs` 池 186→132 四轴重写（spec §7.4：算力 45 / 意象 25 /
    哲学 20 / 趣味 27 / 通用 13）——去 Anthropic 品牌串动词/纯荒诞词/
    fork 专属梗（Gitifying/Hyperspacing/Quantumizing 等）；`getSpinnerVerbs()`
    用户自定义覆盖机制（settings.spinnerVerbs mode=replace/extend）不变。
  - `turnCompletionVerbs` 8 whimsical 过去式 → 20 新池
    （Compiled/Inferred/Synthesized/.../Processed）。
  - guideAgent 9 处 → Atlas（Atlas Agent SDK / Atlas API；stale
    `claude-code-guide`→`atlas-code-guide` 对齐 `ATLAS_GUIDE_AGENT_TYPE`）；
    保留项：CDP_DOCS_MAP_URL（platform.claude.com 外部文档源，小写 URL）/
    omitClaudeMd flag / claude-in-chrome MCP 工具名（spec §7.5 裁定）。
  - outputStyles 2 处 → "Atlas explains its implementation choices..." /
    "Atlas pauses and asks..."。
  - attribution 注释/JSDoc 3 处 → "Atlas Opus 4.6" / "AI contribution" 措辞。
  - `brand-spinner-verbs` 判别单测 4 测试（池体量 125–135 + 零跨轴重复 /
    BANNED 11 词零残留 / 四轴+通用锚点 15 词 / turnCompletion 20 项新池）。
- **BR-5 资产目录奠基**（docs/assets）：`wordmark.md`（AtlasCode wordmark +
  `AI Coding Agent` tagline + 命名三层 + mark 现状 AH 块字 = AtlasHarness
  遗留过渡态，目标光锥 mark 归 BR-3 user-gate）+ `README.md` 目录约定；
  token/对比度文档 `brand-system-spec.md` 0.1.31 已落。
- **品牌 gate**：品牌串动词 Clauding 零残留（池已除净，判别单测镜像 BANNED
  列表）；multi-clauding 内部术语（insights.ts 24 处含 `detectMultiClauding`
  标识符/`multi_clauding` 数据键/HTML 报告标题 + main.tsx:2058·useVoice.ts:558
  注释 2 处）= gate 排除内部术语，用户可见 HTML 报告标题归 0.1.33 tracker D-10。
- 四件套：tsc 0 / lint 0e·0w / build ~17.58MB / 全量 3544/0·249
  （detached verify worktree，+4 测试/+1 文件 vs 0.1.31 基线）。
- **e2e 前 gate 4/4 PASS（0 INCONCLUSIVE）**（e2e 单信号，报告
  `r-20261006-0722-brand-br95.md`；单测镜像 `brand-spinner-verbs` 4/4
  43 expect @ 755d420 实跑；探针① 池 132+20 禁词=0 + clauding gate
  实测 21 处全 multi-clauding 内部术语（排除后=0）+ 池文件 4 处命中全
  // 注释（零用户可见）；探针② stale claude-code-guide=0 / atlas-code-guide
  在场；探针③ outputStyles 零 Claude（claude+outputstyle 交叉命中仅
  .claude/output-styles/ 配置路径 keep-set）；探针④ docs/assets 3 件在场）。

## v0.1.31

BR-1 identity 扩常量 + BR-2 theme 暖金（品牌序列 0.1.31；Main 实施 worktree-0.1.31，
`15c54bb` BR-1 + `3d21afe` BR-2）：

- **BR-1 identity 4 扩常量 + 品牌触面单一事实源**（`src/shared/identity.ts` +
  门面 re-export）：`PRODUCT_FAMILY='Atlas'` / `PRODUCT_BRAND='AtlasCode'` /
  `FEEDBACK_CHANNEL` / `ACCENT_HUE='compute'`；6 文件品牌触面 import-ization
  （errorMessaging 4 字面量 / commitAttribution / mcp client / REPL / main /
  dispatch）+ `shared-identity-useragent` 判别单测扩块 10/10。
- **BR-2 theme 6 套品牌色 橙→暖金**（18 行锚点替换，3 键 × 6 主题：
  brand / brandShimmer / briefLabelAssistant）：dark 系 `rgb(255,184,0)`
  （darkAnsi `ansi:yellowBright` + shimmer `ansi:yellow` / darkDalton 同色）+
  light 系 amber-700 `#B45309`（浅底 AA 5.02:1）；Anthropic 橙
  （`rgb(215,119,87)` / `rgb(255,153,51)` / `ansi:redBright`）品牌键零残留；
  clawd_body/clawd_background 键边界不越界（残 4 处随 0.1.32，tracker 记）；
  `theme-brand-warm-gold` 判别单测 4/4。
- **token/对比度记录**：`docs/assets/brand-system-spec.md`（12.11 AAA /
  5.02 AA / ansi 1.07 定因）。
- **e2e 前 gate 4/4 PASS**（e2e 单信号，artifact `THEMES-1791240450679-mksx`，
  报告 `r-20261006-0705-brand-br12.md`；探针④软面 INCONCLUSIVE 定因：ANSI
  16-color 降级下品牌 SGR 形不可唯一断言 → 断言回落单测② 4/4 + truecolor
  SGR 指纹 dark=`38;2;255;184;0`×1 / light=`38;2;180;83;9`×1 实捕）。
- 四件套：tsc 0 / lint 0e·0w / build ~17.58MB / 全量 3540/0·248
  （detached verify worktree，+5 测试/+1 文件 vs 0.1.30 基线）。

## v0.1.30

BR-4 用户可见面全量收口（品牌序列 0.1.30；Main 实施 worktree-0.1.30，
`ff817ba` 实施 + `f76f133` 测试逐字断言随切）：

- **用户可见字面量 AtlasHarness→AtlasCode 全量替换**（111 处 / 40 文件 +
  swarm 混合 2 处）：启动屏 LogoV2 四组件（编译产物字面替换，AH_ART 不碰）/
  错误消息 / 权限弹框 ×22 / 更新安装 / REPL·模型·MCP / 提交签名
  [AtlasCode] / insights / swarm / Shell / 桌面 / WebFetch 面。
- **保留（禁改 keep-set）**：ascend/** 迁移溯源 37 + mdm 注册表 4
  （`Policies\AtlasHarness` 冻结外部依赖）+ 历史注释族（engine/session·
  configDir·commitAttribution·releaseNotes·launcher·preapproved×2·
  mdm/settings·Feedback G-3·PermissionRule·cli/setup）+
  ascend-official.manifest.yaml（机器面 manifest，记 0.1.33 D-8）。
  品牌 gate：keep-set 外用户可见字面量 = 0（审计 49 残留全在 keep-set）。
- **e2e 前 gate R2 6/6 PASS**（e2e 单信号，post-implementation 基线
  f2d4156≡ff817ba 内容；R1 1/6 为 pre-implementation 基线 4b35bcf 假阴，
  已核销）。
- 四件套：tsc 0 / lint 0e·0w / build 17.58MB / 全量 3535/0·247
  （detached verify worktree，0.1.28/0.1.29 基线持平）。

## v0.1.29

BR-8 UA 品牌串标准化（品牌序列 0.1.29，用户 2026-10-06 裁定实施移交 Main；
brand 移交 patch 落地，`6e74ddc`）：

- **UA 五面品牌+版本+repo 三段定式（无字面 `+`，spec §10.3）**：
  `shared/identity` 单一事实源 —— `buildUserAgent` 去 `+`；新增
  `buildWebFetchUserAgent`（`Atlas-User (AtlasCode/<v>; repo)`），tui ④
  `getWebFetchUserAgent` 与 engine ⑤ `WEB_FETCH_USER_AGENT` 共用 builder
  （零分叉，delta ⑥ 版本段补齐）；`http.ts` ②③④ import 化（MACRO.VERSION
  硬编码串 → shared 出处）。
- **判别单测**：`shared-identity-useragent` 扩 `buildWebFetchUserAgent` +
  五面无字面 `+` 断言（5/5）。品牌 gate：`grep -rnF '+https://github' src/`=0
  且 `'+${REPOSITORY_URL}'`=0。
- **e2e 前 gate 5/5 PASS**（e2e 单信号，artifact `UA-1791235800327-786n`，
  报告 `r-20261006-1913`：UA 五变体 fault-proxy 捕获 / WebFetch 版本段 /
  grep gate / 硬句 6/6 / 控制面 PASS）。
- 四件套：tsc 0 / lint 0 / build 17.58MB / 全量 3535/0·247（0.1.28 基线 +1）。

## v0.1.28

P0 封口 patch（全 6 句 A4 e2e 绿 = P0 封口 Option B 达成；用户裁定 #6 原定
0.1.27.1 4 段 patch，npm 工具链拒 4 段版（semver 严格校验 null + npm 11 把
`0.1.27.1` clean 成 `0.1.2-7.1` prerelease 拒发）→ 用户 2026-10-06 改裁
**0.1.28**，native semver）：

- **D-279-r1 渲染层缺口修**（`6ff4e2b`，源 `dc0b37f`）：
  `FilePermissionDialog.tsx`（Write/Edit/Notebook/SedEdit 均收敛的共享面）此前漏
  P0a verdict 行（「为何在问你」一行），A4 分类器危险句
  「Auto mode: classifier flagged this as dangerous.」在文件面永不现形 →
  A4 #3（a4cls）不可达（hard-red）。修 = 镜像 BashPermissionRequest /
  PowerShellPermissionRequest：`useAppState` 活读 `toolPermissionContext` +
  `verdictLine`（读 `permissionResult.decisionReason` + `tpc.mode` + `tool.name`
  + `classifierAutoApproved`），非 null 渲 dimColor 一行。零新数据、判定层零改动
  （红线：permissions.ts 主判定流不动，纯渲染层加性）。判别单测
  `file-permission-dialog-verdict`（纯面 3 + Ink 渲染面 2；修前 RED / 修后 GREEN）。
- **P0 封口**：修后 e2e S-024N/O 全 6 句 A4 绿（#3 危险句弹框现形
  `Verdict: Auto mode: classifier flagged this as dangerous.` + wire
  `classifier=inject shouldBlock=true`；#4 成功卡 `Auto-approved by classifier:`）
  + 控制面 + S-A（P0a）零回归 → releasable=true（gate f4 PASS）。
  本版本仅含 D-279-r1（一 wave 一版，不并其他项）。

## v0.1.27

#279 波 C 分类器拦截支 deny→ask + P0 崩修（auto-mode 分类器链复活，P0 封口
前置；一波一版 = metadata 崩修 + 波 C 合并，用户裁定 #5）：

- **波 C：分类器拦截支 deny→ask**（`d64467c`）：auto-mode yolo 分类器
  `shouldBlock:true` 拦截支从 `behavior:'deny'` 改 `behavior:'ask'` +
  `decisionReason:{type:'classifier'}` → ASK 弹框现形，A4 危险句
  「Auto mode: classifier flagged this as dangerous.」一等可达
  （steerable-trust：拦截现 objection 给用户裁决）。安全姿态按 spec §4 C.2：
  available 拦截→ASK；unavailable/headless/shouldAvoidPermissionPrompts
  → 仍 fail-closed 硬 deny（headless 不变量保留）。判别单测
  `tui-classifier-intercept-ask` 7/7（C-1 前红→GREEN）。
- **P0 崩修：prompt-cache-1h 非数组/非布尔兜底**（`1b47c39`）：
  bootstrapState dev stub `getPromptCache1hAllowlist/Eligible` 曾返 `{}`
  （非数组/非 null/非布尔），`metadata.ts should1hCacheTTL` 只守 `=== null`
  漏接 → `getCacheControl({querySource:'auto_mode'})` 在 auto-mode 分类器链
  上抛 `TypeError: allowlist.some is not a function`，分类器功能死（回落
  人工弹框）。修 = 双守卫（`!Array.isArray(allowlist)` 回落 GrowthBook
  `config/[]`；`typeof userEligible!=='boolean'`→false）+ stub 改返 null
  （未接线哨兵）。加性、零行为副作用、离 TUI 红线条。判别单测
  `metadata-prompt-cache-1h` 3/3（零网络零模型）。
- **dist 崩点核验**：build 后 `dist/cli.js` stub 已返 null（:123455）、
  双守卫在位（:272450 userEligible / :272457 Array.isArray）、
  `allowlist.some`（:272462）经守保护不再崩——stub 仍留但已防御。

四件套绿（detached verify worktree 全量 3529/0·246，tsc 0 / lint 0e·0w /
build 17.58MB）。P0 封口（全 6 句 A4 绿 = live-gateway 分类器 e2e）待 e2e
A4F 复验 S-024N/O（probes→hard）闭环后收口（Option B）；BR-8 品牌波顺延
0.1.28。

## v0.1.26

#278 A4 可解释审批全可达波（P0 改进波，e2e A4F gate 全绿闭环：4 硬句全绿
a4rallow/a4bypass/A4-mode/a1danger + classifier 2 句 INCONCLUSIVE（预期）+
控制×7 + S-A 回归不回归，f4 gate 放行）：

- **A4-mode P0 缺陷修**（`f04182d`，item 1）：default 模式无规则 Bash 弹窗
  的「为什么」verdict 行断裂——blocked 路径（工作目录外/输出重定向，
  shared isPathAllowed 无 decisionReason）verdictLine 恒 null 永不渲染。
  修 = engine bash 两 drop 支（validateCommandPaths/validateOutputRedirections
  blocked 支）合成 `{type:'other'}` decisionReason（主循环判定零改动，仅加性
  携带）。
- **allow 面 verdict 行**（`92f49e8` + R1 早退门 `548eb8c` + R2 数据侧
  `f61deca`，item 2，e2e A4F R1/R2 两轮 gate 钉死的完整可达链）：
  auto-allow（rule-allow 2b / bypass 2a）确定性快路径不经 canUseTool →
  成功卡三 allow 句（Allowed by rule "…" / Bypass mode – all commands
  allowed / Auto-approved by classifier: …）无数据源、无渲染点。修 =
  成功卡加 verdictLine 可解释面 + allowVerdicts 数据面（by toolUseID
  挂载读即删）+ `hasSuccessCardMarker` 早退门（skip 但有 marker 行 →
  放行 marker-only 渲染，P0a 早退语义不回归）+ GateVerdict 加性
  decisionReason 字段 + 交互桥快路径 `setAllowVerdict`（engine 门确定性
  allow 携带判定原因，跨域 cast 单点 base 7 变体 ⊆ TUI 11 变体）。
- **BASH_CLASSIFIER no-op 根因登记**（`33a88bf`，item 4 重裁）：bash
  prompt-rule 分类器 = ANT-ONLY stub（isClassifierPermissionsEnabled
  恒 false）→ flip 默认开零分类结果，改 no-op 根因 doc + 判别单测钉
  verdictLine 纯函数面；classifier 2 句（a4cls/a4clsa）= 唯一真分类器
  auto-mode yolo（TRANSCRIPT_CLASSIFIER 门，live LLM）活模型可达时渲染，
  PTY 不可强制 = INCONCLUSIVE（B1 口径，非代码缺陷）。
- **判别单测**：`tui-bashtool-checkpermissions` 9/9 +
  `permission-verdict-line` 27/27（含 hasSuccessCardMarker 4 判别）+
  `loop-permission-bridge` B-5/B-6（快路径 setAllowVerdict 置位/guard）；
  四件套绿（worktree 全量 3519/0·244）。

P0 封口（全 6 句 live-gateway 分类器 e2e）推迟专波（f4 开波追踪）；
BR-8 品牌波顺延 0.1.27。

## v0.1.25

#265 P0 安全修（TUI 车道 Bash 权限面两处缺口，独立 P0 patch 先于 BR-8 品牌车，
f4 裁定列车归属）：

- **`>` 输出重定向只读守卫**（`69407b8`，#265 S1）：`isReadOnlyCommand`
  同族 includes 守卫补 `>`——输出重定向（`>`/`>>`/`>&`/`&>`）带写副作用，
  旧匹配 `echo`/`git status` 等只读前缀被 `bashToolHasPermission` step 7
  自动放行（写文件零审批）。`<` 输入重定向只读不写不守卫；引号内 `>` 判
  非只读 = fail-safe 方向（多弹框不多放行）。
- **Bash checkPermissions 模式门控委托 engine**（`41649ec`，#265 S2）：
  W2-2b 裁定① 的恒-allow stub 实证为安全洞——gate 1c 拿到 `allow` 后 step 3
  只转 passthrough → TUI 车道任何 Bash 命令在 default/plan 等模式静默放行、
  审批卡永不弹（= 0.1.24 残留 A1×3 INCONCLUSIVE 根因；auto 模式同洞绕过
  AutoModeConfirm）。修订为模式门控委托：非 auto 一线接线 engine
  `bashToolHasPermission`（单一事实源，非 auto 支不触 speculative 缓存）；
  auto 返 passthrough（弹窗层 TUI classifier/AutoModeConfirm 权威，tui
  缓存单源存续）。单点替换 engine gate + TUI 弹窗复检两消费面。
- **判别单测**：`tui-bashtool-checkpermissions`（7 测）+ `core-face` S1
  6 断言；四件套绿（worktree 全量 3507/0·244）。

发布后 7 项 e2e 重验（A4×5+A1×3，f4 触发终审，A4F harness 自 INCONCLUSIVE
翻 PASS 作触发器）归 0.1.25 终审项。

## v0.1.24

P0a 审批行为定稿（§4b A 波）+ P0b 持续监控收敛（B 波）+ P1a 全量回退（C 波）
（e2e §4b gate：P0 S-A/B/C PASS hardFail=0 + 31 探针 23 PASS / 0 FAIL /
8 INCONCLUSIVE，f4 放行发布）：

- **C 波 P1a 全量回退**（`626e378`）：移除 P1a 五页侧边抽屉（SidePanel 15
  文件 + /sidebar 命令 + 3 接线注册点）；kitty 协议/事件层 6 例单测保留，
  迁 parse-keypress 名下（键位行为不随抽屉删除）。P1a v2 独立波重新设计。
- **A2 No 不退出**（`a556da2`）：审批卡显式 No → buildReject 不 abort
  （会话不终止，继续当前回合）；Esc/中断改路由 onAbort 语义对齐。
- **A1 always 规则 session 域化 + 危险前缀护栏**（`410d7bc`+`f30bf37`）：
  always-allow 规则不再写全局规则文件——域化到当前 session（sidecar：
  resume 恢复 / 新 session 重置 / 写失败显式上报）；危险前缀（`rm -rf /`、
  mkfs、dd 裸盘覆写等）不进 always 快车道，仍走确认。
- **A3+A4 automode 确认门 + verdict 句式定稿**（`dc8e78a`）：审批 4 表面
  （Bash/PowerShell/File 对话框/ShowInIDE）的 automode 选项先过 4 行确认
  视图（Entering automode / auto-approved by safety classifier /
  Switch back: Shift+Tab / 1 Confirm 2 Cancel），Confirm 才执行
  applyAutoModePermissionOption（shift+tab 手切不加门）；verdict 行定稿
  6 句 canonical 英文句式（rule / classifier 危险 / classifier 自动放行 /
  mode·other / bypass + 加性 toolName/classifierAutoApproved 参数）。
- **A5 statusline 授权模式标签三态**（`5867cfd`）：default / automode
  enabled / bypass enabled（shortTitle 仅 statusline 消费；Config 屏与
  A4 verdict 的 title 原文案不动）。
- **B1 回退信任线折入 model 段**（`4dcd56e`）：role 回退发生时 model 段
  尾部黄 `↦ {to}`（spec 形 `⚡ deepseek-v4-pro ↦ fast`），独立
  role-fallback 段删除（旧 statusline.json 条目走 schema 降级自愈）。
- **B2 autoCompact 熔断预警折入 context-bar 段**（`fbee6de`）：用量进
  autoCompact 阈值预警区（且 autoCompact 启用）时上下文条尾部黄 `▲`；
  色阶改 cyan→黄 70%→红 90%；独立 auto-compact-warning 段删除。

## v0.1.23

P0a 回归修 + loop-robustness #271 #4/#5（e2e P0 回归门禁打回 0.1.21/0.1.22
P1a 侧抽屉引入的审批卡死回归；#271 两缺口同车，e2e 复合验收 4/4 全绿后发布）：

- **P0a 回归修（红线③ 键位不打仗）**（`3968a81`）：P1a 侧抽屉 1-5 键在
  模态（权限弹框/模型选择）激活时抢先消费、饿死模态 ink 数字选 → 审批批准
  卡死（e2e P0 S-A hardFail=4，0.1.21/0.1.22 引入）。根因 = 本地 'SidePanel'
  context 恒入 useKeybinding 匹配栈（isActive 仅控 activeContexts 注册，
  本地 context 不受控）+ open* handler 无模态门。修 = 双 cede 面：键位面
  （`sidePanelHandlers` 工厂 deps.isModalActive，模态 overlay 激活全 9
  handler 透传，模态拥有键位）+ 渲染面（模态激活抽屉不渲染/不挤占，双底栏
  重叠同修；布局态留 store，模态关闭原页复原零丢失）。无模态保留 spec 门禁①
  1-5 一键开页（判别单测护住）。
- **loop-robustness #271 #4 连接重置不重试**（`ff33357`）：openai SDK
  APIConnectionError 顶层 message 是固定文案 "Connection error."（无 errno
  子串），连接期 errno（ECONNRESET 等）在 error.cause.code 上 → 旧重试门只查
  顶层 message/code 判「不可重试」→ drop 断连直接穿越给用户。修 = 重试门
  检索面扩展（SDK 连接错误类名 APIConnectionError + cause 链 code/message
  并入 haystack，同 gatewayUnreachableRemediationHint 已覆盖的 #4 盲区同款
  面）；#260 生成超时 fail-fast 语义不回归（APITimeoutError 族仍不重试，
  门入口先拦）。e2e droprecover 判据：recovered（proxyCalls=7，pre-fix 基线
  1 整任务死）。
- **loop-robustness #271 #5 空 0-0 占位符绕过空检测**（`ca810e8`）：网关
  0/0 占位响应（usage 0/0）经 OpenAI 协议映射后无真实内容块，provider 合成
  占位 text 块供渲染面可见——旧空判定把占位块当非空 text → 空判定/R1 有界
  重试/emptyTerminated 用户可见提示全不触发（末轮当正常终止，静默穿越）。
  修 = 单一定义常量 `PROVIDER_EMPTY_CONTENT_PLACEHOLDER`（两处合成点收敛）
  + engine loop 空判定排除占位块（占位+实内容共存时实内容仍算非空，防过度
  修）→ 0/0 占位走 R1 有界重试 + emptyTerminated 用户可见路径。e2e
  emptyretry 判据：recovered（proxyCalls=10，pre-fix 基线 2 假 success）。
- **四件套**：tsc 0 / lint 0e·0w / build 17.58MB / 全量 17286 pass·0
  fail·1180 文件（superset 口径含嵌套 worktree 测试扫入，同 0.1.19-0.1.22
  先例）。

## v0.1.22

P1a 验收 R1 缺陷修补发（0.1.21 随车 P1a 含两缺陷经 b8 lane 验收 R1 打回，npm
版本不可撤回，本版补发两修；R2 验收 PASS 后触发补发）：

- **R1 缺陷① `/sidebar` 命令漏注册已修**：P1a 命令文件
  `src/tui/commands/sidebar/index.ts` 已建但 `src/tui/commands.ts` 主注册表漏
  import + `COMMANDS` 数组登记，`/sidebar` 落入 skill 派发报「Unknown skll」。
  补 import（:41）+ 注册（:231）（`27df1ed`）。
- **R1 缺陷② Kitty 终端 ctrl+shift 族死键（协议级真缺陷）已修**：ink
  parse-keypress 的 CSI-u（Kitty 键盘协议）分支误用 XTerm modifyOtherKeys 的
  1-based modifier 解码；Kitty 协议是 0-based 位掩码（shift=1/alt=2/ctrl=4/
  super=8），真 kitty 终端 `Ctrl+Shift+D` 发 `\x1b[100;5u`（1+4），旧解码解成
  ctrl-only（shift 静默丢失），ctrl+shift 族绑定在 kitty 协议终端永不触发。
  新增 `decodeKittyModifier`（0-based，modifier 字段缺省=0 无修饰键，:480 + :653）；
  modifyOtherKeys 1-based 路径不变（`\x1b[27;6;100~` 仍正确解码）。
  ⚠️ **探针编码注记**：修后 `\x1b[100;6u` = alt+ctrl（Kitty 正确语义），不再触发
  ctrl+shift+d；harness/探针应改 `\x1b[100;5u`（kitty 0-based）或
  `\x1b[27;6;100~`（xterm 1-based，6=ctrl+shift，不变）。
- **Diff 页空态可观测**：clean worktree（git diff 空、无 hunk）时 Diff 页显式标
  「工作树干净 —— 无未提交改动（git diff 空）· 当前档 unified/side-by-side」
  （`DiffPage.tsx:24-28`），空树切档亦可验（验收探针/人工核均适用）。
  键链判别单测 9 例（`tests/unit/sidepanel-sbs-keychain.test.ts`：协议层 5 /
  事件层 1 / 匹配层 3，含双协议 kitty+xterm 编码 + ctrl-only 与无 SidePanel
  上下文负例）（`d4341a1`）。

四件套绿：tsc 0 / lint 0e·0w / build 17.58MB / 全量 13782 pass·0 fail·939 文件
（master superset 口径，同 0.1.21）。

## v0.1.21

P1a 多页面侧抽屉 + #272 LLM 出站 UA 品牌串（spec `docs/tui-differentiation-spec.md`
§4 P1a；验收 b8 lane `accept.ts P1a --repo <worktree>`）：

- **P1a 多页面侧抽屉**（消息流旁 40% split 布局，非覆盖）：5 页 =
  `1 Diff / 2 Plan / 3 Activity / 4 Decisions / 5 Budget`；←→ 循环切页
  （wrap-around）、Esc 关、`ctrl+shift+d` 仅 Diff 页切 unified ↔ side-by-side
  （双列 diff 渲染为纯新增组件）。抽屉关闭时全部 SidePanel 键位透传
  （return false），既有键位零改动。命令面 `/sidebar [page]`（空/无效参数
  回落 Diff 页）。数据面全只读投影：Diff=git 工作树 diff（useDiffData）、
  Plan=getPlan+任务清单、Activity=消息流 tool_use/tool_result 末 12 条、
  Decisions=新增 ring buffer（cap 50，useCanUseTool 判定点**加性**记录，
  engine 主循环零改动）、Budget=模型角色 + 上下文余量 + 会话累计。
  信任线直达（门禁③）：回退预警段「· 5 谁在答」/ autoCompact 熔断段
  「· 5 还剩」→ 预算页 tab 键 5。
- **#272 LLM 出站 UA 品牌串**：openai SDK 客户端此前无自定义 UA（出站头
  是 SDK 默认 `OpenAI/JS`）。新增 `src/shared/identity.ts`（buildUserAgent
  = `AtlasCode/<v> (+repo)`，getVersion 沿 process.argv[1] 上行走读
  package.json）+ modelprovider 两处 `new OpenAI` 加 defaultHeaders
  User-Agent；层边界干净（shared 叶子域，不引 tui/engine）。

四件套绿：tsc 0 / lint 0e·0w / build 17.58MB / 全量 3465 pass·0 fail·237
文件（+29 判别单测：store 9 / decisionLog 5 / handlers 6 / projection 9）。

## v0.1.20

P0b 信任透明层三验收门禁（spec `docs/tui-differentiation-spec.md` §4 P0b；验收
b8 lane `accept.ts P0b` S-B 熔断 soft + S-C 网关 hard×3）：

- **① 水平回退发生可见**（信任线「已从 X 回退到 Y」）：`queryWithRoleFallback`
  成功侧加性返回 `servedRole`（实际应答 role）/ `fallbackUsed`（spec §1 L29 钉死
  形状，非回调；消费者零签名变更）+ 独立纯 leaf `roleFallbackStore`（primary 成功
  清除 / fallback 成功记录）；新 StatusLine 通道 B segment `role-fallback`（无回退
  null / 有回退 warning 黄「已从 {from} 回退到 {to}」）默认可见（紧随 model）。
- **② autoCompact 熔断预警**（statusline「将自动压缩，可 /rewind 回退」）：新
  segment `auto-compact-warning`——上下文用量进入 autoCompact 阈值预警区（阈值 − 20k
  缓冲）且 autoCompact 启用时提示（给用户撤销点），数据经 `src/engine` 门面
  model-string 形（calculateTokenWarningState + isAutoCompactEnabled）。
- **③ 网关不可达给方向不给 mood**：纯 leaf `gatewayUnreachableRemediationHint`
  （SDK 连接失败族 + 网络层 errno，含 `error.cause.code` ECONNRESET 链盲区）→ REPL
  错误行附「IFF 不可达：已切人工确认 —— /doctor 排查」（S-C 三锚点）；超时/abort/
  拿到 HTTP 状态的错误 → null（零行为变更）。

四件套绿：tsc 0 / lint 0e·0w / build 17.56MB / 全量 3436 pass·0 fail·233 文件（+25 判别单测）。

## v0.1.19

P0a 可解释审批波（spec `docs/tui-differentiation-spec.md` §4-P0a；验收单 b8
lane `user-e2e/tui-diff/PLAN.md` §3）：审批卡默认可见「为什么」一行（零新数据
零边界——不碰 `src/engine/query/`、`src/tui/utils/permissions/` 主路径）：

- **verdict 一行纯面**（`src/tui/components/permissions/permissionVerdict.ts`
  新）：对 `PermissionDecisionReason` 判别联合的只读投影。verdict 三态（spec §1
  钉死）：rule 命中 → `Verdict: hit <behavior> rule "<rule>" from <source>`；
  auto-mode → `Verdict: <classifier> classifier says: <reason>`；mode/other →
  `Verdict: no rule matched — <Mode> mode asks you`。数值置信度不出现（真实
  shape 无此字段，bash classifier 的 high|medium|low 是 ANT-only stub）。
- **ask 面弹框默认可见 verdict 行**（BashPermissionRequest +
  PowerShellPermissionRequest）：弹框打开即显示「为何在问你」，无需展开。
- **allow 面成功卡 verdict 行 + 用户批准标记**（`src/tui/utils/userApprovals.ts`
  新 + UserToolSuccessMessage）：手动批准 → `✓ Allowed · your decision`（挂载读取
  + 立即删除防 Map 无界增长，classifierApprovals 同模式）；auto-mode classifier
  放行 → `Allowed by auto mode classifier: <reason>`（仅 auto/plan 模式，
  useCanUseTool 门 classifier==='auto-mode'）。
- **allow 面批准标记行对无结果渲染器工具存活**（b8 第 4 轮 cardAllow 修）：
  `successCardRenderMode(renderedMessage, userApproved)` 纯判定（full/marker/skip）
  ——TUI-lane Bash 桥接适配器无 `renderToolResultMessage` 成员时，原
  `renderedMessage === null` 早退把已 `setUserApproval` 的批准标记行一并跳过；
  修后 marker 形仅渲染标记行，未批准工具零行为变更。

四件套：tsc 0 / lint 0e·0w / build cli.js 17.55MB / 全量 3411/0·230。b8 PTY
验收 PASS（hardFail=0，ticket `P0a-1791086138730-9de6`）。

## v0.1.18

TUI 工单 A1+B+C+A2（issule-analyst 2026-10-04，`docs/2026-10-04-config-skill-automode-implement.md`；
= 用户 3 PR 同一件事）四子决策全落盘：

- **A1 auto mode 三角色全开放**：`AUTO_MODE_ROLES` = premium/fast/small
  （2026-10-04 用户终版裁定，推翻 2026-09-19「fast 不进默认放行清单」——
  快速/轻量模型同样预信任跑安全分类器；betas.ts 两处陈旧注释同步修正）。
- **B 配置命令 busy 态立即生效**：local-jsx 命令 `immediate` 缺省翻 true
  （`cmd.immediate ?? true`，显式 `immediate: false` 可 opt-out）——/autocompact
  + 只读展示命令（/cost /usage /stats /memory /session /context）busy 态不再
  排队等整回合结束；`shouldInferenceConfigCommandBeImmediate()` 恒 true
  （原 growthbook 死 stub gate 是死码，整删）。
- **C 交互式安装轻量自动激活**：新 `refreshActivePluginsLightweight`
  （数据面 swap：clearAllCaches + loadAllPlugins + commands/agents 重读 +
  AppState plugins 面更新 + needsRefresh:false）；/plugin 菜单 install /
  enable / disable / uninstall / marketplace 增删完成后自动激活，新装插件
  skills/commands/agents 立即可用（无需 /reload-plugins）。前向缝登记：
  新插件 hooks / MCP / LSP 三面仍属全量刷新域；成功消息面去 /reload-plugins
  尾缀（config/MCP 域消息保留）。
- **A2 权限弹框第 4 选项 = auto mode**：文件族弹框（FileEdit/FileWrite/
  Filesystem/NotebookEdit 均委托 FilePermissionDialog，一处 canonical 选项）
  + Bash + PowerShell 内联面统一加「Auto mode」第 4 选项（共享 helper
  `autoModePermissionOption.ts`，工单点名复用）。裁定：选中 = 切 session
  到 auto（`transitionPermissionMode` + setAppState 发布）+ 经既有
  `ToolUseConfirm.recheckPermission()` re-dispatch **当前这 1 个** pending
  请求（不重收 accept/reject、不重放历史队列）：非危险/规则已覆盖 →
  auto 放行关框，危险工具 → 留框按 auto 态再问。门控关或已在 auto 时选项
  隐藏；render→点击间 gate 翻关走竞态兜底（仅原样 re-dispatch）。
  Fallback/WebFetch/Skill/AskUserQuestion 弹框不在工单点名面内，未扩。
  判别单测 `tests/unit/auto-mode-permission-option.test.ts` 5 件
  （mock.module 全导出面 spread + gate 两函数覆写；弹框面活判别归 PTY 探针）。

## v0.1.17

loop-robustness 优化波（#262，用户裁定 #1 优先）——headless / 长任务车道健壮性
三缺口全落盘（peer atlas-user-e2e 故障注入面 code-verified gaps）：

- **#262 缺口① headless 车道全局崩溃兜底**：headless/CLI 车道缺进程级
  uncaughtException/unhandledRejection 兜底 → 未捕获异常直接崩进程丢任务。
  修 = 新 React-free leaf `src/cli/crashBackstop.ts` registerGlobalCrashBackstop
  （幂等双 handler，log-to-stderr + survive），经 cli 门面导出，headless 分支
  binMain 挂载（先于 getCoreDependencies）。判别单测 5 件（含 func 活探针
  spawnSync）。
- **#262 缺口② 回合级有界恢复（E-1b-full 错误恢复纵切核销）**：loop 无 turn
  级错误恢复，provider 3 次内重试被 5xx 风暴耗净 → 回合级丢任务。修 = 新原语
  `src/engine/query/turnRecovery.ts` withTurnRecovery（默认 maxRetries=13 →
  42 LLM 调用跨 40 次 5xx 风暴窗口；重试谓词复用 modelprovider
  shouldRetryModelError 单一事实源——5xx/429/连接可重试，400/客户端请求超时
  （#260 fail-fast）/abort 不放大；首试恒跑保 R1 空响应 abort=1 次调用语义），
  queryOneRound 两挂点包 withTurnRecovery。env 可调
  ATLAS_TURN_RECOVER_ENABLED / _MAX / _BACKOFF_MS / _BACKOFF_CAP_MS。判别单测
  10 件（mutation-red）。
- **#262 缺口③ llmTimeoutMs 死键 + headless 源缝未接（用户 #260「改 settings
  没用」主诉）**：provider 超时构造期一次性快照 + headless 从不注 settings 源缝
  → settings.json llmTimeoutMs 恒 600s 死键（live 铁证：8000+15s 延迟仍跑 35s，
  env=8000 则 8s 中止）。修 = provider 加可选活态 timeoutResolver（getTimeoutMs
  每请求现读，直构测试面零变更，4 请求点全切）+ getModelProvider 单例注活态
  resolver（与 TUI 提示面 getCurrentLlmTimeoutMs 同源，两车道不分裂）+
  headless createCoreDependencies 补注 setLlmTimeoutSettingsSource（typeof 守卫
  + try/catch 早位降级，同 WebSearch 键面纪律）。判别单测 4 件（mutation-red）。

发布：GitHub master + tag v0.1.17；npm `@atlasharness/atlascode@0.1.17`。
四件套绿 tsc 0 / lint 0e·0w / build 17.55MB / 全量 3390/0（228 文件）。
post-fix gate（peer atlas-user-e2e 故障注入面）：① 静态 grep 崩溃兜底注册 /
② turnrecover --expect post proxyCalls≥40 / ③ LT1 探针 tui-longtask +
settings-lane（llmTimeoutMs=8000+15s 延迟须 8s 中止）。

## v0.1.16

主循环 LLM 超时 P0（斗兽棋回合死「Request timed out」）+ G2 残余验收缺口修波：

- **#260 P0 主循环 LLM 请求超时**：根因链 = 主循环 chat() 非流式 + 缺省
  120s 超时（用户 profile 未设 ATLAS_LLM_TIMEOUT）→ 27B 慢模型 xhigh
  effort 长生成 > 120s → SDK 超时 → 旧重试门 /timeout/ 命中 → 3 次整段
  重生成（观察值 ≈4m5s）→ 回合死。修 = ① 缺省 120s→600s（国产慢模型
  基线，用户裁定；上限 30min 不变）② settings.json 新键 llmTimeoutMs
  （env ATLAS_LLM_TIMEOUT 恒胜；autoCompactWindow settings 源缝先例）
  ③ 生成超时 fail-fast 重试门（SDK 超时类族不重试——重发再等一个超时窗
  零收益；连接期 ECONN/429/5xx 旧语义保留）④ REPL 错误行 remediation
  提示面（超时附修复旋钮，非超时错误行原句不变）。判别单测 17 件。
- **#261 G2 残余（#259 验收缺口，issule-analyst P1）：SkillTool 两车道
  根锚定 getProjectRoot→process.cwd**：0.1.15 S4 回归 Skill(summarize-
  numbers) 仍 Unknown skill——两车道 SkillTool（+AgentTool 同族 1 站点）
  技能目录面写死 getProjectRoot()（上探 .git），非 git 工作区 / git 子
  目录里 ws/.atlas/skills 在下游漏扫。修 = 4+1 站点改 process.cwd()
  （主 init 一致，git 项目零变化）。判别单测 3 件（func 真 fs + chdir
  仓内 ws 场景：外层 .git 标记目录 + ws 下游 .atlas/skills）。
- docs(tui)：TUI 差异化 spec v2 落仓（atlascode-b8 设计/验收分工面）。

发布：GitHub master + tag v0.1.16；npm `@atlasharness/atlascode@0.1.16`。
四件套绿 tsc 0 / lint 0e·0w / build 17.55MB / 全量 3371/0（224 文件）。

## v0.1.15

TUI 对比轮（atlas vs Claude 基线，约束：不降级）G1/G2 修波：

- **G1（#258）改文件 diff 默认可见**：根因 = engine 工具管线丢弃工具
  原生 Output（只透传 mapToolResult 的 LLM 侧 block）→ TUI
  UserToolSuccessMessage 因 `!message.toolUseResult` 恒 return null →
  默认转录 Edit/Write 只见工具名行、无 diff/行数（Claude 基线 = 内联
  diff `Added/Removed N lines` + hunk）。修 = 4 挂点零 TUI 改动
  （engine toolUseResult 挂法复原旧仓 addToolResult 语义）：成功支挂
  res.data / catch 支挂错误串（旧仓 detailedError 挂法：与 block
  content 内文同串）/ 早退支不挂（登记），toolOrchestration 透传 +
  loop resultMessages 挂入 → Edit 内联 diff / Write 行数默认渲染。
  isHumanTurn 谓词消费面（attachments walk / REPL lastMsgIsHuman）
  语义随之收敛回旧仓（工具结果消息不再误计为 human turn）。
- **G2（#259）项目级 skill `.atlas/skills/` 默认可发现**：根因 = 项目
  skill 扫描门控在 `isSettingSourceEnabled('projectSettings')`（恒
  false——projectSettings 不在 ALLOWED_SETTING_SOURCES）→ `.atlas/skills`
  从不被发现 → Skill 工具 by-name 调用 = Unknown skill（模型手读
  SKILL.md 回落）。裁定（最小范围 = skills only）：项目 skill 发现面
  （engine + tui 双车道装载器：`.atlas/skills` 目录链 + `--add-dir` 面 +
  addSkillDirectories 动态发现）与 project settings 源解耦、默认开
  （只读 markdown，风险类 = Claude 现状）；新 kill switch
  `ATLAS_DISABLE_PROJECT_SKILLS`（先例 ATLAS_DISABLE_POLICY_SKILLS，
  单开关管三发现面）；`.atlas/settings.json`（RCE 面）仍排除（设置源
  不变），legacy commands-as-skills 项目层仍源门（前向接缝登记）。
- chore(repo)：worktree 开发工作流守卫（.gitignore node_modules 符号
  链接 + worktrees/ 顶层；用户裁定 2026-10-03）。

发布：GitHub master + tag v0.1.15；npm `@atlasharness/atlascode@0.1.15`。
四件套绿 tsc 0 / lint 0e·0w / build 17.54MB / 全量 3351/0（221 文件）。

## v0.1.14

#250 issule-analyst 专项收口：concern 2（`/autocompact` 命令）+ concern 3
（spinner 早显）。自动压缩阈值首次成为用户可配面（settings 持久化 + env
覆写 + 运行时 DI 注入，三车道单一事实源）：

- **concern 3（spinner 早显）**：spinner 状态行 timer + token 计数原共用
  30s 门 → timer 1s / tokens 5s 双门（`spinnerGates.ts` 纯函数 + 8 件判别
  单测；计时门先亮，`totalTokens>0` 值门保留防 0 计数闪帧）。真 token 计数
  接法裁定不接（getTokenCounter 本仓 OTel no-op，真 usage 是 session 面非
  turn 面，留前向缝记 #250）。
- **concern 2（/autocompact 命令，5 切片）**：
  - engine 档位面：`autoCompactWindow` 纯 resolver（auto/off/window/pct 四档
    + 越界 guard）+ settings 源注入缝 + env⊕settings 合并纯函数（**env 胜
    settings**：`ATLAS_AUTOCOMPACT_PCT_OVERRIDE` / `ATLAS_AUTO_COMPACT_WINDOW`
    / `DISABLE_*` 压同名 settings 档位；禁用面三源 OR）。
  - settings 新键 `autoCompactWindow`（zod 判别联合，结构单源 = engine 类型，
    engine 保 React-free 红线）+ 宿主 contextHostWiring 档位源接线。
  - `/autocompact` local-jsx 命令：无参 = 选择器（auto / 预设 100k·128k·200k·256k
    / 自定义 Nk·P% 输入框 / off），双写持久化（settings.json + AppState
    覆写，ThemePicker 先例）；**参数直用形 `/autocompact 128k`** 免选择器
    直落档（纯解析 `parseAutoCompactTierArg`；未识别参数用法回执不误写）。
  - agentLoopDeps 注入：`mergeAutoCompactOverrides(env, 档位)` 单点合并后注入
    AutoCompactDeps（pctOverride/windowOverride/enabled）——UI 阈值车道与
    loop 触发车道同源，防劈叉。
- meta（peer 第 4 轮 5be3c17）：user-e2e S1-S4 感知面回归 + 全量终局探针
  （随 0.1.13 列车 push，本 tag 入档）。

发布：GitHub master + tag v0.1.14；npm `@atlasharness/atlascode@0.1.14`。
四件套绿 tsc 0 / lint 0e·0w / build 17.53MB / 全量 3341/0（220 文件）。

## v0.1.13

S5 NL 自动触发波（用户 2026-09-30 裁定「自己规划」）+ S1/S3 回归收口 +
#240 debug 面。NL 自动触发核心面（catalog 注入 + 模型自判）已随 0.1.12 S1
whenToUse 修复就位；本波补「目录跨会话一致 + 死 stub 清理 + e2e 验收面」：

- **S5-1（R4 S1 根因收口）**：`skill_listing` 附件此前被 jsonl 持久化的
  `isLoggableMessage` 车道丢弃 → resume 后 skill 目录不复活（sentSkillNames
  resume 锁失效，自动触发线索跨会话不一致）。修 = 双车道放行 `skill_listing`
  + `?.` 对齐 + 复活 `conversationRecovery` 的 resume 锁（suppressNextSkillListing）；
  判别单测 `tests/unit/skill-listing-loggable.test.ts`（8 件，mutation-red）。
- **S5-3（死 stub 清理）**：`skillSearch` 7 文件全 `: any` 占位（翻开
  EXPERIMENTAL_SKILL_SEARCH 即 TypeError），裁删 + 全门控站点 + `skill_discovery`
  附件族 + `executeRemoteSkill` 孤儿；DiscoverSkills 前向缝保留。行为零变更。
- **S5-4（e2e 自动触发验真面）**：新增 live-gateway 门控探针
  `tests/func/atlascode-skill-auto-trigger.test.ts`——catalog（含 whenToUse，
  匹配 + distractor 双技能）+ NL 任务（不点名 id 仅描述工作）→ 断言模型自动
  触发对技能（tier-aware：native `Skill` tool_use 回显 或 assistant 文本点名
  特异 id）；网关不可达 skip-clean。本地实测 native 路命中。
- **S1 回归收口（P1）**：0.1.12 S1 的 whenToUse 双形式归一未覆盖 TUI 域两
  车道，`when-to-use` 连字符形式在 skill 目录 + 插件命令两车道仍漏 → 补全
  （两车道均接受 `when-to-use` / `when_to_use`）。
- **S3 回归收口（P0）**：JSX 内 `//` 行注释被解析器当除法致渲染崩溃（第 4 轮
  回归 P0）→ 改 `{/* */}` 块注释。
- **#240（cli-debug 基线）**：headless `--debug` 基线 lifecycle 面常路径真输出
  （此前 flag 注册但实现被裁）。
- meta（S5-2 裁定，非代码）：DSH catalog 工程增量（sha256 条目去重 / 全量原地
  替换 + initial/update 双框 / `/name` gesture 正则）逐项核 AtlasCode 既有面后
  判「不采」——`/name` 已被 slash-command 路径覆盖、全量原地替换与追加式 jsonl
  架构冲突、digest 仅同名 description 变更检测的低频边际收益；记录备查不重提。

发布：GitHub master + tag v0.1.13；npm `@atlasharness/atlascode@0.1.13`。
四件套绿 tsc 0 / lint 0e·0w / build 17.52MB / 全量 3307/0（218 文件）。

## v0.1.12

0.1.10 后用户实测反馈感知面修波（5 项分级，用户逐项 sign-off；S1–S4
落地，S5 归产品决策暂缓）：

- **S1（P1）whenToUse 键名双形式接受（自动触发线索降级修）**：
  skill frontmatter 解析仅读下划线 `when_to_use`，连字符 `when-to-use`
  （与 allowed-tools / disable-model-invocation 等兄弟键约定一致）整
  字段静默丢失 → 模型「何时用此 skill」唯一线索缺失 → 自动触发能力
  降级（用户「skill 没自动加载」主诉命中项）。修 = 双形式归一接受：
  连字符优先 + 下划线兼容（bundled ascend 技能现用形式回归保护）。
- **S2（P2）thinking 折叠支一句话预览**：折叠态此前只输出静态
  "∴ Thinking" 标记（内容 0 字）。修 = label 后渲染首个非空行（trim +
  80 字截断，dim italic），保留 CtrlOToExpand；提取逻辑落纯函数
  `thinkingPreview.ts`（判别单测 6 例），编译态 .tsx 最小插入。
- **S3（P2）文件名提示完成后持久可见（用户收窄范围）**：折叠组完成
  后最后一个文件名提示被 `isActiveGroup` 门控整行消失。修 = 解除门控
  （按 `displayedHint` 存在性渲染；数据源全程在）。用户明确不做截断
  全列表方案。
- **S4（P3）单条描述上限 env 可配**：engine + tui 双车道各一份
  `MAX_LISTING_DESC_CHARS = 250` 硬编码。修 = 双车道同 env
  `SKILL_LISTING_MAX_DESC_CHARS`（正整数覆盖；默认 250 不变 = 零行为
  变更，总预算仍受 getCharBudget 治理；提默认值归用户决策）。
- **S5（P3，暂缓）**：NL 自动触发（skillSearch 7 文件全 stub +
  EXPERIMENTAL_SKILL_SEARCH 非默认开）= 从零实现，产品决策项，归后续
  波；匹配质量依赖 S1 whenToUse 修复（已在本波兑现）。
- meta 全面性信息结论（供知悉，非修复项）：skill frontmatter 解析
  16 字段，模型可见仅 3（name/description/whenToUse）；version 解析
  为死数据；allowed-tools 不注入模型可见（仅调用期预授权）；paths
  条件激活模型无感知（UI-only attachment）。

发布：GitHub master + tag v0.1.12；npm `@atlasharness/atlascode@0.1.12`。
四件套绿 tsc 0 / lint 0e·0w / build 17.53MB / 全量 3277/0（基线 3262 + 15
新增，214 文件）。

## v0.1.11

R7（jsonl 双写收敛，P2，持久化专项波）——双写者双去重 Set 收敛为 engine 域
单一事实源（根因文档 0.1.9 判定 defer 项，本波开工闭环）：

- **R7（= R3，P2）jsonl 双写收敛（会话去重 Set 单一事实源）**：
  根因（`docs/r3-jsonl-double-write-root-cause.md`）：主 session 双写者
  （engine loop sink / REPL useLogMessages）各带**独立去重 Set 缓存**，对
  同一 session 文件双 append（"每个事件写两遍"）。修 = 根因文档修复方向 ①
  （写层 dedup 收敛到共享 Set）：① engine `engine/session/load.ts`
  `_sessionMessagesCache` 升格会话去重 Set 单一事实源，新增
  `primeSessionMessages`（--resume 挂载面预置，契约 = 仅在缓存为空时预置，
  防陈旧盘快照覆写活缓存丢未 flush UUID）+ `hasSessionMessagesCache`
  （预置守卫），双门面导出；② tui `sessionStorage.ts` 裁本地 lodash
  memoize 独立 Set 实例，`getSessionMessages` / `clearSessionMessagesCache`
  委托 engine 域缓存，`getLastSessionLog` 预置改经 prime 面 + 守卫
  （旧 `.cache.has/.set` 语义保留）。四接缝（engine 预过滤·写层 /
  tui 预过滤·写层）命中同一 Set（per session），双写于写层消解。
  判别单测 4 例（mutation-red 已核销：回退 tui 委托后 3 红——func 双写
  2 行 / tui 清不掉 engine 缓存 / tui 读面不见 engine prime uuid）：
  `tests/unit/session-dedup-shared.test.ts`（3，无盘）+
  `tests/func/session-double-write.test.ts`（1，真盘，生产时序复刻，
  session 文件 uuid 各单行）。
- **排期**：cli-debug P3（#240，`--debug` flag 注册但实现被裁）归下一
  小修波（裁定 = 实现最小 debug 面或删 flag），非阻塞。

发布：GitHub master + tag v0.1.11；npm `@atlasharness/atlascode@0.1.11`。
四件套绿 tsc 0 / lint 0e·0w / build 17.53MB / 全量 3262/0（基线 3258 + 4
新增，212 文件）。

## v0.1.10

user-e2e 第 3 轮终测 R6（P0，收尾主项）——TUI 工具车道 ToolUseContext 桥
（R7 = R3 jsonl 双写维持 defer，根因文档不变）：

- **R6（P0）TUI tool.call 缺完整 ToolUseContext 桥（getAppState 族崩溃）**：
  engine `executeToolUse` 给 `tool.call`/`validateInput` 第 2 参传最小 context
  `{ signal, checkPermission }`，而 TUI 工具按 ToolUseContext 消费全活面 →
  TUI 车道 TypeError（`getAppState is not a function` / `undefined is not an
  object`）→ 回合错误终止（R1 错误面如实显示）→ 0 任务执行 / 0 落盘（斗兽棋
  TUI 断点、core-3 FAIL 单根因；headless 车道正常 = 断点在 TUI 装配面，
  P0-1 同族）。修：`PipelineDeps`/`AgentLoopDeps` 新增 `toolContext?: object`
  槽（engine React-free 红线：型 = object，跨域面单点 = TUI 装配）；
  `executeToolUse` 合并 `{ ...toolContext, signal, checkPermission }`
  （engine 运行字段优先——F1 子代理门透传契约仍权威）透传 call +
  validateInput 双接缝（旧仓双处传全量 toolUseContext 语义复原）；TUI
  `buildAgentLoopParams` 注入活 `toolUseContext`（REPL + 子 loop 族
  runAgent/forkedAgent/execAgentHook/LocalMainSessionTask 全覆盖）；
  headless 零注入 = 窄 spine 行为零改动（`engine/loopDeps.ts`/`cli/print.ts`
  零 toolContext 面）。四工具崩溃族单点修复：Write（getAppState +
  readFileState）/ TaskCreate（setAppState）/ WebFetch（getAppState）/
  WebSearch（runWebSearch `ctx.abortController.signal` 缺位）。判别单测 4 例
  （engine-loop-tool-context 3：桥合并对象/engine 字段优先/窄 spine 键集合
  封闭 + loop→pipeline 接缝透传；repl-loop-deps R-6 1：装配同引用活态桥）。
- **R7（= R3，P2）jsonl 双写 — 维持 defer**：根因（两套发散 transcript 写者
  + 独立去重 Set）与修复方向（收敛单写者 / 删一写者 + 判别单测）见
  `docs/r3-jsonl-double-write-root-cause.md`；归专项波（持久化关键路径，
  非发布列车内投机改造）。

发布：GitHub master + tag v0.1.10；npm `@atlasharness/atlascode@0.1.10`。
四件套绿 tsc 0 / lint 0e·0w / build 17.53MB / 全量 3258/0（基线 3254 + 4 新增，
210 文件）。

## v0.1.9

user-e2e 第 2 轮「最后 1 英里」修复（R1/R2/R4/R5 落，R3 记录根因 defer）：

- **R1（P0）静默终止**：空内容响应（网关 0/0 / 模型空输出）此前被 loop 当「正常
  终止」——无 assistant 落盘、无错误面，用户只见 spinner 停（斗兽棋第 3 轮 90s
  无 assistant、0 落盘；core-3 同源）。修：`queryOneRound` 空内容判定（无非空 text
  块且无 tool_use 块）+ 1 次有界重试（signal 感知）；`AgentLoopResult.emptyTerminated`
  标识 → REPL 末轮空终止出可见 warning 行。turn 异常原为 unhandled rejection
  （REPL try/finally 无 catch）→ 补 catch 出可见 error 行 + logError 留痕。判别单测
  7 例（engine-loop-empty-response）。
- **R2（P1）thinking 块活回合渲染**：transcript 有 THINK 但 pty 0 标记——
  `Message.tsx` case "thinking" 在 live 支 early-return null 使折叠行不可达。移除该
  early return → 活回合 thinking 块落折叠行（∴ Thinking ⌃O，可展开）。工具进度行
  既有机制（GroupedToolUseContent 动画 dot）已覆盖。
- **R4（P2）TUI flag 形启动面**：`atlas --dangerously-skip-permissions` 等 leading-flag
  形此前落 cli 公共域交互支前向缝（launchRepl 未落盘）exit 1 死胡同（`code` 子命令
  形可用、flag 形死）。修：非 headless 的 leading-flag 形前向 TUI main()（旧仓全
  commander 面超集）；headless（-p/--print）留 cli 公共域不动。
- **R5（P2）探测轮纪律**：弱模型首回合常先 ls / node 探测 2 轮再写盘。# Doing tasks
  段补「工作区为空 / 目标文件不存在时直接创建，不先花回合探测环境」。
- **R3（P2）jsonl 双写 — 记录根因，defer 不修**：主 session 有**两套发散 transcript
  写者**（engine loop `projectInstance()` + REPL `useLogMessages` tui 本地
  `new Project()`），各带独立去重 Set 缓存，双 append 同一 session 文件。根因 +
  修复方向（收敛单写者 / 删一写者 + 判别单测）+ 风险见
  `docs/r3-jsonl-double-write-root-cause.md`。归专项波（持久化关键路径，非发布列车
  内投机改造）。round-3「session 单行」信号在 R3 修前不达标（如实记录）。

发布：GitHub master + tag v0.1.9；npm `@atlasharness/atlascode@0.1.9`。四件套绿
tsc 0 / lint 0e·0w / build 17.53MB / 全量 3254/0（基线 3247 + 7 新增）。

## v0.1.8

- 修复 P0-1 TUI 车道空回合（用户主诉，斗兽棋确定性复现）：TUI 车道
  （bin TUI 支 + launcher 薄壳）挂 ui/main 前漏 wire 壳组合根
  （8 域装配含 hooks bootstrap）→ 首轮工具执行 pre-hook 抛「hooks
  bootstrap 未注入」reject 整个 agent loop → LLM 已成功返 tool_use 但
  0 assistant 落盘 = 空回合。两 TUI 入口挂 ui/main 前 wire 组合根根治；
  headless 支不受影响（0.1.7 已 wire）。

## v0.1.1

- 修复 `--version` 显示：版本占位 `0.0.0` 闭核，改运行时包根自识别
  （`resolveCliVersion` 从 process.argv[1] 上行走 package.json 单一事实源，
  dev 态命中 repo 包根 / npm 全局安装命中 node_modules 包根）。
- 首发 0.1.0 发布面补丁（npm 通道 `@atlasharness/atlascode` 真机自动更新闭环
  0.1.0 → 0.1.1 验真通过）。

## v0.1.0

- 首发版（G-α）：
  - CLI：`atlascode`（bin = `atlas`）headless 面（`-p/--print`、stream-json、
    mcp / auto-mode / update 子命令族）。
  - 自动更新双通道：git 安装根 pull+bun+build / npm 全局安装
    `install -g @atlasharness/atlascode@latest`（`atlas update`，
    `--check` 仅查版）。
  - 模型车道 = OpenAI 协议静态键（`OPENAI_AUTH_TOKEN`/`OPENAI_API_KEY` +
    settings.json `providers`/`modelRoles` 角色池）。
  - WebSearch 客户端化：bing SERP 无 key 默认 + tavily 可选
    （`WEB_SEARCH_PROVIDER`/`WEB_SEARCH_ENDPOINT`/`TAVILY_API_KEY`，
    无 ATLAS_ 前缀；settings.json `search.tavilyApiKey`）。
  - 统一 node 运行器（bun 仅构建，bin shebang = node）。
