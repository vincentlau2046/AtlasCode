// W47-CD CD1b 检查点子系统单测（工单 v1.0 @1dcffe04 §2；SDD §CD1b）。
// 子系统 = engine 自有（src/engine/files/checkpoints/），attribution:'tool_only'
//（Write/Edit 之外含 shell/bash 变更明确排除）；落 $CONFIG/checkpoints/
// <sha256(cwd_realpath)前32>/（目录 0700 文件 0600 tmp+rename）；manifest 逐
// turn；上限 1MiB/文件 200 文件/turn 超限 skipped+checkpoint_cap_exceeded 且
// complete:false；恢复逐文件 expected_current_sha256 校验；remove_created 仅
// hash 相符且显式确认；**永不 git reset/checkout --/clean**（代码级 grep 守卫）。
// 正典号 CD1b-T01 起。
import { describe, expect, test, afterAll } from 'bun:test'
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  rmSync,
  existsSync,
  statSync,
  mkdirSync,
  readdirSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

import {
  beginCheckpointTurn,
  endCheckpointTurn,
  captureCheckpointPreimage,
  recordCheckpointWrite,
  listCheckpointManifests,
  previewCheckpointRestore,
  restoreCheckpoint,
  getCheckpointDirForCwd,
  CHECKPOINT_FILE_MAX_BYTES,
  CHECKPOINT_FILES_PER_TURN,
} from '../../src/engine/files/checkpoints/checkpoints'

const shaFile = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex')
const shaBytes = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')

const workRoot = mkdtempSync(join(tmpdir(), 'w47-cd1b-'))
afterAll(() => {
  try {
    rmSync(workRoot, { recursive: true, force: true })
  } catch {
    /* 测试清理尽力而为 */
  }
})

function makeWs(): string {
  return mkdtempSync(join(workRoot, 'ws-'))
}

/** 每 turn 生命周期守卫：ws 注入（path_rel 基准 = 工作区 realpath）+ 收口防泄漏。 */
function withTurn<T>(ws: string, fn: () => T): T {
  const turn = beginCheckpointTurn({ turnId: `t-${Math.random()}`, sessionId: 's-test', cwd: ws, rootDir: workRoot })
  try {
    return fn()
  } finally {
    endCheckpointTurn(turn)
  }
}

