import fs from "node:fs"
import path from "node:path"
import { contextBridge, ipcRenderer } from "electron"

import createSlotGate, {
  type SlotGate,
} from "./createSlotGate"
import type { DeleteItemsApi } from "./deleting/deleteItems"
import { createFakeFileSystem } from "./fakeFileSystem"
import getImageMimeType, {
  imageMimeTypesByExtension,
} from "./imageMimeTypes"
import type {
  DirectoryEntry,
  FolderMatch,
  ImageBytes,
  PathStat,
  QueuedFolder,
  SavedQueue,
} from "./types"

// This preload runs with Node access (sandbox:false) while the renderer does
// not. It exposes a single curated, serializable `window.api` so renderer code
// never imports electron/fs/path/process directly. See docs/research/0002.

// Opt-in sandbox: every filesystem method is served from an in-memory tree
// (see fakeFileSystem.js) instead of the disk, so the app — including the
// delete flow — can be exercised without touching real files. The flag arrives
// as a `--fakeFs` launch argument from main (a Vite-bundled preload can't read
// `process.env` reliably, but `process.argv` works — same channel as
// `--filePath`). Off by default; the real-disk paths below are used.
const isFakeFileSystem = process.argv.includes("--fakeFs")

// A window spawned onto another display (from the "Spawn window" menu) carries
// this flag so the renderer boots straight into the viewer with one column
// auto-filled from the shared queue, instead of the file browser. Same launch
// channel as `--filePath`/`--fakeFs`.
const isSpawnedViewer = process.argv.includes(
  "--spawnedViewer",
)

// The fake delete's two knobs (see `createFakeFileSystem`), forwarded by main
// from `IMAGE_VIEWER_FAKE_DELETE_DELAY_MS` and
// `IMAGE_VIEWER_FAKE_TRASH_UNAVAILABLE`.
const fakeDeleteDelayMs =
  Number(
    (
      process.argv.find((arg) =>
        arg.startsWith("--fakeDeleteDelayMs="),
      ) ?? ""
    ).replace("--fakeDeleteDelayMs=", ""),
  ) || 0

const fakeFileSystem = isFakeFileSystem
  ? createFakeFileSystem({
      deleteDelayMs: fakeDeleteDelayMs,
      isTrashUnavailable: process.argv.includes(
        "--fakeTrashUnavailable",
      ),
      path,
    })
  : null

// Delete with progress and Stop, over main's `delete:*` channels. Progress for
// every job arrives on one channel, so each `start` listens for its own job id
// and stops listening when the job ends.
const diskDeleteItems: DeleteItemsApi = {
  start: ({ jobId, targets }, onProgress) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      progressJobId: string,
      progress: Parameters<typeof onProgress>[0],
    ) => {
      if (progressJobId === jobId) {
        onProgress(progress)
      }
    }

    ipcRenderer.on("delete:progress", listener)

    return ipcRenderer
      .invoke("delete:start", { jobId, targets })
      .finally(() => {
        ipcRenderer.removeListener(
          "delete:progress",
          listener,
        )
      })
  },
  stop: (jobId) => ipcRenderer.send("delete:stop", jobId),
  summarize: (targets) =>
    ipcRenderer.invoke("delete:summarize", targets),
}

// File/folder path the window was launched with (passed via
// `additionalArguments` from main). Replaces the old renderer process.argv +
// remote.getGlobal('processArgs') reads.
const cliFilePath = fakeFileSystem
  ? fakeFileSystem.cliFilePath
  : (
      process.argv.find((arg) =>
        arg.startsWith("--filePath="),
      ) ?? ""
    ).replace("--filePath=", "")

// Synchronous stat used at renderer module-load time to decide whether a launch
// path is a file or a directory. Returns a plain object (no fs.Stats leaks).
const statPath = (targetPath: string): PathStat => {
  try {
    const stats = fs.lstatSync(targetPath)

    return {
      exists: true,
      isDirectory: stats.isDirectory(),
      isFile: stats.isFile(),
    }
  } catch {
    return {
      exists: false,
      isDirectory: false,
      isFile: false,
    }
  }
}

// Limits on the folder reads that share Node's four libuv workers with image
// reads (up to 2 at once, `processQueueEpic.ts`). A read past a limit waits its
// turn here instead of in the worker queue, where an image or a newly opened
// folder would have to wait behind it.
//
// Dates (`stat` per entry) for a folder already on screen are background work:
// one at a time while an image is loading, so paging to the next image never
// stalls, and never zero, so image loads cannot starve a live folder.
const maxBackgroundStatsIdle = 2
const maxBackgroundStatsDuringImageRead = 1

