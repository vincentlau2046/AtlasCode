/**
 * memory 域 paths 单测 — 路径解析 + 安全校验 + 启用门控
 *
 * 纯函数测试：env 读取/路径推导/安全拒绝。
 * 无网络/无真实磁盘/无 PTY。
 */
import { describe, test, expect, afterEach } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, readdirSync, writeFileSync, readFileSync } from "fs"
import { tmpdir } from "os"
import { join } from "path"
import { createHash } from "crypto"
import {
  isAutoMemoryEnabled,
  isExtractModeActive,
  getMemoryBaseDir,
  validateMemoryPath,
  getCoworkMemoryPathOverride,
  hasAutoMemPathOverride,
  getAutoMemPath,
  getAutoMemEntrypoint,
  isAutoMemPath,
  projectKeyDirName,
  getAutoMemLegacyDirName,
  resolveAutoMemReadDir,
  getAutoMemEntrypointReadPath,
  AUTO_MEM_MIGRATION_WINDOW_MS,
  AUTO_MEM_MIGRATION_ANCHOR_MS,
} from "../../src/memory"

const ENV_KEYS = [
  "ATLAS_DISABLE_AUTO_MEMORY",
  "ATLAS_SIMPLE",
  "ATLAS_REMOTE",
  "ATLAS_REMOTE_MEMORY_DIR",
  "ATLAS_COWORK_MEMORY_PATH_OVERRIDE",
  "ATLAS_CONFIG_DIR",
]

afterEach(() => {
  for (const k of ENV_KEYS) delete process.env[k]
})

describe("isAutoMemoryEnabled", () => {
  test("默认 ON", () => {
    expect(isAutoMemoryEnabled()).toBe(true)
  })

  test("ATLAS_DISABLE_AUTO_MEMORY=1 → OFF", () => {
    process.env.ATLAS_DISABLE_AUTO_MEMORY = "1"
    expect(isAutoMemoryEnabled()).toBe(false)
  })

  test("ATLAS_DISABLE_AUTO_MEMORY=true → OFF", () => {
    process.env.ATLAS_DISABLE_AUTO_MEMORY = "true"
    expect(isAutoMemoryEnabled()).toBe(false)
  })

  test("ATLAS_DISABLE_AUTO_MEMORY=0 → ON（显式假=显式开）", () => {
    process.env.ATLAS_DISABLE_AUTO_MEMORY = "0"
    expect(isAutoMemoryEnabled()).toBe(true)
  })

  test("ATLAS_SIMPLE=1 → OFF", () => {
    process.env.ATLAS_SIMPLE = "1"
    expect(isAutoMemoryEnabled()).toBe(false)
  })

  test("ATLAS_REMOTE=1 且无 REMOTE_MEMORY_DIR → OFF", () => {
    process.env.ATLAS_REMOTE = "1"
    delete process.env.ATLAS_REMOTE_MEMORY_DIR
    expect(isAutoMemoryEnabled()).toBe(false)
  })

  test("ATLAS_REMOTE=1 且有 REMOTE_MEMORY_DIR → ON", () => {
    process.env.ATLAS_REMOTE = "1"
    process.env.ATLAS_REMOTE_MEMORY_DIR = "/remote/mem"
    expect(isAutoMemoryEnabled()).toBe(true)
  })
})

describe("isExtractModeActive", () => {
  test("B 波桩返 false（growthbook 未接线）", () => {
    expect(isExtractModeActive()).toBe(false)
  })
})

describe("getMemoryBaseDir", () => {
  test("ATLAS_REMOTE_MEMORY_DIR 覆盖", () => {
    process.env.ATLAS_REMOTE_MEMORY_DIR = "/remote/base"
    expect(getMemoryBaseDir()).toBe("/remote/base")
  })

  test("默认 ~/.atlas", () => {
    delete process.env.ATLAS_REMOTE_MEMORY_DIR
    expect(getMemoryBaseDir()).toMatch(/\.atlas$/)
  })
})

