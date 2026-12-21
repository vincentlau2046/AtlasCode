/**
 * W-0138A W1（0.1.157 候）：permissionsTrustCore 判别单测——SDD §6 A-T 腿
 * 的核级映射（D6 进程出口 rc 形腿归 W2 handler 测试）。
 *
 * 零真实户盘：config 文件 = temp 目录 deps.file 注入；ATLAS_CONFIG_DIR 指
 * temp（backup 轮换面隔离）；写面走真 kernel writeConfigWithLockCore
 * （同核——A-T09/T13/T14/T16 语义实证含 pickBy 透传）。
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve } from 'path'

const ROOT = join(import.meta.dir, '..', '..')
const TMP = join(tmpdir(), `w0138a-w1-${process.pid}-${Date.now()}`)
const CONFIG_FILE = join(TMP, 'atlascfg', '.atlas.json')

beforeAll(() => {
  mkdirSync(TMP, { recursive: true })
  // backup 轮换面隔离（kernel getConfigBackupDir = ATLAS_CONFIG_DIR/backups）
  process.env['ATLAS_CONFIG_DIR'] = join(TMP, 'atlascfg')
})

afterAll(() => {
  delete process.env['ATLAS_CONFIG_DIR']
  try {
    rmSync(TMP, { recursive: true, force: true })
  } catch {
    // 清理失败不掩红
  }
})

const { parseTrustArgs, queryTrustStatus, applyTrustChange, computeTrustIdentity } =
  await import(join(ROOT, 'src/cli/permissionsTrustCore.ts'))
const { computeWorkspaceId } = await import(
  join(ROOT, 'src/permissions/workspaceIdentity.ts')
)

/** temp 工作区目录（非 git 仓 → 键 = normalize(resolve(cwd))）。 */
function makeWorkspace(name: string): string {
  const dir = join(TMP, 'ws', name)
  mkdirSync(dir, { recursive: true })
  return dir
}

function resetConfig(content?: string): void {
  mkdirSync(join(TMP, 'atlascfg'), { recursive: true })
  if (content === undefined) {
    try {
      rmSync(CONFIG_FILE, { force: true })
    } catch {
      // absent ok
    }
  } else {
    writeFileSync(CONFIG_FILE, content, { mode: 0o600 })
  }
}

const DEPS = { file: CONFIG_FILE }

describe('W-0138A W1 parseTrustArgs（审计必改 1 分界）', () => {
  test('status 合法形 → ok', () => {
    const r = parseTrustArgs(['status', '--json', '--version-contract', '1'])
    expect(r.ok).toBe(true)
  })

  test('未知子命令 → rc2 形（kind:argv）', () => {
    const r = parseTrustArgs(['touch', '--json', '--version-contract', '1'])
    expect(r.ok).toBe(false)
    if (r.ok === false) expect(r.kind).toBe('argv')
  })

  test('缺 --json / 错 --version-contract → argv', () => {
    for (const a of [
      ['status'],
      ['status', '--json', '--version-contract', '2'],
      ['status', '--json'],
    ]) {
      const r = parseTrustArgs(a)
      expect(r.ok).toBe(false)
      if (r.ok === false) expect(r.kind).toBe('argv')
    }
  })

  test('grant 缺三绑定 flag → argv（逐枚）', () => {
    for (const a of [
      ['grant', '--json', '--version-contract', '1'],
      ['grant', '--json', '--version-contract', '1', '--workspace-id', 'w-abc'],
      [
        'grant',
        '--json',
        '--version-contract',
        '1',
        '--workspace-id',
        'w-abc',
        '--expected-revision',
        '0',
      ],
    ]) {
      const r = parseTrustArgs(a)
      expect(r.ok).toBe(false)
      if (r.ok === false) expect(r.kind).toBe('argv')
    }
  })

  test('--expected-revision abc（非法数字）→ argv；-1（负值）→ semantic invalid_request', () => {
    const base = ['grant', '--json', '--version-contract', '1', '--workspace-id', 'w-abc', '--operation-id', 'op-1']
    const r1 = parseTrustArgs([...base, '--expected-revision', 'abc'])
    expect(r1.ok).toBe(false)
    if (r1.ok === false) expect(r1.kind).toBe('argv')
    const r2 = parseTrustArgs([...base, '--expected-revision', '-1'])
    expect(r2.ok).toBe(false)
    if (r2.ok === false) expect(r2.kind).toBe('semantic')
  })

  test('--workspace-id 缺 w- 前缀 → semantic invalid_request（rc0 形）', () => {
    const r = parseTrustArgs([
      'grant', '--json', '--version-contract', '1',
      '--workspace-id', 'myproj', '--expected-revision', '0', '--operation-id', 'op-1',
    ])
    expect(r.ok).toBe(false)
    if (r.ok === false) expect(r.kind).toBe('semantic')
  })
})