// Dates for a folder being opened are what the user is waiting for, so they
// take every worker that images do not need.
const maxInitialStatsIdle = 4
const maxInitialStatsDuringImageRead = 2

// Folder tiles: a thumbnail matters more than a count, so counts step back
// while any thumbnail is still being looked for.
const maxThumbnailReads = 2
const maxCountReadsIdle = 2
const maxCountReadsDuringThumbnails = 1

let activeImageReadCount = 0

const backgroundStatGate = createSlotGate(() =>
  activeImageReadCount > 0
    ? maxBackgroundStatsDuringImageRead
    : maxBackgroundStatsIdle,
)

const initialStatGate = createSlotGate(() =>
  activeImageReadCount > 0
    ? maxInitialStatsDuringImageRead
    : maxInitialStatsIdle,
)

const thumbnailReadGate = createSlotGate(
  () => maxThumbnailReads,
)

const countReadGate = createSlotGate(() =>
  thumbnailReadGate.getIsBusy()
    ? maxCountReadsDuringThumbnails
    : maxCountReadsIdle,
)

const beginImageRead = () => {
  activeImageReadCount += 1
}

const endImageRead = () => {
  activeImageReadCount = Math.max(
    0,
    activeImageReadCount - 1,
  )

  initialStatGate.drain()
  backgroundStatGate.drain()
}

// Bounded LRU of normalized directory path → (entry fileName → cached mtime).
// Background reconciliations pass `isUsingModifiedTimeCache: true` so they only
// stat newly added, watcher-invalidated, or TTL-expired entries instead of
// re-statting the whole directory every 3 seconds. The 30 s TTL bounds
// staleness if SMB misses an in-place mtime change or watching is unavailable.
const maxCachedModifiedTimeDirectories = 64
const modifiedTimeCacheTtlMs = 30_000

interface CachedModifiedTime {
  cachedAtMs: number
  modifiedTime: number
}

const modifiedTimesByDirectory = new Map<
  string,
  Map<string, CachedModifiedTime>
>()

let directoryCacheVersion = 0

const rememberDirectoryModifiedTimes = (
  normalizedDirectoryPath: string,
  modifiedTimes: Map<string, CachedModifiedTime>,
) => {
  modifiedTimesByDirectory.delete(normalizedDirectoryPath)
  modifiedTimesByDirectory.set(
    normalizedDirectoryPath,
    modifiedTimes,
  )

  if (
    modifiedTimesByDirectory.size >
    maxCachedModifiedTimeDirectories
  ) {
    const [oldestKey] = modifiedTimesByDirectory.keys()

    if (oldestKey !== undefined) {
      modifiedTimesByDirectory.delete(oldestKey)
    }
  }
}

