# Gate 判定单 · 存储键单射卡 1（memory 双命名空间+迁移面①）——f4 复核线

- 判定：**采认放行段 L（0.1.179 候，F4 发令）**——2026-12-25 atlas-mainline-f4 gate 复核线
- 对象：worktree `worktrees/storagekey-c1`（分支 worktree-storagekey-c1，基 cbb5d653）；单提交 ec1660fb（9 文件 +480/−8：shared/path+index、memory/paths+index、tui/memdir/paths、tui/utils/path+memoryFiles、tests×2）
- 工单：docs/2026-12-25-storagekey-ct2-ticket.md v1.0 @cbb5d653（预审放行零必改+登记 1；F4 双签）；勘察基座 @86e36a56

## 一、全 diff 复核（对卡逐条）

**projectKeyDirName 入 shared/path 单源**（taskListDirName tasks.ts:366 逐构件同构；恒等判别含长度分支→直名恒 ≤200<255 文件系界；`-h`+sha256[:24]=26 字符；超长哈希后缀分支裁除=F4 采认①）；**零交结构性保证**：memory 直名 charset `[^a-zA-Z0-9]` 禁含 `-`→永不以 `-h` 起头（强于 tasks 先例——预审认定随档）。**双副本同构换装**（§0-⑥ 增量发现：键推导 engine memory/paths.ts:213+TUI tui/memdir/paths.ts:232 两副本——TUI 副本经 shared 单源 helper 再导出，逐构件同形保真对树直证；getAutoMemBase 两副本零触碰=canonical 履行留卡 2）。**迁移面①**：惰性重键（写面恒新键 getAutoMemPath 自建；旧目录孤儿化只读零迁移零清理）+`resolveAutoMemReadDir` 过渡读回退（窗 30 天锚 2026-12-26T00:00Z；now 参时钟注入隔离；两次 existsSync 只读判定副作用零；override 面先于回退）+`getAutoMemLegacyDirName`（sanitizePath 直用=**旧形逐字节复现**含超长哈希后缀分支——回退读命中存量目录之必要形，活体直证）。**接线单点**：memoryFiles.ts 内容注入读径→`getAutoMemEntrypointReadPath`（迁移面①唯一内容读面；提示文本/写面 getAutoMemEntrypoint 恒新键分立）。

## 二、候裁两项（Main 随报，f4 采认）

(a) **窗内列举/探测面根新键**（memoryFileDetection、attachments RootedMemoryStore、team entrypoint）——旧目录文件窗内不出现在列举（孤儿只读语义）；MEMORY.md 内容注入已接线回退覆盖=用户可见面不缺——采认（全列举面穿回退=混态复杂度不成比例，窗有界+内容主面已覆盖）。(b) **TUI getAutoMemBase 扩可选参形**（缺省零变）——采认。

## 三、四件套

1. tsc rc0。2. lint 3 红=基线精确。3. 定向 51/51（memory-paths 双命名空间新腿+TUI dualns 同构族——RED 先行直证：修形前导出面缺席 2 文件 fail）。4. 全量 unit --isolate **6275 pass / 2 fail=G-1+G-3 基线签名精确**——零卡 1 引入。

## 四、独立活体（gate 自跑 bun -e 直证）

碰撞对 `/w/a-b`≡`/w/a_b`→**异映**（-hda716785/-h69c0001a，均 -h 形 26 字符=W48 §十二 F2 销账）；纯字母数字键恒等直名（永不 -h 起）；>200 长键→哈希形（长度分支在证）；**legacy 形逐字节**（sanitizePath('/w/a-b')='-w-a-b'=旧盘上目录名复现——回退读命中保证）。

## 五、行为面显文（登记，非缺陷）

**路径键含 `/` 恒非恒等→全部存量项目记忆目录重键至 -h 形**（广谱于勘察「碰撞受害目录」框架——工单冻结面「非恒等→哈希」逐字覆盖，迁移策略同形所辖）：窗内读回退保内容可见、写面新键自建、**窗外（30 天）旧目录孤儿化读不可见**——用户可见面=30 天宽限后未再写项目记忆视觉重置。直名分支对路径键域为空集（结构保留=先例同构+未来键形）。

## 六、结论

采认放行段 L：0.1.179 候（合入面=tip ec1660fb，段 L 前 fetch 核对 tip SHA；「更锚」约定有效）；卡 2（CT2 realpath+getAutoMemBase canonical+迁移面②③）候卡 1 段 L 后序贯开工；worktree storagekey-c1 保留候段 L 后清理授权。