describe('W-0138A W1 status（A-T01/03/05/06/08 + 零副作用）', () => {
  test('A-T01 空配置：全 false / revision 0 / 零文件创建', () => {
    resetConfig()
    const ws = makeWorkspace('t01')
    const r = queryTrustStatus(ws, DEPS)
    expect(r.ok).toBe(true)
    if (r.ok === true) {
      expect(r.status.direct).toBe(false)
      expect(r.status.inherited).toBe(false)
      expect(r.status.effective).toBe(false)
      expect(r.status.revision).toBe(0)
      expect(r.status.inherited_from).toBeUndefined()
      expect(r.status.allowed_actions).toEqual(['grant', 'revoke'])
      expect(r.status.workspace_id).toMatch(/^w-[0-9a-f]{16}$/)
    }
    expect(existsSync(CONFIG_FILE)).toBe(false)
  })

  test('A-T02 直接授权 → 另调用（新读）status direct=true revision=1', () => {
    resetConfig()
    const ws = makeWorkspace('t02')
    const w = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(w.ok).toBe(true)
    if (w.ok === true) expect(w).toEqual({ ok: true, revision: 1, result: 'granted' })
    const r = queryTrustStatus(ws, DEPS)
    expect(r.ok).toBe(true)
    if (r.ok === true) {
      expect(r.status.direct).toBe(true)
      expect(r.status.inherited).toBe(false)
      expect(r.status.effective).toBe(true)
      expect(r.status.revision).toBe(1)
    }
  })

  test('A-T03 父级授权子目录：inherited=true + inherited_from=父键', () => {
    resetConfig()
    const parent = makeWorkspace('t03')
    const child = join(parent, 'child')
    mkdirSync(child, { recursive: true })
    const g = applyTrustChange({ action: 'grant', cwd: parent, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(g.ok).toBe(true)
    const r = queryTrustStatus(child, DEPS)
    expect(r.ok).toBe(true)
    if (r.ok === true) {
      expect(r.status.direct).toBe(false)
      expect(r.status.inherited).toBe(true)
      expect(r.status.effective).toBe(true)
      expect(r.status.inherited_from).toBe(normalizeKeyFor(parent))
    }
  })

  test('A-T04+T05 直接+继承并存 → revoke 直接：effective 仍真（inherited）+ revision+1', () => {
    resetConfig()
    const parent = makeWorkspace('t04')
    const child = join(parent, 'c')
    mkdirSync(child)
    applyTrustChange({ action: 'grant', cwd: parent, expectedRevision: 0, operationId: 'op', deps: DEPS })
    applyTrustChange({ action: 'grant', cwd: child, expectedRevision: 1, operationId: 'op', deps: DEPS })
    const rev = applyTrustChange({ action: 'revoke', cwd: child, expectedRevision: 2, operationId: 'op', deps: DEPS })
    expect(rev.ok).toBe(true)
    if (rev.ok === true) expect(rev.revision).toBe(3)
    const r = queryTrustStatus(child, DEPS)
    expect(r.ok).toBe(true)
    if (r.ok === true) {
      expect(r.status.direct).toBe(false)
      expect(r.status.inherited).toBe(true)
      expect(r.status.effective).toBe(true)
    }
  })

  test('A-T06 同名不同父两目录键独立互不串', () => {
    resetConfig()
    const a = makeWorkspace('t06/a')
    const b = makeWorkspace('t06/b')
    applyTrustChange({ action: 'grant', cwd: a, expectedRevision: 0, operationId: 'op', deps: DEPS })
    const ra = queryTrustStatus(a, DEPS)
    const rb = queryTrustStatus(b, DEPS)
    expect(ra.ok === true && ra.status.direct).toBe(true)
    expect(rb.ok === true && rb.status.direct).toBe(false)
  })

  test('A-T08 配置损坏：status config_corrupted 无 effective/direct 字段；grant 拒写零覆盖', () => {
    resetConfig('{oops')
    const ws = makeWorkspace('t08')
    const before = readFileSync(CONFIG_FILE, 'utf8')
    const r = queryTrustStatus(ws, DEPS)
    expect(r.ok).toBe(false)
    if (r.ok === false) expect(r.errorCode).toBe('config_corrupted')
    const w = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(w.ok).toBe(false)
    if (w.ok === false) expect(w.code).toBe('config_corrupted')
    expect(readFileSync(CONFIG_FILE, 'utf8')).toBe(before)
  })

  test('读失败（EACCES 模拟：deps.readFileText throw）→ read_failed', () => {
    resetConfig()
    const ws = makeWorkspace('t08b')
    const r = queryTrustStatus(ws, {
      file: CONFIG_FILE,
      readFileText: () => {
        throw Object.assign(new Error('denied'), { code: 'EACCES' })
      },
    })
    expect(r.ok).toBe(false)
    if (r.ok === false) expect(r.errorCode).toBe('read_failed')
  })

  test('A-T15 status 零副作用：文件缺席恒缺席 + 在场 mtime/锁/备份零产出', () => {
    resetConfig()
    const ws = makeWorkspace('t15')
    queryTrustStatus(ws, DEPS)
    expect(existsSync(CONFIG_FILE)).toBe(false)
    expect(existsSync(`${CONFIG_FILE}.lock`)).toBe(false)
    resetConfig('{"projects":{}}')
    const m0 = statSync(CONFIG_FILE).mtimeMs
    const backupDir = join(TMP, 'atlascfg', 'backups')
    const backupsBefore = existsSync(backupDir) ? readdirSync(backupDir).sort() : []
    queryTrustStatus(ws, DEPS)
    expect(statSync(CONFIG_FILE).mtimeMs).toBe(m0)
    const backupsAfter = existsSync(backupDir) ? readdirSync(backupDir).sort() : []
    expect(backupsAfter).toEqual(backupsBefore) // status 零备份产出（先行 grant 测试可能已建目录）
  })
})

describe('W-0138A W1 grant/revoke（A-T09/10/11/12/13/14/16）', () => {
  test('A-T09+T11 并发/陈旧 expected：至多一笔生效，败者 revision_conflict + current_revision', () => {
    resetConfig()
    const ws = makeWorkspace('t09')
    const w1 = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op1', deps: DEPS })
    expect(w1.ok).toBe(true)
    // 同 expected 再试（= 另进程陈旧 expected_revision）
    const w2 = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op2', deps: DEPS })
    expect(w2.ok).toBe(false)
    if (w2.ok === false) {
      expect(w2.code).toBe('revision_conflict')
      expect(w2.currentRevision).toBe(1)
    }
  })

  test('A-T10 状态幂等（骑缝⑦）：已 false 再 revoke / 已 true 再 grant = revision 不变 + expected 仍须匹配', () => {
    resetConfig('{"projects":{},"trustRevision":2}')
    const ws = makeWorkspace('t10')
    // expected 不匹配（2≠0）即便状态幂等也须 conflict
    const wc = applyTrustChange({ action: 'revoke', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(wc.ok).toBe(false)
    // 匹配 expected=2 的幂等 revoke：rev 2 不变
    const w1 = applyTrustChange({ action: 'revoke', cwd: ws, expectedRevision: 2, operationId: 'op', deps: DEPS })
    expect(w1.ok).toBe(true)
    if (w1.ok === true) expect(w1).toEqual({ ok: true, revision: 2, result: 'revoked' })
    // 幂等 grant 同理
    const w2 = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 2, operationId: 'op', deps: DEPS })
    expect(w2.ok).toBe(true)
    if (w2.ok === true) expect(w2.revision).toBe(3) // false→true 是实际变更
    const w3 = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 3, operationId: 'op', deps: DEPS })
    expect(w3.ok).toBe(true)
    if (w3.ok === true) expect(w3.revision).toBe(3) // 已 true 再 grant = 不变
  })

  test('A-T12 策略禁写（dirname 为普通文件 → mkdir 失败上抛 → handler 映射 storage_error）', () => {
    resetConfig()
    const blocker = join(TMP, 'blocker-file')
    writeFileSync(blocker, 'x')
    const fakeFile = join(blocker, 'cfg.json')
    expect(() =>
      applyTrustChange({
        action: 'grant',
        cwd: makeWorkspace('t12'),
        expectedRevision: 0,
        operationId: 'op',
        deps: { file: fakeFile },
      }),
    ).toThrow()
  })

  test('A-T13 grant 保留同条目其余字段（allowedTools 不丢）', () => {
    resetConfig(
      JSON.stringify({
        projects: {
          [normalizeKeyFor(makeWorkspace('t13'))]: {
            hasTrustDialogAccepted: false,
            allowedTools: ['Read', 'Grep'],
          },
        },
      }),
    )
    const ws = makeWorkspace('t13')
    const w = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(w.ok).toBe(true)
    const cfg = JSON.parse(readFileSync(CONFIG_FILE, 'utf8'))
    const entry = cfg.projects[normalizeKeyFor(ws)]
    expect(entry.hasTrustDialogAccepted).toBe(true)
    expect(entry.allowedTools).toEqual(['Read', 'Grep'])
  })

  test('A-T14 revoke 置 false 不删条目', () => {
    resetConfig()
    const ws = makeWorkspace('t14')
    applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    applyTrustChange({ action: 'revoke', cwd: ws, expectedRevision: 1, operationId: 'op', deps: DEPS })
    const cfg = JSON.parse(readFileSync(CONFIG_FILE, 'utf8'))
    const entry = cfg.projects[normalizeKeyFor(ws)]
    expect(entry).toBeDefined()
    expect(entry.hasTrustDialogAccepted).toBe(false)
  })

  test('A-T16 trustRevision 透传实证（裁决②附条件）：写后另读非零不丢 + 邻域字段保全', () => {
    resetConfig(JSON.stringify({ customTopLevel: { a: 1 } }))
    const ws = makeWorkspace('t16')
    const w = applyTrustChange({ action: 'grant', cwd: ws, expectedRevision: 0, operationId: 'op', deps: DEPS })
    expect(w.ok).toBe(true)
    const fresh = queryTrustStatus(ws, DEPS) // 另读 = 「另进程」语义
    expect(fresh.ok === true && fresh.status.revision).toBe(1)
    const cfg = JSON.parse(readFileSync(CONFIG_FILE, 'utf8'))
    expect(cfg.trustRevision).toBe(1)
    expect(cfg.customTopLevel).toEqual({ a: 1 }) // pickBy 相对空 default 全字段透传
  })
})

describe('W-0138A W1 workspace_mismatch 身份面', () => {
  test('实算 workspace_id 稳定且 ≠ 任意他 id（比对腿供 handler）', () => {
    const ws = makeWorkspace('tid')
    const id = computeTrustIdentity(ws)
    expect(id.key).toBe(normalizeKeyFor(ws))
    expect(id.workspaceId).toBe(computeWorkspaceId(id.key))
    expect(id.workspaceId).toMatch(/^w-[0-9a-f]{16}$/)
  })
})

function normalizeKeyFor(dir: string): string {
  // 非 git 仓下核键 = normalizePathForConfigKey(resolve(dir))（posix no-op 归一）
  return resolve(dir)
}