describe("validateMemoryPath", () => {
  test("合法绝对路径 → 带尾分隔符", () => {
    const result = validateMemoryPath("/home/user/mem", false)
    expect(result).toBe("/home/user/mem/")
  })

  test("未设 → undefined", () => {
    expect(validateMemoryPath(undefined, false)).toBeUndefined()
    expect(validateMemoryPath("", false)).toBeUndefined()
  })

  test("相对路径 → undefined（拒绝）", () => {
    expect(validateMemoryPath("../foo", false)).toBeUndefined()
    expect(validateMemoryPath("relative/path", false)).toBeUndefined()
  })

  test("根/近根 → undefined（拒绝）", () => {
    expect(validateMemoryPath("/", false)).toBeUndefined()
    expect(validateMemoryPath("/a", false)).toBeUndefined()
  })

  test("UNC 路径 → undefined（拒绝）", () => {
    // 反斜杠 UNC：POSIX 上 !isAbsolute 拒绝
    expect(validateMemoryPath("\\\\server\\share", false)).toBeUndefined()
    // 注：正斜杠 //server/share 在 POSIX 上被 normalize 折叠成 /server/share
    // （startsWith('//') 检查是 Windows-only；POSIX 不拒绝），与旧仓忠实行为一致
  })

  test("null 字节 → undefined（拒绝）", () => {
    expect(validateMemoryPath("/safe\0/evil", false)).toBeUndefined()
  })

  test("Windows 盘根 → undefined（拒绝）", () => {
    expect(validateMemoryPath("C:", false)).toBeUndefined()
  })

  test("tilde 展开（expandTilde=true）", () => {
    const result = validateMemoryPath("~/mymem", true)
    expect(result).toBeDefined()
    expect(result!).toMatch(/mymem\/$/)
  })

  test("bare ~ 不展开（防匹配 $HOME）", () => {
    expect(validateMemoryPath("~/", true)).toBeUndefined()
    expect(validateMemoryPath("~/..", true)).toBeUndefined()
  })

  test("尾斜杠归一化为单个", () => {
    const result = validateMemoryPath("/home/user/mem///", false)
    expect(result).toBe("/home/user/mem/")
  })
})

describe("getCoworkMemoryPathOverride + hasAutoMemPathOverride", () => {
  test("未设 → undefined / false", () => {
    expect(getCoworkMemoryPathOverride()).toBeUndefined()
    expect(hasAutoMemPathOverride()).toBe(false)
  })

  test("合法覆盖 → 返回路径 / true", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(getCoworkMemoryPathOverride()).toBe("/cowork/mem/")
    expect(hasAutoMemPathOverride()).toBe(true)
  })

  test("非法覆盖（相对）→ undefined / false", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "../evil"
    expect(getCoworkMemoryPathOverride()).toBeUndefined()
    expect(hasAutoMemPathOverride()).toBe(false)
  })
})

describe("getAutoMemPath + getAutoMemEntrypoint", () => {
  test("默认结构：<base>/projects/<sanitized-root>/memory/", () => {
    process.env.ATLAS_CONFIG_DIR = "/tmp/atlas-test"
    const path = getAutoMemPath("/home/user/myproject")
    expect(path).toContain("/projects/")
    expect(path).toContain("/memory/")
    expect(path.endsWith("/")).toBe(true)
  })

  test("Cowork 覆盖优先", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(getAutoMemPath("/any/project")).toBe("/cowork/mem/")
  })

  test("getAutoMemEntrypoint — MEMORY.md", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(getAutoMemEntrypoint("/any")).toBe("/cowork/mem/MEMORY.md")
  })

  test("memoize — 同 projectRoot 缓存命中（同对象返回）", () => {
    process.env.ATLAS_CONFIG_DIR = "/tmp/atlas-test2"
    const p1 = getAutoMemPath("/proj/x")
    const p2 = getAutoMemPath("/proj/x")
    expect(p1).toBe(p2)
  })

  test("memoize — 不同 projectRoot 重算", () => {
    process.env.ATLAS_CONFIG_DIR = "/tmp/atlas-test3"
    const p1 = getAutoMemPath("/proj/a")
    const p2 = getAutoMemPath("/proj/b")
    expect(p1).not.toBe(p2)
  })
})

