# colorize-d4 工单 · 测试 rig 环境红三腿修复（零产品面，无发布槽）

- **v1.0（2026-12-24 预审折入）**：放行零必改+机制钉④⑤补强落文（level 覆写=官方支持面/判别锚 RED→GREEN 可证伪结构保留；旧头注 0.1.38 坑注记=旧锁对策在 chalk 6 结构性失效——文档漂移随修采纳）。
- **v0.9（2026-12-24 起草）**：候办池首卡（用户 2026-12-24 亲键；积压自 0.1.157 波定谳 fcb45dcf）。
- 定性：**测试 rig 环境红**（非产品回归）——0.1.156 gate 绿→0.1.157 波起三腿红，W-0138A 判定单 §8 已定谳「chalk 环境面与本波零文件交集」。修形=测试单文件，**零产品触碰、零发布槽**（快版流：工单→预审→双签→Main→gate 定向→合入 master）。

## §0 机制钉（f4 出稿实勘直证，实施前 Main 对 tip 复核）

- **chalk 6.0.1 import-time level 锁**：`bun -e` 直证——静态 `import chalk` 后 `chalk.level=0`（无 FORCE_COLOR 面），**后置 `process.env.FORCE_COLOR='3'` 不改 level**（env 注入无效——chalk 6 于模块导入时锁定，弃惰性求值）。
- **测试文件 import 序陷阱**：colorize-d4.test.ts :13 静态 `import chalk` 先于 beforeAll 的 FORCE_COLOR 注入——共享单实例 level 恒 0 → colorize 三腿 SGR 缺席。
- **修形假设直证**：`chalk.level=3` 显式赋值后动态 import colorize → 裸名 `red`→`\u001b[31m` 产出（bare≡ansi: 同形在证）。
- 0.1.156 绿→红 delta = chalk ^6 minor 升级（4/5 惰性语义→6 import 锁）期间落地，非 bun 侧（bun 1.4.4 现役）。
- 产品面零涉：真 TTY 环境 chalk 导入时 level≥2 照常；colorize 入口 bare→ansi: 归一（0.1.39 D4 根修）行为不变。

## §1 修形（单文件单点）

colorize-d4.test.ts beforeAll：`process.env.FORCE_COLOR='3'` 之后**加一行 `chalk.level = 3`**（显式模拟本腿意图的真彩终端面——chalk 6 下 env 后置失效的唯一等价形；头注同步更新 0.1.38 探针坑注记为 chalk 6 import 锁语义）。三腿断言零改动（判别锚「突变恰红」保留：无 level 赋值即红）。

## §2 判据

- 定向三腿 GREEN（裸名 foreground/background/16 名全在场——bare≡ansi: 同形锚不变）。
- 全量 unit --isolate fail 集 **5→2**（colorize-d4 ×3 销账；余 G-1/G-3=已批架构门小波另卡）。
- 产品面零 diff（`git diff --stat` 仅 tests/unit/colorize-d4.test.ts）。

## §3 停止条件

产品源码触碰（colorize.ts/TUI 域任何文件）/ 修形超出 beforeAll 单点 / 三腿断言改动——出现即停。

## §4 交付顺序

开工复述（§0 复核）→修形单提交→f4 gate 定向（三腿+全量 fail 集 5→2+零产品 diff 直证）→合入 master（无段 L——零发布槽）。