// Async directory listing, mapped to plain objects so it can cross the bridge.
// Replaces the renderer's bindNodeCallback(fs.readdir) + inline mapping.
//
// `modifiedTime` (epoch ms) rides along so the renderer can offer a
// sort-by-date-modified view, but the `Dirent` from `readdir` doesn't carry
// mtime — getting it costs a `stat` per entry. Only the `modifiedDesc` sort
// needs mtime, so the renderer opts in via `withModifiedTime`; the default name
// sort skips the stats entirely and resolves from the single `readdir`. When
// stats are needed, `onNamesRead` hands over the listing without dates first,
// so a large folder can show at once; `isInitialRead` marks the read of a folder
// being opened, which gets more workers than a background one (see the gates
// above); `isStillNeeded` stops the stats once the folder is closed, and the
// read then rejects with an `AbortError`. Background reconciliations pass
// `isUsingModifiedTimeCache` to reuse fresh cached mtimes (bounded by a 30 s
// TTL) and stat only additions, watcher-invalidated names, or expired entries.
// An unreadable entry (permission, broken symlink) keeps `modifiedTime: 0` so
// it sorts last rather than failing the whole listing.
const readDirectory: Window["api"]["readDirectory"] =
  async (
    directoryPath,
    {
      isInitialRead = false,
      isStillNeeded,
      isUsingModifiedTimeCache = false,
      onNamesRead,
      withModifiedTime: isModifiedTimeIncluded = false,
    } = {},
  ) => {
    const startCacheVersion = directoryCacheVersion
    const entries = await fs.promises.readdir(
      directoryPath,
      {
        withFileTypes: true,
      },
    )

    const getEntriesWithoutDates = () =>
      entries.map((entry) => ({
        fileName: entry.name,
        filePath: path.join(directoryPath, entry.name),
        isDirectory: entry.isDirectory(),
        isFile: entry.isFile(),
        modifiedTime: 0,
      }))

    if (!isModifiedTimeIncluded) {
      return getEntriesWithoutDates()
    }

    onNamesRead?.(getEntriesWithoutDates())

    const normalizedDirectoryPath =
      path.resolve(directoryPath)
    const nowMs = Date.now()
    const cachedModifiedTimes = isUsingModifiedTimeCache
      ? modifiedTimesByDirectory.get(
          normalizedDirectoryPath,
        )
      : undefined

    const results = new Array<DirectoryEntry>(
      entries.length,
    )
    const nextModifiedTimes = new Map<
      string,
      CachedModifiedTime
    >()
    const indicesToStat: number[] = []

    entries.forEach((entry, index) => {
      const filePath = path.join(directoryPath, entry.name)
      const cached = cachedModifiedTimes?.get(entry.name)
      const isFreshCacheHit =
        cached !== undefined &&
        nowMs - cached.cachedAtMs < modifiedTimeCacheTtlMs

      if (isFreshCacheHit) {
        results[index] = {
          fileName: entry.name,
          filePath,
          isDirectory: entry.isDirectory(),
          isFile: entry.isFile(),
          modifiedTime: cached.modifiedTime,
        }
        nextModifiedTimes.set(entry.name, cached)
      } else {
        indicesToStat.push(index)
      }
    })

    const statGate = isInitialRead
      ? initialStatGate
      : backgroundStatGate

    let nextCursor = 0
    let isCanceled = false

    // Each worker asks for one slot at a time, so folders read at the same time
    // take turns.
    const statWorker = async () => {
      while (
        !isCanceled &&
        nextCursor < indicesToStat.length
      ) {
        const entryIndex = indicesToStat[nextCursor]

        nextCursor += 1

        const entry = entries[entryIndex]
        const filePath = path.join(
          directoryPath,
          entry.name,
        )

        const modifiedTime = await statGate.run(
          async () => {
            if (isStillNeeded && !isStillNeeded()) {
              isCanceled = true

              return 0
            }

            try {
              const { mtimeMs } =
                await fs.promises.stat(filePath)

              nextModifiedTimes.set(entry.name, {
                cachedAtMs: Date.now(),
                modifiedTime: mtimeMs,
              })

              return mtimeMs
            } catch {
              return 0
            }
          },
        )

        results[entryIndex] = {
          fileName: entry.name,
          filePath,
          isDirectory: entry.isDirectory(),
          isFile: entry.isFile(),
          modifiedTime,
        }
      }
    }

    await Promise.all(
      Array.from(
        {
          length: Math.min(
            isInitialRead
              ? maxInitialStatsIdle
              : maxBackgroundStatsIdle,
            indicesToStat.length,
          ),
        },
        statWorker,
      ),
    )

    if (isCanceled) {
      throw createCanceledReadError()
    }

    // Only persist the snapshot when no watcher invalidation occurred mid-read,
    // so a slow read can never overwrite a newer entry invalidation.
    if (directoryCacheVersion === startCacheVersion) {
      rememberDirectoryModifiedTimes(
        normalizedDirectoryPath,
        nextModifiedTimes,
      )
    }

    return results
  }

// Tells the renderer when a folder's own entries change on disk, so an open
// gallery picks up folders and images added or removed outside the app. Only
// the direct children matter to a listing, so the watch is not recursive.
// `fs.watch` fires once per changed entry — a copy of a gallery folder is a
// burst of them — so the callback waits for the burst to settle before the
// renderer re-reads. A folder that cannot be watched (gone, permission, a
// filesystem without change notifications) degrades to no watch rather than
// failing the listing. Returns an unsubscribe.
const directoryChangeSettleMs = 300

const watchDirectory = (
  directoryPath: string,
  onChange: () => void,
) => {
  const normalizedDirectoryPath =
    path.resolve(directoryPath)
  let watcher: fs.FSWatcher | undefined
  let settleTimer: NodeJS.Timeout | undefined

  const close = () => {
    clearTimeout(settleTimer)
    watcher?.close()
    watcher = undefined
  }

  try {
    watcher = fs.watch(
      directoryPath,
      (_eventType, filename) => {
        directoryCacheVersion += 1

        if (filename) {
          modifiedTimesByDirectory
            .get(normalizedDirectoryPath)
            ?.delete(filename)
        } else {
          modifiedTimesByDirectory.delete(
            normalizedDirectoryPath,
          )
        }

        clearTimeout(settleTimer)
        settleTimer = setTimeout(
          onChange,
          directoryChangeSettleMs,
        )
      },
    )

    // Deleting the watched folder itself surfaces here on Windows; stop quietly.
    watcher.on("error", close)
  } catch {
    watcher = undefined
  }

  return close
}