describe("isAutoMemPath", () => {
  test("目录内 → true", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(isAutoMemPath("/cowork/mem/file.md", "/any")).toBe(true)
    expect(isAutoMemPath("/cowork/mem/sub/deep.md", "/any")).toBe(true)
  })

  test("目录外 → false", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(isAutoMemPath("/etc/passwd", "/any")).toBe(false)
  })

  test(".. 穿透防护", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    // /cowork/mem/../etc 应归一化后不在 /cowork/mem/ 内
    expect(isAutoMemPath("/cowork/mem/../etc/passwd", "/any")).toBe(false)
  })
})

// ===========================================================================
// 存储键单射化卡 1（工单 @cbb5d653）：双命名空间 + 迁移面①过渡读回退
// ===========================================================================

describe("projectKeyDirName 双命名空间（taskListDirName 同构）", () => {
  test("恒等键直名零变：纯字母数字键 → 直名（0.1.179 前 sanitizePath 同值）", () => {
    expect(projectKeyDirName("myproject")).toBe("myproject")
    expect(projectKeyDirName("MyProject2")).toBe("MyProject2")
    expect(projectKeyDirName("a".repeat(200))).toBe("a".repeat(200))
  })

  test("碰撞对异映：/w/a-b 与 /w/a_b 异映（lossy 非单射销账）", () => {
    const a = projectKeyDirName("/w/a-b")
    const b = projectKeyDirName("/w/a_b")
    expect(a).not.toBe(b)
    expect(a).not.toBe(b)
    expect(a.startsWith("-h")).toBe(true)
    expect(b.startsWith("-h")).toBe(true)
  })

  test("哈希形构件同构：-h + sha256(键)[:24]", () => {
    for (const key of ["/w/a-b", "/home/user/my project", "/tmp/x.y/z"]) {
      const expectHash = createHash("sha256").update(key).digest("hex").slice(0, 24)
      expect(projectKeyDirName(key)).toBe(`-h${expectHash}`)
    }
  })

  test("零交结构性保证：直名纯字母数字，永不以 -h 起头（memory charset 强于 tasks 先例）", () => {
    for (const k of ["abc", "ABC123", "a".repeat(200), "9"]) {
      const d = projectKeyDirName(k)
      expect(d.startsWith("-h")).toBe(false)
      expect(/^[a-zA-Z0-9]+$/.test(d)).toBe(true)
    }
    // 直名与哈希名空间零交：任意直名 ≠ 任意 -h 形（前缀判别足够）
    expect(projectKeyDirName("h")).not.toMatch(/^-h/)
  })

  test("255 边界：恒等直名 ≤200 < 255；>200 纯字母数字键截断非恒等 → 哈希形 27 字符", () => {
    const k200 = "a".repeat(200)
    expect(projectKeyDirName(k200).length).toBeLessThanOrEqual(255)
    const k201 = "a".repeat(201)
    const d201 = projectKeyDirName(k201)
    expect(d201).not.toBe(k201)
    // `-h`（2）+ sha256 前 24 hex = 26 字符
    expect(d201.length).toBe(26)
    expect(d201.startsWith("-h")).toBe(true)
  })

  test("255 边界实测腿：200 字符直名真实建目录成功（文件系界内）", () => {
    const tmp = mkdtempSync(join(tmpdir(), "atlas-memkey-"))
    try {
      const longName = projectKeyDirName("a".repeat(200))
      mkdirSync(join(tmp, longName))
      expect(readdirSync(tmp)).toContain(longName)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })
})

describe("getAutoMemPath 换装（新键面）", () => {
  test("碰撞对 getAutoMemPath 异映（目录名层面）", () => {
    process.env.ATLAS_CONFIG_DIR = "/tmp/atlas-test-dualns"
    const a = getAutoMemPath("/w/a-b")
    const b = getAutoMemPath("/w/a_b")
    expect(a).not.toBe(b)
    expect(a).toContain(projectKeyDirName("/w/a-b"))
    expect(b).toContain(projectKeyDirName("/w/a_b"))
  })

  test("恒等键 getAutoMemPath 目录名零变（非 git 域=卡 2 canonical 缺省回落面）", () => {
    // 卡 2 起 base=canonical git root（git 仓成员键同源化到仓根——预期键变，
    // 由三代读链 gen2 兜底）；恒等零变仅对非 git projectRoot 成立。chdir 到
    // 非 git tmp 使相对名上探不命中仓根。
    const cfg = mkdtempSync(join(tmpdir(), "atlas-ident-"))
    const cwdRestore = process.cwd()
    process.chdir(cfg)
    try {
      process.env.ATLAS_CONFIG_DIR = "/tmp/atlas-test-dualns"
      expect(getAutoMemPath("myproject")).toContain("/projects/myproject/memory/")
    } finally {
      process.chdir(cwdRestore)
      rmSync(cfg, { recursive: true, force: true })
    }
  })
})

describe("迁移面① 过渡读回退（resolveAutoMemReadDir）", () => {
  const KEY = "/w/collide-x"

  function setupLegacy(content: string): string {
    const cfg = mkdtempSync(join(tmpdir(), "atlas-memmig-"))
    process.env.ATLAS_CONFIG_DIR = cfg
    const legacyDir = join(cfg, "projects", getAutoMemLegacyDirName(KEY), "memory")
    mkdirSync(legacyDir, { recursive: true })
    writeFileSync(join(legacyDir, "MEMORY.md"), content)
    return cfg
  }

  test("窗内回退在场：新键缺席+旧键在场 → 读得旧内容", () => {
    const cfg = setupLegacy("legacy-content")
    try {
      const rd = resolveAutoMemReadDir(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)
      expect(rd).toContain(getAutoMemLegacyDirName(KEY))
      expect(readFileSync(rd + "MEMORY.md", "utf-8")).toBe("legacy-content")
      // entrypoint 读径同源
      expect(getAutoMemEntrypointReadPath(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)).toBe(
        rd + "MEMORY.md",
      )
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test("窗内新键在场优先：新键目录在场 → 新键（不回退）", () => {
    const cfg = setupLegacy("legacy-content")
    try {
      const newDir = join(cfg, "projects", projectKeyDirName(KEY), "memory")
      mkdirSync(newDir, { recursive: true })
      const rd = resolveAutoMemReadDir(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)
      expect(rd).toContain(projectKeyDirName(KEY))
      expect(rd).not.toContain(getAutoMemLegacyDirName(KEY))
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test("窗外消失：now 超窗 → 恒新键（旧键在场也不回退）——时钟注入隔离", () => {
    const cfg = setupLegacy("legacy-content")
    try {
      const beyond = AUTO_MEM_MIGRATION_ANCHOR_MS + AUTO_MEM_MIGRATION_WINDOW_MS + 1000
      const rd = resolveAutoMemReadDir(KEY, beyond)
      expect(rd).toContain(projectKeyDirName(KEY))
      expect(rd).not.toContain(getAutoMemLegacyDirName(KEY))
      // 边界恰在窗末 → 已关（< 严格）
      const atEdge = resolveAutoMemReadDir(
        KEY,
        AUTO_MEM_MIGRATION_ANCHOR_MS + AUTO_MEM_MIGRATION_WINDOW_MS,
      )
      expect(atEdge).toContain(projectKeyDirName(KEY))
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test("副作用零：调用不建目录（projects 下目录集不变）", () => {
    const cfg = setupLegacy("legacy-content")
    try {
      const projectsDir = join(cfg, "projects")
      const before = readdirSync(projectsDir).sort()
      resolveAutoMemReadDir(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)
      expect(readdirSync(projectsDir).sort()).toEqual(before)
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test("无 legacy 目录：回退落新键（新键自建=惰性重键写面）", () => {
    const cfg = mkdtempSync(join(tmpdir(), "atlas-memmig2-"))
    process.env.ATLAS_CONFIG_DIR = cfg
    try {
      const rd = resolveAutoMemReadDir(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)
      expect(rd).toContain(projectKeyDirName(KEY))
      expect(rd.endsWith("/")).toBe(true)
    } finally {
      rmSync(cfg, { recursive: true, force: true })
    }
  })

  test("Cowork 覆盖优先：override 在场 → 直接返回（无回退判定）", () => {
    process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE = "/cowork/mem"
    expect(resolveAutoMemReadDir(KEY, AUTO_MEM_MIGRATION_ANCHOR_MS + 1000)).toBe("/cowork/mem/")
    delete process.env.ATLAS_COWORK_MEMORY_PATH_OVERRIDE
  })
})
