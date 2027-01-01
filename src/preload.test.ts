// @vitest-environment node
import type { EventEmitter } from "node:events"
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

// The preload's `window.api` against a real temporary folder. Electron is
// replaced by a recorder: `contextBridge` hands the test the object the
// renderer would get, and `ipcRenderer` records what goes to main.

const electron = vi.hoisted(() => ({
  exposedApis: new Map<string, unknown>(),
  invoke: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  send: vi.fn(),
}))

vi.mock("electron", async () => {
  const { EventEmitter: Emitter } = await import(
    "node:events"
  )
  const ipcEvents = new Emitter()

  return {
    contextBridge: {
      exposeInMainWorld: (name: string, api: unknown) => {
        electron.exposedApis.set(name, api)
      },
    },
    ipcRenderer: {
      emit: ipcEvents.emit.bind(ipcEvents),
      invoke: electron.invoke,
      listenerCount:
        ipcEvents.listenerCount.bind(ipcEvents),
      on: ipcEvents.on.bind(ipcEvents),
      removeListener:
        ipcEvents.removeListener.bind(ipcEvents),
      send: electron.send,
      sendSync: vi.fn(),
    },
  }
})

let api: Window["api"]
let ipcRendererEvents: EventEmitter
let workPath = ""

const writeFile = (
  relativePath: string,
  contents = "x",
) => {
  const filePath = path.join(workPath, relativePath)

  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, contents)

  return filePath
}

beforeEach(async () => {
  workPath = fs.mkdtempSync(
    path.join(os.tmpdir(), "image-viewer-preload-"),
  )

  electron.exposedApis.clear()
  electron.invoke.mockReset()
  electron.send.mockReset()

  vi.resetModules()
  await import("./preload")

  api = electron.exposedApis.get("api") as Window["api"]
  ipcRendererEvents = (await import("electron"))
    .ipcRenderer as unknown as EventEmitter
})

afterEach(() => {
  fs.rmSync(workPath, { force: true, recursive: true })
})

describe("statPath", () => {
  test("describes a file, a folder, and a missing path", () => {
    const filePath = writeFile("one.jpg")

    expect(api.statPath(filePath)).toEqual({
      exists: true,
      isDirectory: false,
      isFile: true,
    })
    expect(api.statPath(workPath)).toEqual({
      exists: true,
      isDirectory: true,
      isFile: false,
    })
    expect(
      api.statPath(path.join(workPath, "missing")),
    ).toEqual({
      exists: false,
      isDirectory: false,
      isFile: false,
    })
  })
})