// Image extensions the renderer can display — the keys of the shared MIME map,
// so this list never drifts from `readImageData`/`useImageFiles`.
const imageExtensions = new Set(
  Object.keys(imageMimeTypesByExtension),
)

// System trees we never descend into when hunting for a folder's thumbnail:
// huge, slow, or permission-protected, and never holding gallery images.
// Mirrors `useDirectories`' hidden-folder list.
const skippedDirectories = new Set([
  "$recycle.bin",
  "$winreagent",
  "ai_recyclebin",
  "config.msi",
  "recovery",
  "system volume information",
  "windows",
])

// Cap how many directories one probe scans so a deep, image-less tree can't
// stall the gallery — far above any real gallery's nesting.
const maxDirectoriesScanned = 600

// One step of a folder tile's walk: the names in `folderPath`, or null when it
// cannot be read or the tile no longer needs it.
const readTileFolder = (
  gate: SlotGate,
  folderPath: string,
  isStillNeeded: (() => boolean) | undefined,
): Promise<fs.Dirent[] | null> =>
  gate
    .run(() =>
      isStillNeeded && !isStillNeeded()
        ? Promise.resolve(null)
        : fs.promises
            .readdir(folderPath, { withFileTypes: true })
            .catch(() => null),
    )
    // The count limit rises once no thumbnail is being looked for.
    .finally(countReadGate.drain)

// Breadth-first hunt for the first image anywhere under `folderPath`. The result
// doubles as both the folder's thumbnail and the "is this a gallery?" test:
// `null` means no images at any depth, so the folder isn't a gallery and can't
// be queued. Bailing on the first hit keeps shallow, image-rich folders cheap;
// the cap bounds the pathological case. Far lighter than a dated
// `readDirectory`, which stats every entry — this only reads names and stops
// early. `isStillNeeded` ends the walk once its tile is gone, so the folder
// opened next does not wait behind it.
const findFirstImage: Window["api"]["findFirstImage"] =
  async (folderPath, isStillNeeded) => {
    const queue = [folderPath]

    let scanned = 0

    for (
      let currentPath = queue.shift();
      currentPath !== undefined &&
      scanned < maxDirectoriesScanned;
      currentPath = queue.shift()
    ) {
      scanned += 1

      const entries = await readTileFolder(
        thumbnailReadGate,
        currentPath,
        isStillNeeded,
      )

      if (!entries) {
        // The tile is gone: leave the rest of its folders unread.
        if (isStillNeeded && !isStillNeeded()) {
          break
        }

        continue
      }

      const imageNames: string[] = []
      const subdirectories: string[] = []

      for (const entry of entries) {
        if (
          entry.isFile() &&
          imageExtensions.has(
            path.extname(entry.name).toLowerCase(),
          )
        ) {
          imageNames.push(entry.name)
        } else if (
          entry.isDirectory() &&
          !skippedDirectories.has(entry.name.toLowerCase())
        ) {
          subdirectories.push(
            path.join(currentPath, entry.name),
          )
        }
      }

      // Name-ascending so the thumbnail is stable rather than readdir-order.
      const [firstImageName] = imageNames.sort(
        (left, right) => left.localeCompare(right),
      )

      if (firstImageName !== undefined) {
        return {
          name: firstImageName,
          path: path.join(currentPath, firstImageName),
        }
      }

      queue.push(...subdirectories)
    }

    return null
  }

// Counts every image under `folderPath` (at any depth), reusing
// `findFirstImage`'s bounded breadth-first walk but without the early bail —
// names only, no per-entry stat, capped the same way so a deep tree can't stall.
// Powers the per-folder image-count badge; callers gate it on visibility so only
// on-screen tiles pay for it, and `isStillNeeded` ends the walk with its tile.
const countFolderImages: Window["api"]["countFolderImages"] =
  async (folderPath, isStillNeeded) => {
    const queue = [folderPath]

    let scanned = 0
    let count = 0

    for (
      let currentPath = queue.shift();
      currentPath !== undefined &&
      scanned < maxDirectoriesScanned;
      currentPath = queue.shift()
    ) {
      scanned += 1

      const entries = await readTileFolder(
        countReadGate,
        currentPath,
        isStillNeeded,
      )

      if (!entries) {
        // The tile is gone: leave the rest of its folders unread.
        if (isStillNeeded && !isStillNeeded()) {
          break
        }

        continue
      }

      for (const entry of entries) {
        if (
          entry.isFile() &&
          imageExtensions.has(
            path.extname(entry.name).toLowerCase(),
          )
        ) {
          count += 1
        } else if (
          entry.isDirectory() &&
          !skippedDirectories.has(entry.name.toLowerCase())
        ) {
          queue.push(path.join(currentPath, entry.name))
        }
      }
    }

    return count
  }

