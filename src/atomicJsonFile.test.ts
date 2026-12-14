// @vitest-environment node
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import {
  readJsonFile,
  writeJsonFileAtomically,
} from "./atomicJsonFile"

let workPath = ""

beforeEach(() => {
  workPath = fs.mkdtempSync(
    path.join(os.tmpdir(), "image-viewer-json-file-"),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  fs.rmSync(workPath, { force: true, recursive: true })
})

describe("writeJsonFileAtomically", () => {
  test("writes valid JSON and leaves no temporary files behind", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const payload = { folders: [{ id: "a", name: "Trip" }] }

    writeJsonFileAtomically(filePath, payload)

    expect(
      JSON.parse(fs.readFileSync(filePath, "utf8")),
    ).toEqual(payload)
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("replaces an existing file atomically via a same-directory temp file, fsync, close, and rename", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, JSON.stringify({ step: 1 }))

    const callOrder: string[] = []
    let openedTempPath = ""

    const realOpenSync = fs.openSync.bind(fs)
    const realWriteFileSync = fs.writeFileSync.bind(fs)
    const realFsyncSync = fs.fsyncSync.bind(fs)
    const realCloseSync = fs.closeSync.bind(fs)
    const realRenameSync = fs.renameSync.bind(fs)

    vi.spyOn(fs, "openSync").mockImplementation(
      (targetPath, flags, mode) => {
        callOrder.push("openSync")
        openedTempPath = String(targetPath)

        return realOpenSync(targetPath, flags, mode)
      },
    )
    vi.spyOn(fs, "writeFileSync").mockImplementation(
      (target, data, options) => {
        callOrder.push("writeFileSync")
        realWriteFileSync(target, data, options)
      },
    )
    vi.spyOn(fs, "fsyncSync").mockImplementation(
      (fileDescriptor) => {
        callOrder.push("fsyncSync")
        realFsyncSync(fileDescriptor)
      },
    )
    vi.spyOn(fs, "closeSync").mockImplementation(
      (fileDescriptor) => {
        callOrder.push("closeSync")
        realCloseSync(fileDescriptor)
      },
    )
    vi.spyOn(fs, "renameSync").mockImplementation(
      (oldPath, newPath) => {
        callOrder.push("renameSync")
        realRenameSync(oldPath, newPath)
      },
    )

    writeJsonFileAtomically(filePath, { step: 2 })

    expect(callOrder).toEqual([
      "openSync",
      "writeFileSync",
      "fsyncSync",
      "closeSync",
      "renameSync",
    ])
    expect(path.dirname(openedTempPath)).toBe(workPath)
    expect(openedTempPath).not.toBe(filePath)
    expect(
      JSON.parse(fs.readFileSync(filePath, "utf8")),
    ).toEqual({ step: 2 })
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("keeps the previous file intact and removes the temp file when writing fails", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const original = JSON.stringify({ preserved: true })

    fs.writeFileSync(filePath, original)

    vi.spyOn(fs, "writeFileSync").mockImplementationOnce(
      () => {
        throw Object.assign(
          new Error("ENOSPC: no space left on device"),
          { code: "ENOSPC" },
        )
      },
    )

    expect(() => {
      writeJsonFileAtomically(filePath, {
        preserved: false,
      })
    }).toThrow("ENOSPC")
    expect(fs.readFileSync(filePath, "utf8")).toBe(original)
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("keeps the previous file intact and removes the temp file when fsync fails", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const original = JSON.stringify({ preserved: true })

    fs.writeFileSync(filePath, original)

    vi.spyOn(fs, "fsyncSync").mockImplementationOnce(() => {
      throw Object.assign(new Error("EIO: i/o error"), {
        code: "EIO",
      })
    })

    expect(() => {
      writeJsonFileAtomically(filePath, {
        preserved: false,
      })
    }).toThrow("EIO")
    expect(fs.readFileSync(filePath, "utf8")).toBe(original)
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("keeps the previous file intact and removes the temp file when rename fails", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const original = JSON.stringify({ preserved: true })

    fs.writeFileSync(filePath, original)

    vi.spyOn(fs, "renameSync").mockImplementationOnce(
      () => {
        throw Object.assign(
          new Error("EPERM: operation not permitted"),
          { code: "EPERM" },
        )
      },
    )

    expect(() => {
      writeJsonFileAtomically(
        filePath,
        { preserved: false },
        { platform: "linux" },
      )
    }).toThrow("EPERM")
    expect(fs.readFileSync(filePath, "utf8")).toBe(original)
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("retries a rename that Windows refuses while another handle holds the file", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, JSON.stringify({ step: 1 }))

    const renameSpy = vi.spyOn(fs, "renameSync")

    for (const code of ["EBUSY", "EPERM", "EACCES"]) {
      renameSpy.mockImplementationOnce(() => {
        throw Object.assign(new Error(code), { code })
      })
    }

    writeJsonFileAtomically(
      filePath,
      { step: 2 },
      { platform: "win32" },
    )

    expect(renameSpy).toHaveBeenCalledTimes(4)
    expect(
      JSON.parse(fs.readFileSync(filePath, "utf8")),
    ).toEqual({ step: 2 })
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("gives up on Windows after the last retry, keeps the previous file, and removes the temp file", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const original = JSON.stringify({ preserved: true })

    fs.writeFileSync(filePath, original)

    const renameSpy = vi
      .spyOn(fs, "renameSync")
      .mockImplementation(() => {
        throw Object.assign(new Error("EBUSY"), {
          code: "EBUSY",
        })
      })

    expect(() => {
      writeJsonFileAtomically(
        filePath,
        { preserved: false },
        { platform: "win32" },
      )
    }).toThrow("EBUSY")
    expect(renameSpy).toHaveBeenCalledTimes(5)

    renameSpy.mockRestore()

    expect(fs.readFileSync(filePath, "utf8")).toBe(original)
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("does not retry a rename error that waiting cannot fix", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    const renameSpy = vi
      .spyOn(fs, "renameSync")
      .mockImplementation(() => {
        throw Object.assign(new Error("ENOSPC"), {
          code: "ENOSPC",
        })
      })

    expect(() => {
      writeJsonFileAtomically(
        filePath,
        { step: 1 },
        { platform: "win32" },
      )
    }).toThrow("ENOSPC")
    expect(renameSpy).toHaveBeenCalledTimes(1)
  })

  test("fails when the parent directory does not exist", () => {
    const missingDirPath = path.join(
      workPath,
      "missing",
      "saved-queue.json",
    )

    expect(() => {
      writeJsonFileAtomically(missingDirPath, { ok: true })
    }).toThrow()
    expect(
      fs.existsSync(path.dirname(missingDirPath)),
    ).toBe(false)
  })

  test("rejects values that cannot be serialized as JSON without touching the target file", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, '{"kept":true}')

    expect(() => {
      writeJsonFileAtomically(filePath, undefined)
    }).toThrow(TypeError)
    expect(fs.readFileSync(filePath, "utf8")).toBe(
      '{"kept":true}',
    )
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })
})

describe("readJsonFile", () => {
  const parseObject = (
    raw: unknown,
  ): { count: number } | null =>
    typeof raw === "object" &&
    raw !== null &&
    typeof (raw as { count?: unknown }).count === "number"
      ? { count: (raw as { count: number }).count }
      : null

  test("returns ok with the parsed value for a valid file", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, JSON.stringify({ count: 3 }))

    expect(
      readJsonFile({ filePath, parse: parseObject }),
    ).toEqual({
      status: "ok",
      value: { count: 3 },
    })
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })

  test("returns missing when the file does not exist", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    expect(
      readJsonFile({ filePath, parse: parseObject }),
    ).toEqual({ status: "missing" })
    expect(fs.readdirSync(workPath)).toEqual([])
  })

  test("moves malformed JSON aside to a Windows-safe .corrupt-<timestamp> backup", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const corruptContents = '{"count":'
    const fixedNow = Date.parse("2026-12-14T07:30:45.123Z")

    fs.writeFileSync(filePath, corruptContents)

    const result = readJsonFile({
      filePath,
      now: () => fixedNow,
      parse: parseObject,
    })

    const expectedBackupPath = path.join(
      workPath,
      "saved-queue.json.corrupt-2026-12-14T07-30-45-123Z",
    )

    expect(result).toEqual({
      backupPath: expectedBackupPath,
      status: "corrupt",
    })
    expect(fs.existsSync(filePath)).toBe(false)
    expect(
      fs.readFileSync(expectedBackupPath, "utf8"),
    ).toBe(corruptContents)
    expect(path.basename(expectedBackupPath)).not.toContain(
      ":",
    )
  })

  test("moves valid JSON that fails validation aside as a corrupt backup", () => {
    const filePath = path.join(
      workPath,
      "update-restore.json",
    )
    const unexpectedContents = JSON.stringify({
      wrong: true,
    })
    const fixedNow = Date.parse("2026-12-14T07:30:45.123Z")

    fs.writeFileSync(filePath, unexpectedContents)

    const result = readJsonFile({
      filePath,
      now: () => fixedNow,
      parse: parseObject,
    })

    const expectedBackupPath = path.join(
      workPath,
      "update-restore.json.corrupt-2026-12-14T07-30-45-123Z",
    )

    expect(result).toEqual({
      backupPath: expectedBackupPath,
      status: "corrupt",
    })
    expect(fs.existsSync(filePath)).toBe(false)
    expect(
      fs.readFileSync(expectedBackupPath, "utf8"),
    ).toBe(unexpectedContents)
  })

  test("does not overwrite an existing corrupt backup with the same timestamp", () => {
    const filePath = path.join(workPath, "saved-queue.json")
    const fixedNow = Date.parse("2026-12-14T07:30:45.123Z")

    fs.writeFileSync(filePath, "{ first corrupt")
    const firstResult = readJsonFile({
      filePath,
      now: () => fixedNow,
      parse: parseObject,
    })

    fs.writeFileSync(filePath, "{ second corrupt")
    const secondResult = readJsonFile({
      filePath,
      now: () => fixedNow,
      parse: parseObject,
    })

    expect(firstResult.status).toBe("corrupt")
    expect(secondResult.status).toBe("corrupt")

    if (
      firstResult.status !== "corrupt" ||
      secondResult.status !== "corrupt" ||
      !firstResult.backupPath ||
      !secondResult.backupPath
    ) {
      throw new Error("Expected both backups to exist.")
    }

    expect(secondResult.backupPath).not.toBe(
      firstResult.backupPath,
    )
    expect(
      fs.readFileSync(firstResult.backupPath, "utf8"),
    ).toBe("{ first corrupt")
    expect(
      fs.readFileSync(secondResult.backupPath, "utf8"),
    ).toBe("{ second corrupt")
  })

  test("returns corrupt with a null backupPath when renaming the corrupt file fails", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, "{ not json")
    vi.spyOn(fs, "renameSync").mockImplementationOnce(
      () => {
        throw Object.assign(
          new Error("EPERM: operation not permitted"),
          { code: "EPERM" },
        )
      },
    )

    expect(
      readJsonFile({ filePath, parse: parseObject }),
    ).toEqual({
      backupPath: null,
      status: "corrupt",
    })
    expect(fs.readFileSync(filePath, "utf8")).toBe(
      "{ not json",
    )
  })

  test("returns error and leaves the file untouched on non-ENOENT read errors", () => {
    const filePath = path.join(workPath, "saved-queue.json")

    fs.writeFileSync(filePath, JSON.stringify({ count: 1 }))
    vi.spyOn(fs, "readFileSync").mockImplementationOnce(
      () => {
        throw Object.assign(
          new Error("EACCES: permission denied"),
          { code: "EACCES" },
        )
      },
    )

    expect(
      readJsonFile({ filePath, parse: parseObject }),
    ).toEqual({ status: "error" })
    expect(fs.readdirSync(workPath)).toEqual([
      "saved-queue.json",
    ])
  })
})
