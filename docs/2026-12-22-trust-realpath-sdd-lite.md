# W-0138 残余卫生卡 SDD-lite：engine trust CLI 双侧 realpath 归一（0.1.160 候）

- 出单：atlas-mainline-f4 · 2026-12-22 · 依据 = W-0138 波 0.1.159 候登记（F4 裁定分版独立链）+ Mac 7 红根因家族残余（alias 混形卫生缺陷，alias 对齐修保留项的引擎侧对应面）+ P39 G2 段 L 闭后触发
- 形制：SDD-lite（小卡单面；Atlas-reveiw 快审后触发 Main；段 L 授权带内门禁照旧）
- 配对面（非本卡范围，AtlasWeb lane 随行知会）：宿主 registry available() 展示路径形归一——两改动分属两仓松耦合（engine = 信任键判定面；host = 展示面），分版不互阻

## 0. 问题面（活证在档）

macOS /var ↔ /private/var 目录别名双形：同一直录可产生两种持久化键形。实测（Mac 05 验收 wtrust1 轮）：fixture 预置键 `/var/...` 形，engine trust CLI 查询键 realpath 后 `/private/var/...` 形——**键形失配 → status direct/inherited 双失配**（T02-b/T03-a 错误形在档）。Linux 无别名幸存 = 平台差分假象根因之一。

- 现状：写入侧（TUI/engine grant）经 kernel 键同源（canonical git root 归并）已 canonical；**读取侧对持久化键零归一**——非 canonical 形的既有记录（fixture/外部写入/host 直写配置根）成为孤儿键（status 查不中、grant 重写重复键）。
- 现役影响面：零（F4 裁定在档——trust 契约 0.1.157 新生 + web/TUI 双流程均 canonical 写入；孤儿键仅理论面）。本卡 = 潜伏鲁棒性收口，非缺陷修复。

## 1. 修形（最小面）

**双侧 realpath 归一**（`permissions trust status|grant|revoke` 共用键判定核）：

1. **查询键**：现形保持（canonical git root 归并，kernel seam 单源——零动）。
2. **持久化键读侧归一**：config `projects` 键枚举时对每键做「同键判定」——`realpath(持久化键)`（或等价 canonical 化）与查询键相等 → 视为命中（读侧命中判定经共享 helper 单源，禁在 status/grant/revoke 三处各写一份）。
3. **写入键**：grant/revoke 落盘键 = 查询键原形（canonical）——**不迁移不改写既有记录**（零迁移义务；孤儿键命中读取后是否归并落盘 = 不做，v1 只读命中，避免写放大与并发窗）。
4. **幂等/revision 语义零变**：命中即既有 record——expected_revision 对账、result 回放、revision 单键单调全部照旧（本卡只动「哪条 record 算命中」，不动 record 生命周期）。

## 2. 边界与非目标

- 零 scope_denied / 零错误枚举变化（错误闭集六值原样）。
- 零宿主契约变化（trust status wire 形逐字不变——inherited_from 等回显值保持既有形；宿主零感知）。
- 非目标：键归并落盘（写侧清理）、TUI 面变化、Web registry available() 归一（AtlasWeb lane 随行卡）。
- realpath 失败边缘（持久化键指向已消失目录）：realpath throw → 该键不参与同键判定（视同未命中）——fail-closed 与现形一致，零新错误值。

## 3. 测试腿（T-01–T06）

- T-01 status：持久化键别名形（`/var/...`）+ 查询键 realpath 形（`/private/var/...`）→ 命中（direct/inherited 正确回显；Linux 等价构造用 symlink 目录对）。
- T-02 grant：查询键 canonical 落盘；同名别名形既有记录在场 → 命中既有 record（result 回放/revision 不变，不产生第二键）。
- T-03 revoke：对别名形既有记录命中撤销语义照旧（状态幂等⑦）。
- T-04 canonical 用户零变：全 canonical 键环境 → 与 0.1.159 行为逐字同（回归腿）。
- T-05 realpath 失败键：悬空别名记录在场 → 不命中、不抛、零新错误值（fail-closed）。
- T-06 哨兵：查询只读红线（trust status 零写）+ 六计数哨兵沿用 A 卡形。

## 4. 审计焦点预注