// Caps for the recursive folder search below: bound a deep tree so a search
// started high up can't walk forever, and keep the result set sane for the list.
const maxSearchDirectoriesScanned = 5000
const maxSearchResults = 500

// Recursive, case-insensitive folder-name search under `rootPath`. Bounded
// breadth-first like the thumbnail probe (names only, no per-entry stat), so a
// large tree stays responsive; results come back nearest-first (BFS order),
// skipping the same system trees the thumbnail hunt does. An empty/whitespace
// query yields nothing. `rootPath` itself isn't matched — only its descendants.
// `onBatch` (optional) is called with each level's new matches as the walk
// descends, so results stream into the UI instead of appearing only once the
// whole (possibly deep, possibly network-mounted) tree has been scanned. The
// full list is also returned for callers that don't stream.
const searchFolders = async (
  rootPath: string,
  query: string,
  onBatch?: (matches: FolderMatch[]) => void,
): Promise<FolderMatch[]> => {
  const needle = query.trim().toLowerCase()

  if (!needle) {
    return []
  }

  const queue = [rootPath]
  const results: FolderMatch[] = []

  let scanned = 0
  let batch: FolderMatch[] = []

  const flushBatch = () => {
    if (batch.length > 0) {
      if (typeof onBatch === "function") {
        onBatch(batch)
      }

      batch = []
    }
  }

  for (
    let currentPath = queue.shift();
    currentPath !== undefined &&
    scanned < maxSearchDirectoriesScanned &&
    results.length < maxSearchResults;
    currentPath = queue.shift()
  ) {
    scanned += 1

    let entries: fs.Dirent[]

    try {
      entries = await fs.promises.readdir(currentPath, {
        withFileTypes: true,
      })
    } catch {
      continue
    }

    for (const entry of entries) {
      if (
        !entry.isDirectory() ||
        skippedDirectories.has(entry.name.toLowerCase())
      ) {
        continue
      }

      const folderPath = path.join(currentPath, entry.name)

      if (entry.name.toLowerCase().includes(needle)) {
        const match = {
          name: entry.name,
          path: folderPath,
        }

        results.push(match)
        batch.push(match)
      }

      // Descend regardless of whether this folder matched — a match's children
      // can match too, and a non-match can still contain matches.
      queue.push(folderPath)
    }

    // Emit what this directory level turned up before moving on.
    flushBatch()
  }

  return results
}

// Reads an image off disk and hands the renderer the raw bytes (as a
// cloneable ArrayBuffer) plus a MIME type, replacing the old custom-scheme XHR
// fetch. Streamed in chunks so the caller's `onProgress` can drive the loading
// bar the way the old XHR `progress` events did — big files (multi-MB photos)
// tick up as bytes arrive; small files read in a single chunk and jump to 100.
// `Buffer.concat` gives a standalone buffer, but slice out exactly its bytes
// anyway before crossing the bridge (structured clone carries only this file).
// Extensions Chromium can't decode itself — transcoded to JPEG in main's HEIC
// worker (libheif WASM) rather than read straight off disk. Keep in sync with
// the HEIC handling in main.ts / the extension list in useImageFiles.ts.
const transcodedImageExtensions = new Set([
  ".heic",
  ".heif",
])

// 512 KiB chunks keep multi-MB photos to a handful of libuv/SMB reads while
// still updating the progress bar smoothly on large files.
const imageReadChunkBytes = 512 * 1024

// Stream a file off disk, reporting byte-level progress as it goes. Resolves
// with the same `{ data, mimeType }` shape the renderer already expects. An
// aborted `signal` stops the read and rejects with an `AbortError`.
const readImageDataStreamed = (
  filePath: string,
  onProgress:
    | ((downloadPercentage: number) => void)
    | undefined,
  signal: AbortSignal,
) =>
  new Promise<ImageBytes>((resolve, reject) => {
    if (signal.aborted) {
      reject(createCanceledReadError())
      return
    }

    fs.stat(filePath, (statError, stats) => {
      if (statError) {
        reject(statError)
        return
      }

      if (signal.aborted) {
        reject(createCanceledReadError())
        return
      }

      const totalBytes = stats.size
      const chunks: Buffer[] = []
      let bytesRead = 0
      let lastReportedPercentage = -1

      const stream = fs.createReadStream(filePath, {
        highWaterMark: imageReadChunkBytes,
        signal,
      })

      stream.on("data", (chunk) => {
        const bufferChunk = Buffer.isBuffer(chunk)
          ? chunk
          : Buffer.from(chunk)

        chunks.push(bufferChunk)
        bytesRead += bufferChunk.length

        // 0-byte files have no meaningful fraction; the `end` handler still
        // resolves them and the caller emits a final 100%.
        if (onProgress && totalBytes > 0) {
          const percentage = Math.round(
            (bytesRead / totalBytes) * 100,
          )

          if (percentage !== lastReportedPercentage) {
            lastReportedPercentage = percentage
            onProgress(percentage)
          }
        }
      })

      stream.on("error", reject)

      stream.on("end", () => {
        const buffer =
          chunks.length === 1
            ? chunks[0]
            : Buffer.concat(chunks)
        const data =
          buffer.buffer instanceof ArrayBuffer
            ? buffer.buffer.slice(
                buffer.byteOffset,
                buffer.byteOffset + buffer.byteLength,
              )
            : Uint8Array.from(buffer).buffer

        resolve({
          data,
          mimeType: getImageMimeType(
            path.extname(filePath),
          ),
        })
      })
    })
  })

