# W-RIPGREP-1 gate 判定单（2026-12-26）

- 卡：W-RIPGREP-1 rg 解析卫生卡（快版无段 L；0.1.47 简化流程先例适用——纯文本级零行为变更零产品代码）
- 工单：docs/2026-12-26-wripgrep1-ticket.md v1.0（双签：Atlas-reveiw 预审放行 msg 904334e6 + F4 终审）
- 执行形：F4 自决（零落码面，Main 不派单——流序偏差登记见工单 §3；判定单=f4 自结比例形）

## 一、采认（预审三裁定全采）

① 设计形判定 PASS——`src/sandbox/ripgrep.ts:74` 动态 resolve = 0.1.44 根修裁定面非缺陷面，禁静态化成立；方向 C（静态 import/内联二进制/vendor 复活）否决备案。
② 方向 B 销——RipgrepMissingError 现显文双修复路径已覆盖两布局形，分义无实质信息增量；0.1.44「可操作显文优于裸 ENOENT」成果保持完整。
③ §5 池序采认——pump×2 销候选转观测项（canon 10/0 + pristine 5/0 双形绿），ripgrep 先行（证据可得性偏差）。

## 二、落文（登记 1 钉形）

- `docs/release-governance.md` 新增「直验三层形常置腿清单」节：**rg-L1**（install 消费形）/ **rg-L2**（裸解包仪器形）常置腿 + 设计边界（禁改面，动态形=0.1.44 裁定面）+ 此后各版 SRI B02 活体节照此列腿实录。

## 三、首例证据（双腿实跑，本节即首例记录；正式逐版实录自下版 SRI 起）

- **rg-L1 install 消费形**：`bun test tests/unit/sandbox-ripgrep-as3.test.ts` = **14 pass / 0 fail**（48 expect，85ms；canon 口径=仓根+显式路径）——A+S3 三级 resolver 判据面全绿。
- **rg-L2 裸解包仪器形**：dist 孤立目录 + node（`cp dist → job tmp`，无 node_modules 链）`node dist/cli.js --help` = **rc0**、Usage 面正常、**stderr 0 字节**（无 stack-trace 级崩面）——rg 缺席 boot 不阻，动态形设计理据①（wrapper ESM 顶层 throw 拖垮启动）的反面活体证据（0.1.180 现建 dist；rg 形与 tip 无涉）。P1 判定单裸解包 trust grant ✓→tasks create ✓（d76de8d9 现建件）为同形先例。

## 四、判据核对

- canon 维持：本卡零产品代码零行为面，全量基线 6295/0 无涉；rg-L1 定向 14/14 全绿。
- 落文 diff：release-governance.md 一节新增；工单 v1.0 改形；**零 src/ 触碰**（提交 --stat 可证）。

## 五、结论

采认合入 master（快版无段 L、无发布槽）；常置腿自此生效（下版 SRI B02 活体节起逐版实录）。候办池：**W-RIPGREP-1 销账**；余 project-config（待 recon）。
