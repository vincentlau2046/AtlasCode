# task snapshot 落钉 h：写者清点单 + 显文提交边界（W-ATLASWEB036 ④ 切片2）

工单 §4-4.2：审计须证**所有写者（含 TUI）对同列提交边界可见**。本文为冻结
显文（0.1.154 契约面）；后续波改写路径须同步本单（fail-visible 纪律同字面
清单制）。

## 1. 列布局（单一事实）

`<ATLAS_CONFIG_DIR ?? ~/.atlas>/tasks/<sanitizePathComponent(taskListId)>/<taskId>.json`
+ `<dir>/.lock`（lockfile）+ `<dir>/<high-water-mark 文件>`。

私有列 = taskListId ≡ sessionId（getTaskListId 缺省支）。**同列双存储面**：

| 面 | 模块 | 消费者 |
|---|---|---|
| engine | `src/engine/tasks/tasks.ts` | engine Task 四件套（taskCreate/Get/Update/List tool）+ coordinator/swarm |
| kernel(TUI) | `src/kernel/utils/tasks.ts` | TUI TaskCreate/Update/GetTool、TodoWriteTool、sessionRestore、attachments、messages |

两面 dir 派生**同形**（`getAtlasConfigHomeDir()/tasks/<sanitized>/`）、API
形状同源（kernel 为旧仓逐字移植）。清点义务 = 两面各自全量。

## 2. 写者清单（按提交边界义务逐面）

### engine 面（src/engine/tasks/tasks.ts）
- `createTask` (:412)：lock → writeFile 整文件 → notifyTasksUpdated
- `updateTask`/`updateTaskUnsafe` (:479)：lock → readFile+writeFile 整文件 → notify
- `deleteTask` (:502)：lock → unlink（级联 blockedBy 回写走 updateTask）→ notify
- `blockTask` (:567)：**分步写两端**（fromTask.blocks 先写、toTask.blockedBy 后写，两次独立 updateTask）
- `claimTask` (:650)：lock 内读改写（owner/status）
- `resetTaskList` (:268)：清目录 + 写 high-water mark
- 上游调用面：engine taskCreate/Update tool（含 taskCreateTool.ts:155-166
  **落盘后 Hook 可拒/删回滚窗**）、taskStopTool/taskOutputTool（只读）、
  swarm/teamHelpers（经 facade）

### kernel(TUI) 面（src/kernel/utils/tasks.ts）
- `createTask`/`updateTask`/`updateTaskUnsafe`/`deleteTask`/`blockTask`/`resetTaskList`
  （:147-444，API 逐字同形，独立 lockfile 实现同 `.lock` 命名）
- 上游调用面：TUI TaskCreateTool:81 / TaskUpdateTool:273 / TaskGetTool /
  TodoWriteTool / useTasksV2（resetTaskList）/ sessionRestore / attachments（读）

## 3. 显文提交边界（读者侧契约 = snapshot 投影器）

1. **整文件 writeFile、无 tmp+rename**：读者可观察**撕裂写**（半截 JSON）。
   投影器处置 = fail-visible：unparseable → `inconsistent`（查询）/事件面
   回合中跳帧 + 终局显式 error 事件（落钉 j）。**两次相同读取不足证已提交**
   ——终局 unavailable/inconsistent 是安全错误形，宿主按落钉 j 重试指引处置。
2. **blockTask 中间态可见**（A.blocks 已写、B.blockedBy 未写）：投影器对
   非对称不报 inconsistent（blocks=[B] + blockedBy=[] 合法形）——**容忍中间
   态而非掩盖**；悬空（指向不存在任务）才 inconsistent。
3. **Hook 回滚窗**（taskCreateTool 落盘后 Hook 拒绝删回滚）：回滚前读者可
   见短命任务；snapshot 是只读核对形，不修复不等待；短命任务进快照 = 记录
   真实列态，非缺陷。
4. **锁面**：两面均持不可重入文件锁做读改写；**禁持锁运行外部 Hook** 的
   现状核 = engine taskCreateTool Hook 在锁释放后（updateTask 返回即释锁，
   call 面后续 hook 不持锁）；kernel 面 TodoWrite/TaskCreate 同形。后续波
   改写者若引入锁内 Hook 须先改形再落码（锁面预注册纪律）。
5. **旧版写者/崩溃残留兼容**：`.lock` 残留（wx 竞争失败重试）、半截 JSON
   （inconsistent fail-visible）、high-water mark 缺失（幂等重建）——均不
   由 snapshot 读路径修复（零修复数据红线）。

## 4. 待 f4 采认

- 上限建议值冻结：TASK_SNAPSHOT_MAX_TASKS=1000 / MAX_SUBJECT_BYTES=512 /
  MAX_BYTES=1MiB（snapshot.ts 常量，超限 too_large）。
- blockTask 中间态容忍（§3-2）与 Hook 回滚窗记录（§3-3）作为 v1 显文
  限制（工单「禁暴露中间态」以读者容忍 + fail-visible 达成；写端事务
  标记 + 单调代际为后续波候选，非本契约）。