const createCanceledReadError = () => {
  const error = new Error("The image read was canceled.")

  error.name = "AbortError"

  return error
}

// HEIC/HEIF can't be rendered by Chromium, so hand them to main for a JPEG
// transcode (queued and cached there by path+mtime). No mid-read progress for
// these — the WASM decode, not the byte read, is the cost. Aborting tells main
// no view holds the image any more, so it can drop the decode.
const readHeicAsJpeg = (
  filePath: string,
  requestId: string | undefined,
  signal: AbortSignal,
): Promise<ImageBytes> => {
  if (requestId !== undefined) {
    signal.addEventListener(
      "abort",
      () => {
        ipcRenderer.send("readHeicAsJpeg:cancel", requestId)
      },
      { once: true },
    )
  }

  // Main answers null for a canceled decode, rather than throwing, so its log
  // does not fill with routine cancels.
  return ipcRenderer
    .invoke("readHeicAsJpeg", {
      filePath,
      requestId,
    })
    .then((imageBytes: ImageBytes | null) => {
      if (!imageBytes) {
        throw createCanceledReadError()
      }

      return imageBytes
    })
}

// Reads in flight, by the renderer's request id, so `cancelReadImageData` can
// stop one whose image no view holds any more.
const readAbortControllersByRequestId = new Map<
  string,
  AbortController
>()

const readImageData: Window["api"]["readImageData"] = (
  filePath,
  onProgress,
  requestId,
) => {
  const abortController = new AbortController()

  if (requestId !== undefined) {
    readAbortControllersByRequestId.set(
      requestId,
      abortController,
    )
  }

  // Everything but HEIC is read straight off disk here — the fast path, no
  // IPC round-trip. Mark disk reads active so background directory stats yield.
  const isTranscodedImage = transcodedImageExtensions.has(
    path.extname(filePath).toLowerCase(),
  )

  if (!isTranscodedImage) {
    beginImageRead()
  }

  const read = isTranscodedImage
    ? readHeicAsJpeg(
        filePath,
        requestId,
        abortController.signal,
      )
    : readImageDataStreamed(
        filePath,
        onProgress,
        abortController.signal,
      )

  return read.finally(() => {
    if (!isTranscodedImage) {
      endImageRead()
    }

    if (
      requestId !== undefined &&
      readAbortControllersByRequestId.get(requestId) ===
        abortController
    ) {
      readAbortControllersByRequestId.delete(requestId)
    }
  })
}

const cancelReadImageData = (requestId: string) => {
  readAbortControllersByRequestId.get(requestId)?.abort()
}

