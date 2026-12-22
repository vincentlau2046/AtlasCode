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