describe('CD1b 检查点写入面（manifest + preimage + 权限位）', () => {
  test('CD1b-T01 写前 preimage 捕获 + 写后记录 → manifest 落盘（items 全键）', () => {
    const ws = makeWs()
    const f = join(ws, 'app.ts')
    writeFileSync(f, 'v0\n')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      expect(pre.preSha256).toBe(shaBytes('v0\n'))
      writeFileSync(f, 'v1\n')
      recordCheckpointWrite(f, pre)
    })
    const manifests = listCheckpointManifests(ws, workRoot)
    expect(manifests).toHaveLength(1)
    const m = manifests[0]!
    expect(m.v).toBe(1)
    expect(m.attribution).toBe('tool_only')
    expect(m.complete).toBe(true)
    expect(m.session_id).toBe('s-test')
    expect(m.turn_id).toBeDefined()
    expect(m.items).toHaveLength(1)
    const item = m.items[0]!
    expect(item.path_rel).toBe('app.ts')
    expect(item.pre_sha256).toBe(shaBytes('v0\n'))
    expect(item.post_sha256).toBe(shaBytes('v1\n'))
    expect(item.size).toBe('v1\n'.length)
    // preimage 字节落盘可恢复
    expect(item.preimage_file).toBeDefined()
    expect(readFileSync(join(getCheckpointDirForCwd(ws, workRoot), m.checkpoint_id, item.preimage_file!))).toEqual(
      Buffer.from('v0\n'),
    )
  })

  test('CD1b-T02 新建文件（pre absent）记录 + 目录 0700 / 文件 0600', () => {
    const ws = makeWs()
    const f = join(ws, 'created.ts')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      expect(pre.preSha256).toBe('absent')
      writeFileSync(f, 'created bytes\n')
      recordCheckpointWrite(f, pre)
    })
    const cpDir = getCheckpointDirForCwd(ws, workRoot)
    // 目录 0700
    const dirMode = statSync(cpDir).mode & 0o777
    expect(dirMode).toBe(0o700)
    // manifest 与 preimage 文件均 0600
    const files: string[] = []
    for (const entry of readdirSync(cpDir)) {
      const p = join(cpDir, entry)
      if (statSync(p).isFile()) files.push(p)
      else for (const inner of readdirSync(p)) files.push(join(p, inner))
    }
    // pre absent（新建文件）→ 本 turn 仅 manifest 一个文件（preimage 面由
    // T01 覆盖 0600）；manifest 自身 0600
    expect(files.length).toBe(1)
    for (const fp of files) {
      expect(statSync(fp).mode & 0o777).toBe(0o600)
    }
    const m = listCheckpointManifests(ws, workRoot)[0]!
    expect(m.items[0]!.pre_sha256).toBe('absent')
  })

  test('CD1b-T03 单文件超 1MiB → item skipped + checkpoint_cap_exceeded + complete:false', () => {
    const ws = makeWs()
    const f = join(ws, 'big.bin')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f) // absent
      const big = Buffer.alloc(CHECKPOINT_FILE_MAX_BYTES + 1, 0x61)
      writeFileSync(f, big)
      recordCheckpointWrite(f, pre)
    })
    const m = listCheckpointManifests(ws, workRoot)[0]!
    expect(m.complete).toBe(false)
    const item = m.items[0]!
    expect(item.skipped).toBe(true)
    expect(item.reason).toBe('checkpoint_cap_exceeded')
    expect(item.preimage_file).toBeUndefined()
  })

  test('CD1b-T04 超 200 文件/turn → 溢出项 skipped（写入继续不崩）', () => {
    const ws = makeWs()
    withTurn(ws, () => {
      for (let i = 0; i < CHECKPOINT_FILES_PER_TURN + 3; i++) {
        const f = join(ws, `f${i}.txt`)
        const pre = captureCheckpointPreimage(f)
        writeFileSync(f, `c${i}\n`)
        recordCheckpointWrite(f, pre)
      }
    })
    const m = listCheckpointManifests(ws, workRoot)[0]!
    expect(m.items).toHaveLength(CHECKPOINT_FILES_PER_TURN + 3)
    const recorded = m.items.filter(i => i.skipped !== true)
    const skipped = m.items.filter(i => i.skipped === true)
    expect(recorded).toHaveLength(CHECKPOINT_FILES_PER_TURN)
    expect(skipped).toHaveLength(3)
    expect(m.complete).toBe(false)
    for (const s of skipped) expect(s.reason).toBe('checkpoint_cap_exceeded')
  })

  test('CD1b-T05 manifest 逐 turn：两 turn 两 manifest（不合并）', () => {
    const ws = makeWs()
    const f = join(ws, 'x.ts')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'a\n')
      recordCheckpointWrite(f, pre)
    })
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'b\n')
      recordCheckpointWrite(f, pre)
    })
    const manifests = listCheckpointManifests(ws, workRoot)
    expect(manifests).toHaveLength(2)
    expect(manifests[0]!.checkpoint_id).not.toBe(manifests[1]!.checkpoint_id)
  })
})