describe("readDirectory", () => {
  test("lists entries as plain objects, with no stat unless asked", async () => {
    writeFile("one.jpg")
    fs.mkdirSync(path.join(workPath, "album"))

    const entries = await api.readDirectory(workPath)

    expect(
      entries.sort((left, right) =>
        left.fileName.localeCompare(right.fileName),
      ),
    ).toEqual([
      {
        fileName: "album",
        filePath: path.join(workPath, "album"),
        isDirectory: true,
        isFile: false,
        modifiedTime: 0,
      },
      {
        fileName: "one.jpg",
        filePath: path.join(workPath, "one.jpg"),
        isDirectory: false,
        isFile: true,
        modifiedTime: 0,
      },
    ])
  })

  test("adds each entry's modified time when asked", async () => {
    const filePath = writeFile("one.jpg")
    const modifiedTime = new Date("2024-05-06T07:08:09Z")

    fs.utimesSync(filePath, modifiedTime, modifiedTime)

    const [entry] = await api.readDirectory(workPath, {
      withModifiedTime: true,
    })

    expect(entry?.modifiedTime).toBe(modifiedTime.getTime())
  })

  test("reuses cached modified times during cached reconciliations and stats only new entries", async () => {
    const existingPath = writeFile("existing.jpg")
    const firstTime = new Date("2024-05-06T07:08:09Z")

    fs.utimesSync(existingPath, firstTime, firstTime)

    await api.readDirectory(workPath, {
      withModifiedTime: true,
    })

    const statSpy = vi.spyOn(fs.promises, "stat")
    const addedPath = writeFile("added.jpg")
    const addedTime = new Date("2025-01-02T03:04:05Z")

    fs.utimesSync(addedPath, addedTime, addedTime)

    const entries = await api.readDirectory(workPath, {
      isUsingModifiedTimeCache: true,
      withModifiedTime: true,
    })

    expect(statSpy).toHaveBeenCalledTimes(1)
    expect(statSpy).toHaveBeenCalledWith(addedPath)
    expect(
      entries
        .sort((left, right) =>
          left.fileName.localeCompare(right.fileName),
        )
        .map(({ fileName, modifiedTime }) => ({
          fileName,
          modifiedTime,
        })),
    ).toEqual([
      {
        fileName: "added.jpg",
        modifiedTime: addedTime.getTime(),
      },
      {
        fileName: "existing.jpg",
        modifiedTime: firstTime.getTime(),
      },
    ])

    statSpy.mockRestore()
  })

  test("revalidates cached modified times once the TTL expires even without a watcher event", async () => {
    const filePath = writeFile("existing.jpg")
    const firstTime = new Date("2024-05-06T07:08:09Z")
    const updatedTime = new Date("2025-07-08T09:10:11Z")

    fs.utimesSync(filePath, firstTime, firstTime)

    let currentNowMs = 1_000_000
    const nowSpy = vi
      .spyOn(Date, "now")
      .mockImplementation(() => currentNowMs)

    try {
      await api.readDirectory(workPath, {
        withModifiedTime: true,
      })

      fs.utimesSync(filePath, updatedTime, updatedTime)

      // Within the 30 s TTL, cached reconciliation skips re-statting.
      currentNowMs += 10_000
      const statSpy = vi.spyOn(fs.promises, "stat")

      const cachedEntries = await api.readDirectory(
        workPath,
        {
          isUsingModifiedTimeCache: true,
          withModifiedTime: true,
        },
      )

      expect(statSpy).not.toHaveBeenCalled()
      expect(cachedEntries[0]?.modifiedTime).toBe(
        firstTime.getTime(),
      )

      // Past the 30 s TTL, cached reconciliation re-stats and picks up the new mtime.
      currentNowMs += 25_000

      const refreshedEntries = await api.readDirectory(
        workPath,
        {
          isUsingModifiedTimeCache: true,
          withModifiedTime: true,
        },
      )

      expect(statSpy).toHaveBeenCalledTimes(1)
      expect(refreshedEntries[0]?.modifiedTime).toBe(
        updatedTime.getTime(),
      )

      statSpy.mockRestore()
    } finally {
      nowSpy.mockRestore()
    }
  })

  test("caps aggregate concurrent stats across overlapping listings, throttles to 1 during active image reads, and still completes without starving", async () => {
    const folderPaths = ["pane-a", "pane-b", "pane-c"].map(
      (folderName) => {
        const folderPath = path.join(workPath, folderName)

        for (let index = 0; index < 3; index += 1) {
          writeFile(
            path.join(folderName, `item-${index}.jpg`),
          )
        }

        return folderPath
      },
    )
    const imagePathA = writeFile("photo-a.jpg", "image a")
    const imagePathB = writeFile("photo-b.jpg", "image b")

    const originalPromiseStat = fs.promises.stat.bind(
      fs.promises,
    )
    const originalCallbackStat = fs.stat.bind(fs)

    let activeStats = 0
    let maxConcurrentStats = 0
    let maxConcurrentStatsDuringImageReads = 0
    let activeMockImageReads = 0
    const releaseImageStats: (() => void)[] = []

    const promiseStatSpy = vi
      .spyOn(fs.promises, "stat")
      .mockImplementation(async (...args) => {
        activeStats += 1
        maxConcurrentStats = Math.max(
          maxConcurrentStats,
          activeStats,
        )

        if (activeMockImageReads > 0) {
          maxConcurrentStatsDuringImageReads = Math.max(
            maxConcurrentStatsDuringImageReads,
            activeStats,
          )
        }

        await new Promise((resolve) => {
          setTimeout(resolve, 10)
        })

        try {
          return await originalPromiseStat(...args)
        } finally {
          activeStats -= 1
        }
      })

    const callbackStatSpy = vi
      .spyOn(fs, "stat")
      .mockImplementation(((
        targetPath: fs.PathLike,
        callback: (
          error: NodeJS.ErrnoException | null,
          stats: fs.Stats,
        ) => void,
      ) => {
        if (
          targetPath === imagePathA ||
          targetPath === imagePathB
        ) {
          activeMockImageReads += 1
          releaseImageStats.push(() => {
            activeMockImageReads -= 1
            originalCallbackStat(targetPath, callback)
          })

          return
        }

        originalCallbackStat(targetPath, callback)
      }) as typeof fs.stat)

    try {
      // Hold two overlapping image reads open (matching the loader's 2 slots).
      const imageReadingA = api.readImageData(imagePathA)
      const imageReadingB = api.readImageData(imagePathB)

      expect(activeMockImageReads).toBe(2)

      // Start overlapping directory listings while both image reads remain in
      // flight; stats must cap at 1 AND still finish (no starvation).
      const listings = await Promise.all(
        folderPaths.map((folderPath) =>
          api.readDirectory(folderPath, {
            withModifiedTime: true,
          }),
        ),
      )

      expect(listings).toHaveLength(folderPaths.length)
      expect(maxConcurrentStatsDuringImageReads).toBe(1)

      // Release both image reads and verify idle listings still cap globally at 2.
      while (releaseImageStats.length > 0) {
        releaseImageStats.shift()?.()
      }

      await Promise.all([imageReadingA, imageReadingB])

      await Promise.all(
        folderPaths.map((folderPath) =>
          api.readDirectory(folderPath, {
            withModifiedTime: true,
          }),
        ),
      )

      expect(maxConcurrentStats).toBeLessThanOrEqual(2)
    } finally {
      while (releaseImageStats.length > 0) {
        releaseImageStats.shift()?.()
      }
      promiseStatSpy.mockRestore()
      callbackStatSpy.mockRestore()
    }
  })

  test("hands over the names before it reads any date", async () => {
    writeFile("one.jpg")

    const statSpy = vi.spyOn(fs.promises, "stat")

    try {
      const onNamesRead = vi.fn(() => {
        expect(statSpy).not.toHaveBeenCalled()
      })

      const entries = await api.readDirectory(workPath, {
        onNamesRead,
        withModifiedTime: true,
      })

      expect(onNamesRead).toHaveBeenCalledExactlyOnceWith([
        { ...entries[0], modifiedTime: 0 },
      ])
      expect(entries[0].modifiedTime).toBeGreaterThan(0)
    } finally {
      statSpy.mockRestore()
    }
  })

  test("stops reading dates once the folder is no longer needed", async () => {
    for (let index = 0; index < 20; index += 1) {
      writeFile(`item-${index}.jpg`)
    }

    const statSpy = vi.spyOn(fs.promises, "stat")

    try {
      await expect(
        api.readDirectory(workPath, {
          isInitialRead: true,
          isStillNeeded: () =>
            statSpy.mock.calls.length < 4,
          withModifiedTime: true,
        }),
      ).rejects.toMatchObject({ name: "AbortError" })
      expect(statSpy).toHaveBeenCalledTimes(4)
    } finally {
      statSpy.mockRestore()
    }
  })

  test("rejects a folder that does not exist", async () => {
    await expect(
      api.readDirectory(path.join(workPath, "missing")),
    ).rejects.toThrow("ENOENT")
  })
})

