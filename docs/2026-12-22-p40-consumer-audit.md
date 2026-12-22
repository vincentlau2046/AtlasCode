# P40 联调审计补单 · 给 Vince-PC 的执行顺序

2026-12-22，审计基线 master `05563dae`，发布标签 v0.1.162 对应 `b4d3d190`，两点间 src 无差异。本文为评审提案。仅审查 AC-06、AC-07 的正式协议和消费前提，不代替 F4 裁决，不分配新版本号。若下游补单已落实，用用例和提交号销项，不重做。

**先做 C1 的两条失败测试，再复核 C2。C3–C5 是 AC-07 设计冻结前必须回答的问题，可以并行查证。** C1/C2 属于已上线通道的增量修正，不把它们藏进 Task 写操作提交。每卡只回报「基线 → 首个失败断言 → 修改 → 同一断言结果 → 残留」。不直接改在役环境。

## C1 · 两项可复现的答案校验缺口

定位 [askChannel.ts](../src/cli/askChannel.ts) 的 requestAnswers。既有 [答案通道测试](../tests/unit/wp40ac06-ask-channel.test.ts) 在对照树运行 `bun test --isolate tests/unit/wp40ac06-ask-channel.test.ts` 得 14 通过、0 失败。下列复现仅跑该通道，内存输入，无真实用户、模型或网络。仓库根执行，旧版应出现两个失败，修复后退出 0。

```bash
bun - <<'JS'
import { StreamJsonAskChannel } from './src/cli/askChannel.ts'
let failures = 0
for (const [key, invalid] of [
  ['Q', { session_id: 42 }],
  ['constructor', { answers: {} }],
]) {
  let id, reads = 0
  async function* input() {
    for (const change of [invalid, {}]) {
      reads++
      yield JSON.stringify({ type:'ask_user_response', ask_id:id,
        session_id:'s', answers:{[key]:'ok'}, ...change }) + '\n'
    }
  }
  const channel = new StreamJsonAskChannel({
    input:input(), write:async event => { id = event.ask_id }
  })
  const result = await channel.requestAnswers({
    sessionId:'s', toolName:'AskUserQuestion', questions:[{question:key}]
  })
  const ok = reads === 2 && Object.hasOwn(result.answers, key)
    && result.answers[key] === 'ok'
  console.log(key, reads, ok ? 'PASS' : 'FAIL')
  if (!ok) failures++
}
process.exitCode = failures ? 1 : 0
JS
```

| ID | 旧树实际 | 最小改法与验收 |
|---|---|---|
| C1a | 显式 session_id 为数字时，读一行即接受 | 允许按 v1 省略。若字段存在，须为与待答会话相同的字符串。数字、null、错误字符串均跳过，再读合法行。Web 始终传宿主绑定的真实 ID |
| C1b | 题名 constructor 且空答案时，读一行即返回，缺少自有答案 | 逐题按自有属性核验，不用原型链判定。answers 和 annotations 的构造保留合法文本键，包括与对象内建属性同名的题目。断言多题中任一缺答均不结算，第二行合法答案完整送达 |

把测试固化进原套件。附加回归包括非字符串值、未知键、错误 ask_id、注记非闭集、空白代选、重复投递和 EOF。题目唯一性已有工具校验，消费端仍要整组验证，不能过滤单题后放行。检查 warn 不回显不可信 type、键名及问题正文，只保留既定错误类别和计数。本节不证明线上 UI 已出现上述错误。

## C2 · 答案与权限分离，先测三种模式

1. 读 [print.ts](../src/cli/print.ts) 的 routePermissionVerdict 和 [问答工具](../src/engine/tools/askUser/askUserQuestionTool.ts)。当前路由以 `verdict.ask && askChannel && !autoDecide` 为条件，Auto 分类在前，Bypass 可能直接允许。单测通道通过不能证明三种模式都会询问本人。这是待实测风险。
2. 同一临时仓库，三种模式各驱动一次真实 CLI，脚本化模型提出单选、多选、补充输入，手工答案使用唯一测试值。记录 request 次数、回执模式、tool_result 是否包含该测试值的布尔结果。取消、EOF、未答不能产生“用户已回答”。另测显式禁用工具、强制规则、旧 CLI 和无 flag。硬拒绝继续优先。
3. 如有模式跳过提问，独立报裁。建议把需要用户信息的提问与允许工具执行分开；不能采信模型预填 answers 充当用户决定，不能改成自动批准。未支持时明确失败或标示不可用，禁止静默续跑。不可用时通知 Web 对应能力边界。
4. [原工单 §8](2026-12-22-p40-ticket.md) 的同 ID 重投递允许幂等。requestAnswers 每次调用生成 ID 并写一次。浏览器刷新不自动调用引擎重发，Web 应向仍持有该 pending 的宿主重新订阅。进程终止即失效。不能把 EOF 当成已验证的定时超时，若声称有超时需给实际触发者和测试证据。