describe('CD1b 恢复面（preview + restore）', () => {
  test('CD1b-T06 preview：clean→overwrite/clean；被改→conflict；缺失→restore_missing/absent', () => {
    const ws = makeWs()
    const fClean = join(ws, 'clean.ts')
    const fConflict = join(ws, 'conflict.ts')
    const fMissing = join(ws, 'missing.ts')
    let checkpointId = ''
    withTurn(ws, () => {
      for (const f of [fClean, fConflict, fMissing]) {
        writeFileSync(f, 'seed\n')
        const pre = captureCheckpointPreimage(f)
        writeFileSync(f, 'tool wrote this\n')
        recordCheckpointWrite(f, pre)
      }
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    // clean：保持 tool 写入态
    writeFileSync(fClean, 'tool wrote this\n')
    // conflict：用户改了
    writeFileSync(fConflict, 'user edited\n')
    // missing：用户删了
    rmSync(fMissing)
    const preview = previewCheckpointRestore(checkpointId, ws, workRoot)
    const byPath = new Map(preview.items.map(i => [i.path_rel, i]))
    expect(byPath.get('clean.ts')).toMatchObject({
      action: 'overwrite',
      state: 'clean',
    })
    expect(byPath.get('conflict.ts')).toMatchObject({
      action: 'overwrite',
      state: 'conflict',
    })
    expect(byPath.get('missing.ts')).toMatchObject({
      action: 'restore_missing',
      state: 'absent',
    })
  })

  test('CD1b-T07 restore：逐文件 expected_current_sha256 校验，不符 → conflict 零写', () => {
    const ws = makeWs()
    const f1 = join(ws, 'a.ts')
    const f2 = join(ws, 'b.ts')
    let checkpointId = ''
    withTurn(ws, () => {
      for (const f of [f1, f2]) {
        writeFileSync(f, 'seed\n')
        const pre = captureCheckpointPreimage(f)
        writeFileSync(f, 'tool v1\n')
        recordCheckpointWrite(f, pre)
      }
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    // 用户改两文件
    writeFileSync(f1, 'user v2\n')
    writeFileSync(f2, 'user v2\n')
    // f1 的期望与实际一致（可恢复）；f2 期望过时（冲突）
    const result = restoreCheckpoint(
      checkpointId,
      ws,
      {
        expectedCurrentSha256: {
          'a.ts': shaBytes('user v2\n'),
          'b.ts': shaBytes('stale expectation\n'),
        },
        confirmed: true,
        removeCreated: false,
      },
      workRoot,
    )
    const byPath = new Map(result.items.map(i => [i.path_rel, i]))
    expect(byPath.get('a.ts')!.state).toBe('restored')
    expect(byPath.get('b.ts')!.state).toBe('conflict')
    expect(byPath.get('b.ts')!.reason).toBe('current_sha_mismatch')
    // a.ts 回到 preimage（capture 时内容 = 'seed\n'）；b.ts 零写。
    expect(readFileSync(f1, 'utf8')).toBe('seed\n')
    expect(readFileSync(f2, 'utf8')).toBe('user v2\n')
  })

  test('CD1b-T08 remove_created 语义：仅 hash 相符且显式确认才删除', () => {
    const ws = makeWs()
    const f = join(ws, 'created.ts')
    let checkpointId = ''
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f) // absent
      writeFileSync(f, 'created by tool\n')
      recordCheckpointWrite(f, pre)
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    // ① 未确认（confirmed:false）→ skipped 零写
    const r1 = restoreCheckpoint(
      checkpointId,
      ws,
      { expectedCurrentSha256: { 'created.ts': shaBytes('created by tool\n') }, confirmed: false, removeCreated: true },
      workRoot,
    )
    expect(r1.items[0]!.state).toBe('skipped')
    expect(existsSync(f)).toBe(true)
    // ② 确认但 remove_created:false → skipped
    const r2 = restoreCheckpoint(
      checkpointId,
      ws,
      { expectedCurrentSha256: { 'created.ts': shaBytes('created by tool\n') }, confirmed: true, removeCreated: false },
      workRoot,
    )
    expect(r2.items[0]!.state).toBe('skipped')
    expect(existsSync(f)).toBe(true)
    // ③ 确认 + remove_created + hash 相符 → 删除
    const r3 = restoreCheckpoint(
      checkpointId,
      ws,
      { expectedCurrentSha256: { 'created.ts': shaBytes('created by tool\n') }, confirmed: true, removeCreated: true },
      workRoot,
    )
    expect(r3.items[0]!.state).toBe('restored')
    expect(existsSync(f)).toBe(false)
  })

  test('CD1b-T09 remove_created 边界：hash 不符 → conflict（不删）', () => {
    const ws = makeWs()
    const f = join(ws, 'created2.ts')
    let checkpointId = ''
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'tool bytes\n')
      recordCheckpointWrite(f, pre)
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    writeFileSync(f, 'user touched it\n')
    const r = restoreCheckpoint(
      checkpointId,
      ws,
      { expectedCurrentSha256: { 'created2.ts': shaBytes('user touched it\n') }, confirmed: true, removeCreated: true },
      workRoot,
    )
    expect(r.items[0]!.state).toBe('conflict')
    expect(r.items[0]!.reason).toBe('created_file_modified')
    expect(existsSync(f)).toBe(true)
  })

  test('CD1b-T10 路径逃逸拒绝：path_rel 越界（../）→ failed/path_escape，零触碰', () => {
    const ws = makeWs()
    let checkpointId = ''
    withTurn(ws, () => {
      const f = join(ws, 'inside.ts')
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'x\n')
      recordCheckpointWrite(f, pre)
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    // 手工注入逃逸 item（伪造 manifest——恢复面必须结构性拒绝）
    const cpDir = getCheckpointDirForCwd(ws, workRoot)
    const manifestPath = join(cpDir, `${checkpointId}.json`)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      items: Array<Record<string, unknown>>
    }
    manifest.items.push({
      path_rel: '../evil.ts',
      pre_sha256: shaBytes('payload\n'),
      post_sha256: shaBytes('x\n'),
      size: 2,
    })
    writeFileSync(manifestPath, JSON.stringify(manifest), { mode: 0o600 })
    const outside = join(ws, '..', 'evil.ts')
    writeFileSync(outside, 'do not touch\n')
    const r = restoreCheckpoint(
      checkpointId,
      ws,
      {
        expectedCurrentSha256: { 'inside.ts': shaBytes('x\n'), '../evil.ts': shaBytes('do not touch\n') },
        confirmed: true,
        removeCreated: false,
      },
      workRoot,
    )
    const byPath = new Map(r.items.map(i => [i.path_rel, i]))
    expect(byPath.get('../evil.ts')!.state).toBe('failed')
    expect(byPath.get('../evil.ts')!.reason).toBe('path_escape')
    expect(readFileSync(outside, 'utf8')).toBe('do not touch\n')
    rmSync(outside)
  })

  test('CD1b-T11 恢复信任门：未信任工作区 → scope_denied（CLI 核同门）', async () => {
    const { runFilesCheckpoints } = await import('../../src/cli/handlers/filesCheckpointsCore')
    const ws = makeWs()
    const outcome = await runFilesCheckpoints(['checkpoints', 'restore', '--checkpoint-id', '00000000-0000-4000-8000-000000000000', '--json', '--version-contract', '1'], {
      cwd: ws,
      rootDir: workRoot,
      // trust deps 缺省 = 真实读——临时 ws 无信任记录 → scope_denied
    })
    expect(outcome.ok).toBe(false)
    if (outcome.ok === false) expect(outcome.code).toBe('scope_denied')
  })
})

describe('CD1b 代码级 grep 守卫（永不 git reset/checkout --/clean）', () => {
  test('CD1b-T12 检查点模块源零 git 破坏性命令（守卫腿族）', () => {
    const modDir = join(import.meta.dir, '../../src/engine/files/checkpoints')
    const sources: string[] = []
    const collect = (dir: string) => {
      for (const e of readdirSync(dir)) {
        const p = join(dir, e)
        if (statSync(p).isDirectory()) collect(p)
        else if (e.endsWith('.ts')) sources.push(readFileSync(p, 'utf8'))
      }
    }
    collect(modDir)
    expect(sources.length).toBeGreaterThanOrEqual(1)
    const forbidden = /\bgit\b[^]*?(reset|checkout\s+--|clean)|\b(reset --hard|checkout --|git clean)\b/
    const text = sources.join('\n')
    expect(text).not.toMatch(/\bgit\s+reset\b/)
    expect(text).not.toMatch(/\bgit\s+checkout\s+--/)
    expect(text).not.toMatch(/\bgit\s+clean\b/)
    expect(text).not.toMatch(/\breset\s+--hard\b/)
    // 恢复只允许引擎自有字节写回（tmp+rename 面）——禁 execFile/spawn git 调用面
    expect(text).not.toMatch(/execFile\(\s*['"]git\b/)
    expect(text).not.toMatch(/spawn\(\s*['"]git\b/)
    void forbidden
  })
})

// mkdirSync 引用保持（T10 外部文件构造已用 writeFileSync 直写；mkdir 由 makeWs 递归保证）
void mkdirSync

describe('CD1b 第二轮安全审查修形（symlink 规范包含 + 有界读 + 嵌套 turn fail-closed）', () => {
  test('CD1b-T13 restore overwrite：工作区内 symlink 穿出工作区 → path_escape，外文件零触碰', () => {
    const ws = makeWs()
    const outsideDir = mkdtempSync(join(workRoot, 'outside-'))
    const outsideFile = join(outsideDir, 'secret.txt')
    writeFileSync(outsideFile, 'outside secret\n')
    const link = join(ws, 'link.ts')
    symlinkSync(outsideFile, link)
    let checkpointId = ''
    withTurn(ws, () => {
      // seed item（保 manifest 落盘）——link.ts item 走恢复面手工注入
      const seed = join(ws, 'seed.ts')
      writeFileSync(seed, 's0\n')
      const pre = captureCheckpointPreimage(seed)
      writeFileSync(seed, 's1\n')
      recordCheckpointWrite(seed, pre)
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    // 手工注入 item（词法面通过、realpath 面穿出——规范包含查必须拒）
    const cpDir = getCheckpointDirForCwd(ws, workRoot)
    const manifestPath = join(cpDir, `${checkpointId}.json`)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      items: Array<Record<string, unknown>>
    }
    manifest.items.push({
      path_rel: 'link.ts',
      pre_sha256: shaBytes('seed\n'),
      post_sha256: shaFile(outsideFile),
      size: 15,
    })
    writeFileSync(manifestPath, JSON.stringify(manifest), { mode: 0o600 })
    const r = restoreCheckpoint(
      checkpointId,
      ws,
      {
        expectedCurrentSha256: { 'link.ts': shaFile(outsideFile), 'seed.ts': shaBytes('s1\n') },
        confirmed: true,
        removeCreated: false,
      },
      workRoot,
    )
    const byPath = new Map(r.items.map(i => [i.path_rel, i]))
    expect(byPath.get('link.ts')!.state).toBe('failed')
    expect(byPath.get('link.ts')!.reason).toBe('path_escape')
    expect(byPath.get('seed.ts')!.state).toBe('restored')
    expect(readFileSync(outsideFile, 'utf8')).toBe('outside secret\n')
  })

  test('CD1b-T14 restore remove_created：symlink 穿出 → path_escape，外文件零删除', () => {
    const ws = makeWs()
    const outsideDir = mkdtempSync(join(workRoot, 'outside-'))
    const outsideFile = join(outsideDir, 'victim.txt')
    writeFileSync(outsideFile, 'do not delete\n')
    const link = join(ws, 'created-link.ts')
    symlinkSync(outsideFile, link)
    let checkpointId = ''
    withTurn(ws, () => {
      const seed = join(ws, 'seed.ts')
      writeFileSync(seed, 's0\n')
      const pre = captureCheckpointPreimage(seed)
      writeFileSync(seed, 's1\n')
      recordCheckpointWrite(seed, pre)
      checkpointId = listCheckpointManifests(ws, workRoot)[0]!.checkpoint_id
    })
    const cpDir = getCheckpointDirForCwd(ws, workRoot)
    const manifestPath = join(cpDir, `${checkpointId}.json`)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      items: Array<Record<string, unknown>>
    }
    manifest.items.push({
      path_rel: 'created-link.ts',
      pre_sha256: 'absent',
      post_sha256: shaFile(outsideFile),
      size: 14,
    })
    writeFileSync(manifestPath, JSON.stringify(manifest), { mode: 0o600 })
    const r = restoreCheckpoint(
      checkpointId,
      ws,
      {
        expectedCurrentSha256: { 'created-link.ts': shaFile(outsideFile), 'seed.ts': shaBytes('s1\n') },
        confirmed: true,
        removeCreated: true,
      },
      workRoot,
    )
    const byPath = new Map(r.items.map(i => [i.path_rel, i]))
    expect(byPath.get('created-link.ts')!.state).toBe('failed')
    expect(byPath.get('created-link.ts')!.reason).toBe('path_escape')
    expect(byPath.get('seed.ts')!.state).toBe('restored')
    expect(existsSync(outsideFile)).toBe(true)
  })

  test('CD1b-T15 capture 侧 symlink 穿出 → 静默禁用（检查点存储面零工作区外字节）', () => {
    const ws = makeWs()
    const outsideDir = mkdtempSync(join(workRoot, 'outside-'))
    const outsideFile = join(outsideDir, 'leak.txt')
    writeFileSync(outsideFile, 'must not be stored\n')
    const link = join(ws, 'leak-link.ts')
    symlinkSync(outsideFile, link)
    const manifestsBefore = listCheckpointManifests(ws, workRoot).length
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(link)
      // 规范包含查拒 → no-op 句柄（不读外文件内容）
      expect(pre.path_rel).toBe('')
      expect(pre.bytes).toBeNull()
    })
    expect(listCheckpointManifests(ws, workRoot)).toHaveLength(manifestsBefore)
  })

  test('CD1b-T16 嵌套/交叠 turn fail-closed：begin 返回 null，外层 manifest 只含自身写入', () => {
    const ws = makeWs()
    const f = join(ws, 'outer.ts')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      writeFileSync(f, 'outer write\n')
      recordCheckpointWrite(f, pre)
      // 嵌套 begin → null（不静默收口外层）
      const nested = beginCheckpointTurn({ turnId: 'nested', cwd: ws, rootDir: workRoot })
      expect(nested).toBeNull()
      // 嵌套批次内的 capture/record = no-op（无开 turn 挂靠）
      const pre2 = captureCheckpointPreimage(join(ws, 'nested.ts'))
      expect(pre2.preSha256).toBe('absent')
      recordCheckpointWrite(join(ws, 'nested.ts'), pre2)
      // null 句柄 end = no-op（不误收口外层）
      endCheckpointTurn(null)
    })
    const m = listCheckpointManifests(ws, workRoot)[0]!
    expect(m.items).toHaveLength(1)
    expect(m.items[0]!.path_rel).toBe('outer.ts')
    expect(m.complete).toBe(true)
  })

  test('CD1b-T17 有界读哨兵：超限 capture → oversize 零字节保留；record post → oversize 哨兵项', () => {
    const ws = makeWs()
    const f = join(ws, 'grown.bin')
    writeFileSync(f, 'small\n')
    withTurn(ws, () => {
      const pre = captureCheckpointPreimage(f)
      expect(pre.preSha256).toBe(shaBytes('small\n'))
      // 涨大超限（stat 门后被涨大 → 有界读兜底）
      writeFileSync(f, Buffer.alloc(CHECKPOINT_FILE_MAX_BYTES + 1, 0x62))
      recordCheckpointWrite(f, pre)
      expect(captureCheckpointPreimage(f).preSha256).toBe('oversize')
      expect(captureCheckpointPreimage(f).bytes).toBeNull()
    })
    const m = listCheckpointManifests(ws, workRoot)[0]!
    expect(m.complete).toBe(false)
    const item = m.items[0]!
    expect(item.skipped).toBe(true)
    expect(item.reason).toBe('checkpoint_cap_exceeded')
    expect(item.post_sha256).toBe('oversize')
    expect(item.size).toBe(CHECKPOINT_FILE_MAX_BYTES + 1)
  })
})