// Typed as the declaration the renderer compiles against (windowApi.d.ts), so
// the bridge and its declaration cannot drift apart.
const api: Window["api"] = {
  cancelReadImageData: fakeFileSystem
    ? fakeFileSystem.cancelReadImageData
    : cancelReadImageData,
  cliFilePath,
  countFolderImages: fakeFileSystem
    ? fakeFileSystem.countFolderImages
    : countFolderImages,
  createNewWindow: (payload) =>
    ipcRenderer.send("createNewWindow", payload),
  // The OS colour scheme, read from the main process's `nativeTheme` (the
  // renderer has no reliable `prefers-color-scheme` under contextIsolation). This
  // is the seam `@charcuterie/logic`'s colour-scheme resolver is injected onto in
  // place of the browser `matchMedia` default: `get` is a synchronous IPC read of
  // `nativeTheme.shouldUseDarkColors` (the resolver's `get()` must be sync), and
  // `onChanged` subscribes to main's `nativeTheme.on("updated")` broadcast,
  // returning an unsubscribe (same shape as `fullScreen.onChanged`). Not branched
  // on the fake FS — it touches no disk, and a fake window still follows the OS.
  colorScheme: {
    get: () => ipcRenderer.sendSync("get-native-theme"),
    onChanged: (callback) => {
      const listener = () => callback()

      ipcRenderer.on("native-theme-updated", listener)

      return () => {
        ipcRenderer.removeListener(
          "native-theme-updated",
          listener,
        )
      }
    },
  },
  // OS-level fullscreen for this window. Main owns the truth (F11 flips it there
  // too), so `get` hydrates on mount, `toggle` returns the new state, and
  // `onChanged` tracks every enter/leave however it was triggered.
  fullScreen: {
    get: () => ipcRenderer.invoke("window:isFullScreen"),
    onChanged: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        isFullScreen: boolean,
      ) => callback(isFullScreen)

      ipcRenderer.on("window:fullScreenChanged", listener)

      return () => {
        ipcRenderer.removeListener(
          "window:fullScreenChanged",
          listener,
        )
      }
    },
    toggle: () =>
      ipcRenderer.invoke("window:toggleFullScreen"),
  },
  // Connected displays for the "spawn window on another screen" menu. Always via
  // IPC (even in fake mode — it touches no disk), so the menu reflects the real
  // monitors and spawned windows land on them.
  getDisplays: () => ipcRenderer.invoke("get-displays"),
  // Show/hide the transient "which monitor is this?" overlay while hovering a row
  // in the spawn-window menu.
  identifyDisplay: (displayId) =>
    ipcRenderer.send("identify-display:show", displayId),
  stopIdentifyDisplay: () =>
    ipcRenderer.send("identify-display:hide"),
  // Set on a window spawned onto another display: boot into the viewer with one
  // auto-filled column rather than the file browser.
  isSpawnedViewer,
  // The OS, so the title bar can leave room where the native window buttons
  // are: on the left on macOS, on the right everywhere else.
  platform: process.platform,
  // Which folder paths are open in *other* windows, so a fresh column/window
  // auto-fills the next folder not already open anywhere. `get` hydrates on mount,
  // `set` reports this window's open folders, `onChanged` tracks the others.
  openFolders: {
    get: () => ipcRenderer.invoke("get-open-folders"),
    onChanged: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        paths: string[],
      ) => callback(paths)

      ipcRenderer.on("openFolders:changed", listener)

      return () => {
        ipcRenderer.removeListener(
          "openFolders:changed",
          listener,
        )
      }
    },
    set: (paths) =>
      ipcRenderer.send("set-open-folders", paths),
  },
  // The shared, cross-window folder queue (lives in main; see main.ts). Mutations
  // go to main and come back to every window via `onChanged`. Not branched on the
  // fake FS — the queue holds only folder identity and uses no disk, so fake and
  // real windows can even share one queue in `start:fake`.
  queue: {
    add: (folder) =>
      ipcRenderer.invoke("queue:add", folder),
    addMany: (folders) =>
      ipcRenderer.invoke("queue:addMany", folders),
    clear: () => ipcRenderer.send("queue:clear"),
    // Delete the saved slot entirely (distinct from `clear`, which empties the
    // live queue). Main removes the file and broadcasts the new saved-state.
    clearSaved: () =>
      ipcRenderer.invoke("queue:clearSaved"),
    get: () => ipcRenderer.invoke("queue:get"),
    // Whether a saved slot currently exists (gates the "Load queue" button).
    hasSaved: () => ipcRenderer.invoke("queue:hasSaved"),
    // Replace the live queue with the saved slot; main broadcasts the change
    // and resolves to the slot (or null) so this window can restore its columns.
    // Main seeds its own "where I left off" store; in fake mode that store is
    // the fake filesystem's (see `getFolderLastIndex` below), so seed it here.
    load: () =>
      ipcRenderer
        .invoke("queue:load")
        .then((saved: SavedQueue | null) => {
          if (fakeFileSystem) {
            for (const [
              folderPath,
              index,
            ] of Object.entries(
              saved?.lastIndexByPath ?? {},
            )) {
              fakeFileSystem.setFolderLastIndex(
                folderPath,
                index,
              )
            }
          }

          return saved
        }),
    onChanged: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        folders: QueuedFolder[],
      ) => callback(folders)

      ipcRenderer.on("queue:changed", listener)

      return () => {
        ipcRenderer.removeListener(
          "queue:changed",
          listener,
        )
      }
    },
    // Fires with a boolean whenever the saved slot appears/changes, so the
    // "Load queue" button can enable across every window when one saves.
    onSavedChanged: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        isSaved: boolean,
      ) => callback(isSaved)

      ipcRenderer.on("queue:savedChanged", listener)

      return () => {
        ipcRenderer.removeListener(
          "queue:savedChanged",
          listener,
        )
      }
    },
    remove: (folderId) =>
      ipcRenderer.send("queue:remove", folderId),
    // Snapshot the current live queue into the saved slot, with this window's
    // layout (columns + last-viewed images).
    save: (layout) =>
      ipcRenderer.invoke("queue:save", layout),
  },
  selfUpdate: {
    consumeRestore: () =>
      ipcRenderer
        .invoke("selfUpdate:consumeRestore")
        .then((saved: SavedQueue | null) => {
          if (fakeFileSystem) {
            for (const [
              folderPath,
              index,
            ] of Object.entries(
              saved?.lastIndexByPath ?? {},
            )) {
              fakeFileSystem.setFolderLastIndex(
                folderPath,
                index,
              )
            }
          }

          return saved
        }),
    getReadyVersion: () =>
      ipcRenderer.invoke("selfUpdate:getReadyVersion"),
    onReady: (callback) => {
      const listener = (
        _event: Electron.IpcRendererEvent,
        version: string,
      ) => callback(version)

      ipcRenderer.on("selfUpdate:ready", listener)

      return () => {
        ipcRenderer.removeListener(
          "selfUpdate:ready",
          listener,
        )
      }
    },
    restartToUpdate: (layout, browsedFolderPath) =>
      ipcRenderer.invoke(
        "selfUpdate:restartToUpdate",
        layout,
        browsedFolderPath,
      ),
  },
  // In fake mode the delete is virtual (mutates the in-memory tree, never the
  // disk and never the trash); otherwise it goes to main's trash/rm handler.
  deleteFilePath: fakeFileSystem
    ? fakeFileSystem.deleteFilePath
    : (payload) =>
        ipcRenderer.invoke("deleteFilePath", payload),
  // Files and folders with a summary first, then progress and Stop. In fake
  // mode the same job runs over the in-memory tree.
  deleteItems: fakeFileSystem
    ? fakeFileSystem.deleteItems
    : diskDeleteItems,
  onDeleteRunningChange: (callback) => {
    let hasHeard = false

    const listener = (
      _event: Electron.IpcRendererEvent,
      isRunning: boolean,
    ) => {
      hasHeard = true
      callback(isRunning)
    }

    ipcRenderer.on("delete:runningChanged", listener)

    void ipcRenderer
      .invoke("delete:getIsRunning")
      .then((isRunning: boolean) => {
        // A change that arrived first is newer than this answer.
        if (!hasHeard) {
          callback(isRunning)
        }
      })

    return () => {
      hasHeard = true
      ipcRenderer.removeListener(
        "delete:runningChanged",
        listener,
      )
    }
  },
  findFirstImage: fakeFileSystem
    ? fakeFileSystem.findFirstImage
    : findFirstImage,
  // Recursive folder-name search under a directory (folders only, all depths).
  // Touches only disk names, so it's branched onto the fake tree in fake mode.
  searchFolders: fakeFileSystem
    ? fakeFileSystem.searchFolders
    : searchFolders,
  // Session-only "resume where I left off", keyed by folder path and shared
  // across windows (the store lives in main; the fake FS keeps its own renderer
  // map). `get` resolves to the stored index or null; `set` is fire-and-forget.
  getFolderLastIndex: fakeFileSystem
    ? fakeFileSystem.getFolderLastIndex
    : (folderPath) =>
        ipcRenderer.invoke(
          "get-folder-last-index",
          folderPath,
        ),
  getDriveRoots: fakeFileSystem
    ? fakeFileSystem.getDriveRoots
    : () => ipcRenderer.sendSync("get-drive-roots"),
  readDirectory: fakeFileSystem
    ? fakeFileSystem.readDirectory
    : readDirectory,
  readImageData: fakeFileSystem
    ? fakeFileSystem.readImageData
    : readImageData,
  setFolderLastIndex: fakeFileSystem
    ? fakeFileSystem.setFolderLastIndex
    : (folderPath, index) =>
        ipcRenderer.send(
          "set-folder-last-index",
          folderPath,
          index,
        ),
  statPath: fakeFileSystem
    ? fakeFileSystem.statPath
    : statPath,
  watchDirectory: fakeFileSystem
    ? fakeFileSystem.watchDirectory
    : watchDirectory,
  path: {
    basename: (targetPath) => path.basename(targetPath),
    dirname: (targetPath) => path.dirname(targetPath),
    extname: (targetPath) => path.extname(targetPath),
    join: (...segments) => path.join(...segments),
    resolve: (...segments) => path.resolve(...segments),
    sep: path.sep,
  },
}

contextBridge.exposeInMainWorld("api", api)