## C3–C5 · 在 AC-07 写接口签字之前补齐以下输入

阅读 [AC-07 工单 §1、§2、§3、§7](2026-12-22-p40-ac07-ticket.md)。沿用只做 create/update、直接信任判定沿用既有引擎规则、D5 快照 digest 只比较相等性、独立写版本、operation_id 仅审计、Hook 语义不变等既有约束。补单不增加 claim、release、删除或后端任务库。

### C3 · 写哪一个私有清单

- **证据**　[读侧](../src/cli/handlers/taskSnapshot.ts) 按 session_id 派生私有目录，其记录核验会扫描项目集合。[任务域](../src/engine/tasks/tasks.ts) 的 getTaskListId 优先环境覆盖和团队，最后才是进程会话。工单 §1 的写命令只列 cwd，没有指定目标会话。工作区已信任也不能证明某个会话归属。
- **需冻结**　create、update、写版本读取必须显式绑定同一个已授权工作区和会话。建议沿用 `--session-id` 或等价的不透明授权引用。先验证实际目录与会话记录归属，再定位同一私有清单，不能选最新记录或新进程自己的会话。遇到共享、团队、显式列表覆盖和归属歧义时只读或拒绝，防止把不属于当前工作区的记录暴露给调用方。
- **验收**　同目录 S1、S2 和另一个同名目录 S3 均设任务 #1。只改 S1，另起进程逐个读回，S2、S3 逐字不变。错配工作区与 S1、无记录、链接换目标、环境覆盖单独测，确认无新增目录、无写入、无跨域信息差异。原 T-10 需测 ID 碰撞，不能只测不存在的任务号。

### C4 · 写版本从哪里读，谁推进

- **缺口**　§7 已指定独立计数器。旧 snapshot 的 revision 不能作为写版本，首次 update 仍需只读取得当前可写版本。明确字段、版本协商、初值、锁范围、返回冲突的回读方式及兼容行为。建议经显式协商取得同一快照的 write_revision，或专门的只读接口返回同一份数据与写版本。不能拼合两个不同时刻的读数。
- **并发**　现有 createTask 使用列表锁，updateTask 使用单任务锁。提交前列 CLI、Agent 工具、TUI、依赖更新等实际写入口，证明修改与版本推进有一致的并发保护。只让新 CLI 自增会漏掉旧入口。证明不了时 Web 维持只读。给出 Hook 拒绝、写盘失败和中断恢复时的状态表，不引入锁顺序倒置。
- **验收**　两个写者读到 n，一个修改后另一提交旧 n，后者必须冲突且不覆盖。再换 Agent 或 TUI 插入修改，重复一次。缺写版本时不发写请求。失败后重新读，不自动覆盖。

### C5 · 新建丢回执如何避免重建

- **矛盾**　T-06 要求重放不重复，§7 规定 operation_id 只做审计。create 原形没有 expected_revision；仅凭同标题或同操作号无法区分重试与第二个合法同名任务。
- **建议报裁**　保留 operation_id 仅审计，为 create 和 update 都绑定 expected_revision。丢回执后禁止自动改用新版本重试。先查同一清单，旧版本重放不可再新增。无法确认第一次结果时显示「结果待核对」，由用户查看后再决定，不按标题自动合并或报告成功。若不采用此方案，应在冻结前给出等效并发证明。
- **验收**　首次提交成功但丢弃响应，原请求重放，任务仅增一项；两次合法同名新建用新版本，确实增两项；同时两个标签创建，旧版本最多一个成功。T-06 拆成 create 与 update，记录任务数量、版本及回执，不能以 operation_id 相同断言成功。

## 发给 Web 的最小交付物

每张卡给出实际 Git SHA、正式包版本和校验值、字段与错误枚举、正常及失败样本、测试命令、结果及残留。C3–C5 未签认且正式件未验收前 Web 只读 Task。C1/C2 可独立跟踪，不等待整个任务管理项目完成。未改产品不得声明已修复。
