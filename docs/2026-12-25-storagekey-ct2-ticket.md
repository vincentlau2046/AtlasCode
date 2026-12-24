# 存储键单射 + CT2 并波工单 · 两卡序贯（Code 0.1.179/0.1.180 计划槽）

- **v1.0（2026-12-25 预审折入）**：放行零必改+**登记 1 落文（窗组合语义）**——三代链**链级窗以最新卡发布为锚**（每卡发布刷新全链回退有效期：卡 2 发布时 lossy 末链窗承卡 2 锚=用户利益最大化零迁移面增；链序单测含窗组合腿=卡 2 窗内 lossy 末链回退在场直证）。预审补强认定：memory 直名禁含 `-`→永不以 `-h` 起头=**零交结构性保证强于先例**（tasks 直名可含 `-`/`_` 零交依赖 session-id 族形状）——移植不弱于先例在案。
- **v0.9（2026-12-25 起草）**：勘察基座 @86e36a56（F4 采认零必改）+ 登记 3 落文（F4 采认：(a) 迁移面三分列 (b) 共存窗两腿 (c) 255 bytes 边界腿）。
- 地位：候办池并波（用户 2026-12-24 亲键）；勘察=docs/2026-12-25-storagekey-ct2-survey.md（§0 四锚+三件勘定唯一事实源）；tasks 先例形=taskListDirName（0.1.154 在役形制锚）。
- 流序：本工单 → Atlas-reveiw 预审 → F4 终审双签 → 实施（**两卡序贯**：卡 1→gate→段 L→卡 2→gate→段 L，一次一卡）→ 锁配对行随记。

## §0 活码重核清单（实施前 Main 对 tip 复核落回执）

①taskListDirName tasks.ts:366 双命名空间形（sanitize 恒等判别+`-h`+sha256[:24]）②sanitizePath shared/path.ts:89 非单射形+MAX_SANITIZED_LENGTH 超长分支 ③getAutoMemPath paths.ts:213 调用形+memoizeOnProjectRoot 键面 ④getAutoMemBase paths.ts:192 TODO 原文（projectRoot 字面）⑤resolveProjectConfigKey configWriteCore.ts:213 findCanonicalGitRoot 字面逐级（CT0 实锚）⑥memory 执法侧六消费面（memoryFileDetection 双副本/index/swarm teamMemoryOps/tui attachments/permissions filesystem）⑦getTaskPath sanitizePathComponent UUID 族恒等（0.1.154 落钉零变锚）。任一偏差回卡报裁。

## 卡 1 · memory 单射化+迁移面①（0.1.179 槽）

**冻结面**：getAutoMemPath 换装 taskListDirName 同构双命名空间——sanitizePath(getAutoMemBase(cwd)) 恒等→直名（存量恒等键零变=0.1.154 读侧落钉同形）；非恒等→`-h`+sha256(键)[:24]（与直名空间零交互单射——`/w/a-b`/`/w/a_b` 异映销账）；**超长哈希后缀分支裁除**（被双命名空间覆盖——登记：与先例零 delta 合法，F4 采认①）。**迁移面①（lossy 碰撞面）**：惰性重键（各项目下次激活按新键自建；旧目录孤儿化保留只读）+**过渡读回退**（新键目录缺席时读旧 lossy 键目录；窗常数+文档钉——裁定⑤）。
**判据（登记 b/c 折入）**：恒等键直名零变/碰撞对异映/迁移窗两腿（**窗内回退在场**=新键缺席+旧键在场→读得旧内容；**窗外消失**=版本注入隔离面——窗常数超时或版本旗标判定后回退关闭，时钟/版本注入隔离测试形）/**255 bytes 边界实测腿**（恒等长路径目录名 ≤255 文件系界——含 `-h`+24hex 形总长核）+/W48 §十二 F2 T 系回归不破+副作用零（读面）。
**停止条件**：批量迁移出现/孤儿目录清理/产品 colorize 外域触碰/三腿断言改动。

## 卡 2 · CT2 realpath 入键+迁移面②③（0.1.180 槽）

**冻结面**：findCanonicalGitRoot realpath 解析入列键推导（trust/列键同源收敛=CT0 建议方向+CE1 裁定 5 承接——**别名入站同列=CT0 发现 1 销项**）；**getAutoMemBase canonical 履行**（paths.ts:192 TODO 销项——**最小 diff 形**，F4 登记④裁定入卡 2）——memory/tasks 键同源化（同项目单键）。**迁移面②③分列**（登记 a：canonical 面/tasks realpath 面——与面①同策【惰性重键+读回退】但**判据腿各自独立**防 canonical 回退腿漏配）。**三代读链（候 F4 终审确认，f4 预裁）**：卡 2 回退序=[canonical+单射]→[字面+单射]→[字面+lossy]（有界三代；写恒落当前键；每代窗形两腿同形）——卡 1/卡 2 背靠背重键的链式回退唯一干净形。**窗组合语义（预审登记 1，v1.0 落文）**：链级窗以**最新卡发布为锚**——每卡发布刷新全链回退有效期（卡 2 发布时 lossy 末链窗承卡 2 锚=T0+Δ+30d 形；用户利益最大化+零迁移面增）；链序单测含**窗组合腿**（卡 2 窗内 lossy 末链回退在场直证）。
**判据**：别名入站同列活体（symlink cwd→与 realpath cwd 同键同列——CT0 场景复跑）/迁移面②③窗形两腿各表/三代链序断言/255 边界/-h 族回归+getTaskPath UUID 族零变。
**停止条件**：批量迁移/trust 门语义变更（仅键推导面）/产品域越界（tasks 写侧语义禁触碰）。

## §5 裁定点（f4 预裁，双签确认或改裁）

① **双命名空间移植保真**：与 taskListDirName 逐构件同构（判别/哈希域/前缀零交——差class仅 sanitize 字符集 [^a-zA-Z0-9] vs [^a-zA-Z0-9_-]，保真对树直证）。② **过渡窗常数**：预裁 30 天（常数+文档钉+版本注入隔离；窗内写分歧显文=旧版进程写旧键——新键读回退得旧内容=诚实 eventual 形，登记 b 显文随回执）。③ **三代读链有界**：卡 2 面深即三链，禁递归无界（链序单测锁形）。④ **孤儿目录清理**=候用户另案（诊断≠清理授权；本波零清理）。⑤ **版本槽 0.1.179/0.1.180 计划槽不预占**；单组织形延续；锁配对行随记。

## §6 交付顺序

卡 1：开工复述→RED→GREEN→f4 gate→段 L 0.1.179→卡 2 同形→段 L 0.1.180→锁配对行随记→（候办池清）。
