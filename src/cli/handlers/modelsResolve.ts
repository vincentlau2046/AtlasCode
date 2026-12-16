/* eslint-disable custom-rules/no-process-exit -- W-MODELCFG-1（0.1.148 候）：exit 0/1/2 = 契约退出语义本体（查询 CLI 进程出口点；对齐 cli 域既有合法出口点登记形） */
/**
 * `atlas models resolve` handler（W-MODELCFG-1 工单 v1.2 §1-M1）
 *
 * AtlasWeb effective model configuration contract v1 读查询入口（契约锚 =
 * docs/contracts/atlasweb-model-config-contract-v1-snapshot.md）：
 *   atlas models resolve --json --schema-version 1 [--ref <model-ref>]
 *
 * Exit 语义（契约逐字）：
 *   0 = 产出 v1 响应（含不可用形 unavailable）
 *   2 = 坏参数 / 不支持的版本
 *   1 = 查询本身失败
 * 非零 exit 时 stdout 恒空（stderr 单行诊断；宿主不透传 stderr 给浏览器）。
 *
 * stdout 恰一 UTF-8 JSON 对象 + newline：零 banner / prompt / 诊断行。
 *
 * 注入前提：EndpointConfigSource 须已注入（binMain 早拦截路径由 shell 层
 * 自注入 createEndpointConfigSource；commander 路径 getCoreDependencies
 * 组合根已注入）。本 handler 域内零 atlascode 反向依赖（boundaries DEP 面）。
 *
 * 红线（契约）：不发起推理、不网络探针、不起工具、不跑 hooks、不征询
 * trust、不改配置——查询核心为同步纯函数，本 handler 不触碰任何执行面。
 */

import {
  MODEL_CONFIG_SCHEMA_VERSION,
  resolveModelConfigQuery,
} from '../../modelprovider'

export interface ModelsResolveArgs {
  json?: boolean
  schemaVersion?: string
  ref?: string
}

/** binMain 早拦截 argv 手解析（resolve 子参数面；exit 2 形就地结算）。 */
export function parseModelsResolveArgv(argv: string[]): ModelsResolveArgs {
  const args: ModelsResolveArgs = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case '--json':
        args.json = true
        break
      case '--schema-version':
        args.schemaVersion = argv[++i]
        if (args.schemaVersion === undefined) {
          modelsResolveUsageError('--schema-version requires a value')
        }
        break
      case '--ref':
        args.ref = argv[++i]
        if (args.ref === undefined) {
          modelsResolveUsageError('--ref requires a value')
        }
        break
      case '-h':
      case '--help':
        process.stdout.write(MODELS_RESOLVE_USAGE)
        process.exit(0)
        break
      default:
        modelsResolveUsageError(`unknown argument '${a}'`)
    }
  }
  return args
}

const MODELS_RESOLVE_USAGE =
  'Usage: atlas models resolve --json --schema-version 1 [--ref <model-ref>]\n'

function modelsResolveUsageError(message: string): never {
  process.stderr.write(`error: ${message}\n${MODELS_RESOLVE_USAGE}`)
  process.exit(2)
}

/**
 * handler 本体（同步；exit 0/1/2 三分）。commander 注册路径与 binMain 早
 * 拦截路径共用（commander 路径 options 已解析，直接传 ModelsResolveArgs）。
 */
export function runModelsResolve(args: ModelsResolveArgs): void {
  if (args.json !== true) {
    modelsResolveUsageError("missing required flag '--json'")
  }
  if (args.schemaVersion !== String(MODEL_CONFIG_SCHEMA_VERSION)) {
    modelsResolveUsageError(
      `unsupported schema version '${args.schemaVersion ?? ''}' (supported: ${MODEL_CONFIG_SCHEMA_VERSION})`,
    )
  }
  let response: unknown
  try {
    response = resolveModelConfigQuery(args.ref === undefined ? {} : { ref: args.ref })
  } catch (error) {
    // 查询失败（exit 1）：stdout 恒空；stderr 单行（宿主不透传）
    const msg = error instanceof Error ? error.message : String(error)
    process.stderr.write(`error: model configuration query failed: ${msg}\n`)
    process.exit(1)
  }
  process.stdout.write(JSON.stringify(response) + '\n')
  process.exit(0)
}