describe("findFirstImage", () => {
  test("finds the first image by name at the shallowest depth", async () => {
    writeFile("album/deep/a.jpg")
    writeFile("album/b.png")
    writeFile("album/a.webp")
    writeFile("album/notes.txt")

    await expect(
      api.findFirstImage(path.join(workPath, "album")),
    ).resolves.toEqual({
      name: "a.webp",
      path: path.join(workPath, "album", "a.webp"),
    })
  })

  test("looks inside subfolders but skips system folders", async () => {
    writeFile("album/$RECYCLE.BIN/deleted.jpg")
    writeFile("album/inner/kept.jpg")

    await expect(
      api.findFirstImage(path.join(workPath, "album")),
    ).resolves.toEqual({
      name: "kept.jpg",
      path: path.join(
        workPath,
        "album",
        "inner",
        "kept.jpg",
      ),
    })
  })

  test("returns null for a folder with no images", async () => {
    writeFile("album/notes.txt")

    await expect(
      api.findFirstImage(path.join(workPath, "album")),
    ).resolves.toBeNull()
  })
})

describe("countFolderImages", () => {
  test("counts images at every depth, outside system folders", async () => {
    writeFile("album/a.jpg")
    writeFile("album/inner/b.HEIC")
    writeFile("album/inner/notes.txt")
    writeFile("album/System Volume Information/c.jpg")

    await expect(
      api.countFolderImages(path.join(workPath, "album")),
    ).resolves.toBe(2)
  })
})