1. 同键判定的归一 helper 单源位（kernel seam）与 A 卡键同源收敛的叠接面（禁第三处键形逻辑）。
2. T-02 不产生第二键的并发窗（两进程 grant 同录别名形同时落盘）——expected_revision 乐观并发是否已覆盖（预答：写侧键形 canonical 单值化后同键，乐观锁覆盖；读侧归一只影响命中判定不入写路径）。
3. Linux 等价构造（symlink）与 macOS 真别名（/var→/private/var）判据同构性——测试不得只测 symlink 形。

## 5. 快审落钉折入（Atlas-reveiw 2026-12-22，v1.1 = 冻结形）

- **快审结论：通过 + 落钉 3（冻结前折入，快版不另轮——D1-RIDER 先例流序）。**
- **落钉 1（判定形对称化 + 多命中确定性）**：§1.2 同键判定改**对称形 `realpath(持久化键) === realpath(查询键)`**（查询键已 canonical 时第二次 realpath 幂等零成本；findCanonicalGitRoot = git root 归并非路径 realpath，非对称比较残留环境差）。**双形记录并存命中确定性规则**：/var/x 与 /private/var/x 两 record 同时在案（状态可能分叉）→ **精确串匹配优先 → realpath 等价次之；禁止依赖遍历序**。
- **落钉 2（T-02 前提实证 + 回裁条件）**：T-02 判据增断言「**alias cwd 与 realpath cwd 两进程 grant 落同一键**」——findCanonicalGitRoot 在 macOS alias cwd 下产 realpath 形系静态未证假设（normalize 仅斜杠形）；若实证产 alias 形 → 双键面成立、乐观锁不覆盖跨键 → **回裁**（本卡停，报 F4 重钉修形面）。
- **落钉 3（平台矩阵判据）**：T-01/T-05 双平台矩阵双跑——Linux symlink 构造 + macOS 真别名（/var↔/private/var），**macOS 腿 = Mac lane（atlas-mainline-f4）承担**；判据同构 = helper 行为平台无关断言，非单形覆盖（防「Linux symlink 绿 = alias 收口」假象）。
- 其余焦点钉形：helper 单源位 = kernel seam 与 A 卡键同源链同域，(a) 查询键 canonical 化与 (b) 持久化键同键判定**语义分立不合并**（(a) 现形零动）；零 scope_denied/零 wire 变/零宿主感知；配对面分仓松耦合不互阻。

## 6. v1.2 安全修形增补（2026-12-22，atlas-mainline-f4 回裁——Main 安全审查 F1/F2）

- **F1 [HIGH] 实锤（Main lane 探针复现在案）**：读对称（realpath 双侧等价）+ 写不对称（revoke 仅落 canonical，§1.3 零改写）→ revoke 后别名侧信任存活（alias cwd 再 status direct:true）——撤销完整性破口。
- **回裁 = 修形候选 (a)**：**revoke 清扫全部 realpath 等价记录 + canonical → hasTrustDialogAccepted=false**（不删条目 A-T14 形延伸；写放大有界；锁内单原子写；零键迁移）。**非对称原则钉形：收权从严（revoke 全等价面）、授权从俭（grant 最小面——canonical 单写，他别名记录留 false = fail-closed）**。§1.3 释义订正：「零迁移零改写」= 卫生性键搬迁禁令；撤销的安全语义清扫不属迁移（revoke 操作域 = 命中记录集等价面全组）。
- **F2 [MED] = 接受风险 + 显文**：可变 symlink 批准后重指向 = path-string 信任模型固有面（rm+重建同类；realpath 重指向未扩权）；身份钉死（dev+ino）= 独立卡候需求出现，本卡不做。
- 回归腿增：revoke 经 canonical 后 alias 侧 status 验伪 direct=false + 反向分叉腿 + grant 侧最小面腿；T-03b「别名记录零触碰」断言废止换新形。
- gate §6 相应面加批注（T-03b 采认被本回裁 supersede——诚实入档）。

## 7. v1.3 显文增补（F1' 回裁，2026-12-22）

- **F1'（悬空别名复活洞）= 登记接受风险 + 残留面显文**：revoke 时 realpath 失败的 granted 记录不入清扫组（不可证等价）→ revoke 后路径恢复记录复活。残留面 = 悬空+granted 记录复活窗（条件性窄窗；「删+重建信任存活」本体为 F2 接受面）。**不可解析记录身份不可知——清扫越界风险（误清无关工作区 grant，卸载卷例）> 窄窗复活**；收权从严适用域 = 可证等价面。**dev+ino 身份钉死独立卡 scope 并 F2/F1' 两面**（需求出现再启动）。
