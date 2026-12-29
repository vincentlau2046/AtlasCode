# AtlasWeb 第四批回合证据 SDD

基线 master 3171280c，AtlasCode 0.1.181，Web 0.1.55。两次 EOF 只能证明读取结束。浏览器连接、stdin、引擎回合和交付分别核实。目标为 E03–05、E09、E11–13 提供可归属证据。旧 Web 无参数时保持原协议。

## 协商和归属

在工作区 cwd 运行 atlas turns capabilities --json，校验返回 v=1 和各项版本。缺失、未知、非 JSON 或失败均禁用对应能力。宿主为每轮和每次进程实例分别生成新 UUID。仅 -p 单文本输入、stream-json 输出可加 --web-turn-id <uuid> --web-run-id <uuid>。逐项追加 --ask-diagnostic-version 1、--ask-end-version 1、--ask-consumed-version 1、--turn-record-version 1。前三项要求 --ask-channel stream-json。任务绑定 turn_id 必须一致。

所有新增 system 行带 v=1、workspace_id（permission_mode 同源）、session_id（resume/fork 之后）、turn_id、run_id、sequence，提问另带 ask_id。宿主核对实际 child 和全域，创建轮绑定前缓冲，忽略旧域和重复序号。仅诊断和回执走白名单，原请求仍经原通道传递。禁止将问答、工具参数、原始行或凭据写入诊断或回合记录。

## AC01～03

ask_channel_diagnostic 报 request_emitted、stdin_eof、response_consumed 和 elapsed_ms，source_already_closed 表示开始请求时输入源已知结束。ask_user_settled 分别按开关报 closed/stdin_eof 或 answered/answer_consumed。答案完整校验后才确认。非法行继续等待。异常读失败报 failed/channel_error。SIGKILL 不保证事件。宿主关闭只清对应进程，提交未知不重发。旧版仅显示已提交。消费不代表业务成功。

## AC04

atlas turns get --session-id UUID --turn-id UUID --run-id UUID --json --version-contract 1（同 cwd 和用户配置目录）。只读精确查询。按域独占登记，首个正常或错误 result 产生 completed 或 failed，原子公布，不能覆盖。无记录、挂起、损坏、强停、未落盘均 unknown，terminal=false。取消由宿主另行核实。该记录只证明主回合结果，不能证明子任务完成、进程退出或文件交付。宿主与结果冲突时列出冲突，禁止自动重试。

## 其他范围与验收

AC05 沿用 plan v1 复核，无权从正文恢复模式。AC07 复用 task_execution，缺少关联的代理保持会话级。AC08 第四批按明确约定相对路径逐项复查存在性和访问性，保留部分结果，验证未运行标未知。禁止由写操作推导交付。AC09 延后。CP1、AC06 暂停。

验收覆盖独立开关、旧版、错误域、EOF 后再次请求、非合格答案、消费一次、跨进程查询、错误与缺失记录、重复身份、隐私及实际候选包。回退移除全部新增参数，旧 Web 不依赖新事件。