describe("folder tile walks", () => {
  test("leave disk workers free, and stop once their tiles are gone", async () => {
    for (let index = 0; index < 8; index += 1) {
      writeFile(`album-${index}/a/b/c/deep.jpg`)
    }

    const readFolder = fs.promises.readdir.bind(fs.promises)

    let activeReads = 0
    let maxActiveReads = 0
    let isOpen = true

    const readdirSpy = vi
      .spyOn(fs.promises, "readdir")
      .mockImplementation((async (
        folderPath: fs.PathLike,
      ) => {
        activeReads += 1
        maxActiveReads = Math.max(
          maxActiveReads,
          activeReads,
        )

        await new Promise((resolve) => {
          setTimeout(resolve, 5)
        })
        activeReads -= 1

        return readFolder(folderPath, {
          withFileTypes: true,
        })
      }) as unknown as typeof fs.promises.readdir)

    try {
      const walks = Array.from({ length: 8 }, (_, index) =>
        path.join(workPath, `album-${index}`),
      ).flatMap((folderPath) => [
        api.findFirstImage(folderPath, () => isOpen),
        api.countFolderImages(folderPath, () => isOpen),
      ])

      await vi.waitFor(
        () => {
          expect(
            readdirSpy.mock.calls.length,
          ).toBeGreaterThan(5)
        },
        { interval: 1 },
      )
      isOpen = false

      const readsWhenClosed = readdirSpy.mock.calls.length

      // Of the 64 the walks would make, so there was something left to stop.
      expect(readsWhenClosed).toBeLessThan(64)

      await Promise.all(walks)

      expect(readdirSpy).toHaveBeenCalledTimes(
        readsWhenClosed,
      )
      // Two thumbnails and one count, out of Node's four workers.
      expect(maxActiveReads).toBe(3)
    } finally {
      readdirSpy.mockRestore()
    }
  })
})

describe("searchFolders", () => {
  test("finds folders by name at every depth, nearest first, and streams each level", async () => {
    fs.mkdirSync(
      path.join(workPath, "Trip 2023/day trip"),
      {
        recursive: true,
      },
    )
    fs.mkdirSync(path.join(workPath, "Cats"))
    writeFile("trip notes.txt")

    const batches: string[][] = []

    const matches = await api.searchFolders(
      workPath,
      "  TRIP ",
      (batch) => {
        batches.push(batch.map(({ name }) => name))
      },
    )

    expect(matches).toEqual([
      {
        name: "Trip 2023",
        path: path.join(workPath, "Trip 2023"),
      },
      {
        name: "day trip",
        path: path.join(workPath, "Trip 2023", "day trip"),
      },
    ])
    expect(batches).toEqual([["Trip 2023"], ["day trip"]])
  })

  test("finds nothing for an empty query", async () => {
    fs.mkdirSync(path.join(workPath, "Cats"))

    await expect(
      api.searchFolders(workPath, "   "),
    ).resolves.toEqual([])
  })
})

describe("watchDirectory", () => {
  test("calls back once a burst of changes settles, until unsubscribed", async () => {
    const onChange = vi.fn()
    const unsubscribe = api.watchDirectory(
      workPath,
      onChange,
    )

    writeFile("one.jpg")
    writeFile("two.jpg")

    await vi.waitFor(
      () => {
        expect(onChange).toHaveBeenCalledTimes(1)
      },
      { timeout: 3000 },
    )

    unsubscribe()
    writeFile("three.jpg")

    await new Promise((resolve) => {
      setTimeout(resolve, 600)
    })

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  test("returns a no-op unsubscribe for a folder it cannot watch", () => {
    const unsubscribe = api.watchDirectory(
      path.join(workPath, "missing"),
      () => {},
    )

    expect(unsubscribe).not.toThrow()
  })

  test("invalidates cached modified time for a changed entry so cached reads refresh it", async () => {
    const targetPath = writeFile("changed.jpg", "a")
    const untouchedPath = writeFile("untouched.jpg", "b")
    const oldTime = new Date("2024-05-06T07:08:09Z")
    const updatedTime = new Date("2025-06-07T08:09:10Z")

    fs.utimesSync(targetPath, oldTime, oldTime)
    fs.utimesSync(untouchedPath, oldTime, oldTime)

    await api.readDirectory(workPath, {
      withModifiedTime: true,
    })

    const onChange = vi.fn()
    const unsubscribe = api.watchDirectory(
      workPath,
      onChange,
    )

    try {
      fs.writeFileSync(targetPath, "updated bytes")
      fs.utimesSync(targetPath, updatedTime, updatedTime)

      await vi.waitFor(
        () => {
          expect(onChange).toHaveBeenCalled()
        },
        { timeout: 3000 },
      )

      const statSpy = vi.spyOn(fs.promises, "stat")
      const entries = await api.readDirectory(workPath, {
        isUsingModifiedTimeCache: true,
        withModifiedTime: true,
      })

      expect(statSpy).toHaveBeenCalledWith(targetPath)
      expect(statSpy).not.toHaveBeenCalledWith(
        untouchedPath,
      )
      expect(
        entries.find(
          ({ fileName }) => fileName === "changed.jpg",
        )?.modifiedTime,
      ).toBe(updatedTime.getTime())

      statSpy.mockRestore()
    } finally {
      unsubscribe()
    }
  })
})

describe("readImageData", () => {
  test("reads the bytes off disk with their MIME type and reports progress", async () => {
    const filePath = writeFile("one.png", "png bytes")
    const onProgress = vi.fn()

    const imageBytes = await api.readImageData(
      filePath,
      onProgress,
    )

    expect(Buffer.from(imageBytes.data).toString()).toBe(
      "png bytes",
    )
    expect(imageBytes.data.byteLength).toBe(9)
    expect(imageBytes.mimeType).toBe("image/png")
    expect(onProgress).toHaveBeenLastCalledWith(100)
    expect(electron.invoke).not.toHaveBeenCalled()
  })

  test("stops a read that is canceled", async () => {
    const filePath = writeFile("one.png", "png bytes")

    const reading = api.readImageData(
      filePath,
      undefined,
      "read-1",
    )

    api.cancelReadImageData("read-1")

    await expect(reading).rejects.toMatchObject({
      name: "AbortError",
    })
  })

  test("ignores a cancel after the read has settled", async () => {
    const filePath = writeFile("one.png", "png bytes")

    await api.readImageData(filePath, undefined, "read-1")

    expect(() => {
      api.cancelReadImageData("read-1")
    }).not.toThrow()
  })

  test("sends HEIC to main for a JPEG transcode", async () => {
    const jpeg = {
      data: new Uint8Array([0xff, 0xd8]).buffer,
      mimeType: "image/jpeg",
    }

    electron.invoke.mockResolvedValue(jpeg)

    await expect(
      api.readImageData(
        "/photos/one.HEIC",
        undefined,
        "read-1",
      ),
    ).resolves.toEqual(jpeg)
    expect(electron.invoke).toHaveBeenCalledWith(
      "readHeicAsJpeg",
      { filePath: "/photos/one.HEIC", requestId: "read-1" },
    )
  })

  test("tells main when a HEIC read is canceled, and rejects when main drops it", async () => {
    let answerMain: (value: null) => void = () => {}

    electron.invoke.mockReturnValue(
      new Promise((resolve) => {
        answerMain = resolve
      }),
    )

    const reading = api.readImageData(
      "/photos/one.heif",
      undefined,
      "read-1",
    )

    api.cancelReadImageData("read-1")

    expect(electron.send).toHaveBeenCalledWith(
      "readHeicAsJpeg:cancel",
      "read-1",
    )

    answerMain(null)

    await expect(reading).rejects.toMatchObject({
      name: "AbortError",
    })
  })
})

describe("onDeleteRunningChange", () => {
  test("answers at the start, follows changes, and ignores an answer older than a change", async () => {
    electron.invoke.mockResolvedValue(true)

    const callback = vi.fn()
    const unsubscribe = api.onDeleteRunningChange(callback)

    await vi.waitFor(() => {
      expect(callback).toHaveBeenCalledWith(true)
    })

    unsubscribe()
    ipcRendererEvents.emit(
      "delete:runningChanged",
      {},
      false,
    )
    expect(callback).toHaveBeenCalledTimes(1)

    const lateCallback = vi.fn()

    api.onDeleteRunningChange(lateCallback)
    ipcRendererEvents.emit(
      "delete:runningChanged",
      {},
      false,
    )
    await Promise.resolve()
    await Promise.resolve()

    expect(lateCallback.mock.calls).toEqual([[false]])
  })
})

describe("deleteItems", () => {
  test("passes on progress for its own job only, and stops listening when the job ends", async () => {
    let finishJob: (value: unknown) => void = () => {}

    electron.invoke.mockReturnValue(
      new Promise((resolve) => {
        finishJob = resolve
      }),
    )

    const onProgress = vi.fn()
    const targets = [
      { filePath: "/photos/one.jpg", isDirectory: false },
    ]
    const job = api.deleteItems.start(
      { jobId: "job-1", targets },
      onProgress,
    )

    expect(electron.invoke).toHaveBeenCalledWith(
      "delete:start",
      { jobId: "job-1", targets },
    )

    ipcRendererEvents.emit("delete:progress", {}, "job-2", {
      itemIndex: 0,
    })
    ipcRendererEvents.emit("delete:progress", {}, "job-1", {
      itemIndex: 1,
    })

    expect(onProgress).toHaveBeenCalledTimes(1)
    expect(onProgress).toHaveBeenCalledWith({
      itemIndex: 1,
    })

    finishJob({ isStopped: false, items: [] })
    await job

    expect(
      ipcRendererEvents.listenerCount("delete:progress"),
    ).toBe(0)
  })
})
