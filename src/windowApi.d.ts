// Types the `window.api` bridge that `preload.ts` exposes via
// `contextBridge.exposeInMainWorld`, so every renderer `window.api.*` call site
// is checked without a cast. `preload.ts` types its bridge object as
// `Window["api"]`, so the two cannot drift; the domain payloads live in
// `src/types.ts`. It is not named `preload.d.ts`, because TypeScript would read
// that as the declaration file of `preload.ts` and skip it.

import type { DeleteItemsApi } from "./deleting/deleteItems"
import type {
  DirectoryEntry,
  Display,
  FolderMatch,
  ImageBytes,
  ImageFile,
  PathStat,
  QueuedFolder,
  SavedQueue,
  SavedQueueLayout,
} from "./types"

declare global {
  interface Window {
    api: {
      // File/folder path the window was launched with ("" when none).
      cliFilePath: string
      // Total images anywhere under `folderPath` (bounded breadth-first walk),
      // for the per-folder image-count badge. `isStillNeeded` is asked before
      // each folder is read; false ends the walk early.
      countFolderImages: (
        folderPath: string,
        isStillNeeded?: () => boolean,
      ) => Promise<number>
      // Open another window: pointed at a file/folder, or spawned onto a display
      // (`displayId`) sharing the live queue (`spawnedViewer`).
      createNewWindow: (payload: {
        filePath?: string
        displayId?: number
        // The IPC payload field main reads to boot the new window into the
        // viewer; renaming it to satisfy the is/has convention would churn the
        // whole spawn path for no gain.
        // eslint-disable-next-line @typescript-eslint/naming-convention
        spawnedViewer?: boolean
      }) => void
      // The OS colour scheme from the main process's `nativeTheme`, the seam the
      // renderer's `@charcuterie/logic` resolver reads instead of `matchMedia`.
      // `get` is a synchronous read ("light" | "dark"); `onChanged` subscribes to
      // OS light/dark flips and returns an unsubscribe.
      colorScheme: {
        get: () => "dark" | "light"
        onChanged: (callback: () => void) => () => void
      }
      // This window's OS fullscreen state. Main owns the truth (F11 flips it
      // there too), so `get` hydrates on mount, `toggle` resolves to the new
      // state, and `onChanged` tracks every enter/leave however it was
      // triggered (returns an unsubscribe).
      fullScreen: {
        get: () => Promise<boolean>
        onChanged: (
          callback: (isFullScreen: boolean) => void,
        ) => () => void
        toggle: () => Promise<boolean>
      }
      // Connected displays for the "spawn window on another screen" menu.
      getDisplays: () => Promise<Display[]>
      // Show/hide the transient "which monitor is this?" identify overlay.
      identifyDisplay: (displayId: number) => void
      stopIdentifyDisplay: () => void
      // True when this window was spawned onto another display — boot straight
      // into the viewer with one auto-filled column.
      isSpawnedViewer: boolean
      // `process.platform` ("darwin", "linux", "win32", …), or "browser" in the
      // browser build, which has no native window buttons to clear.
      platform: string
      // Folder paths open in *other* windows, for cross-window auto-fill dedupe.
      openFolders: {
        get: () => Promise<string[]>
        // Subscribe to changes in what's open elsewhere; returns an unsubscribe.
        onChanged: (
          callback: (paths: string[]) => void,
        ) => () => void
        set: (paths: string[]) => void
      }
      // The shared, cross-window folder queue (canonical store in main).
      queue: {
        add: (folder: QueuedFolder) => Promise<QueuedFolder>
        addMany: (
          folders: QueuedFolder[],
        ) => Promise<QueuedFolder[]>
        clear: () => void
        // Delete the saved slot entirely (distinct from `clear`, which empties
        // the live queue); main broadcasts the new saved-state.
        clearSaved: () => Promise<void>
        get: () => Promise<QueuedFolder[]>
        // Whether a saved slot currently exists (gates the "Load queue"
        // button).
        hasSaved: () => Promise<boolean>
        // Replace the live queue with the saved slot; main broadcasts the
        // change to every window and seeds the "where I left off" store from
        // it. Resolves to the slot so the loading window can rebuild its
        // columns, or null when there is none.
        load: () => Promise<SavedQueue | null>
        // Subscribe to queue changes (from any window); returns an unsubscribe.
        onChanged: (
          callback: (folders: QueuedFolder[]) => void,
        ) => () => void
        // Fires whenever the saved slot appears/changes, so "Load queue" can
        // enable across every window when one of them saves. Returns an
        // unsubscribe.
        onSavedChanged: (
          callback: (isSaved: boolean) => void,
        ) => () => void
        remove: (folderId: string) => void
        // Snapshot the live queue into the saved slot, with the saving
        // window's columns and every queued folder's last-viewed image.
        save: (layout: SavedQueueLayout) => Promise<boolean>
      }
      selfUpdate: {
        // Consume the one-shot restore snapshot saved right before an
        // in-app update restart, or null if none is pending.
        consumeRestore: () => Promise<SavedQueue | null>
        // Version of a staged update ready to install, or null.
        getReadyVersion: () => Promise<string | null>
        // Fires when a downloaded update is staged and ready to install.
        onReady: (
          callback: (version: string) => void,
        ) => () => void
        // Save a one-shot restore snapshot of the current queue, layout, and
        // browsed folder, then quit and start the staged update.
        restartToUpdate: (
          layout: SavedQueueLayout,
          browsedFolderPath: string,
        ) => Promise<boolean>
      }
      // Trash a file or folder, or delete it permanently when the trash
      // refuses it (resolves to whether it was removed). The app's own delete
      // buttons use `deleteItems`, which reports progress and can stop.
      deleteFilePath: (payload: {
        filePath: string
        isDirectory?: boolean
      }) => Promise<boolean>
      // Count what a delete would remove, run it with progress, and stop it.
      // See `src/deleting/deleteItems.ts`.
      deleteItems: DeleteItemsApi
      // Tells whether any window of this app is deleting something: once at
      // the start, and then on every change. Returns the unsubscribe.
      onDeleteRunningChange: (
        callback: (isRunning: boolean) => void,
      ) => () => void
      // The first image anywhere under `folderPath` (breadth-first), or null
      // when the folder holds no images at any depth — i.e. isn't a gallery.
      // Doubles as a folder's thumbnail source. `isStillNeeded` is asked before
      // each folder is read; false ends the walk early.
      findFirstImage: (
        folderPath: string,
        isStillNeeded?: () => boolean,
      ) => Promise<ImageFile | null>
      // Session-only "resume where I left off" index for a folder path, shared
      // across windows. Resolves to the stored index, or null when none.
      getFolderLastIndex: (
        folderPath: string,
      ) => Promise<number | null>
      // The home screen's tiles: drive roots on Windows (["C:\\", "G:\\"]);
      // the root, the home folder and mounted volumes on macOS and Linux
      // (["/", "/home/user", "/media/user/Photos"]). See src/driveRoots.ts.
      getDriveRoots: () => string[]
      // `withModifiedTime` opts into a `stat` per entry for `modifiedTime`
      // (needed only by the date-modified sort); the default name sort skips it
      // so large folders list instantly. `isUsingModifiedTimeCache` lets
      // background reconciliations reuse cached `mtime` values for unchanged
      // entries and stat only newly added or watcher-invalidated entries.
      // `onNamesRead` gets the listing without dates before the stats start.
      // `isInitialRead` marks a folder being opened, whose stats get more
      // workers than a background read. Once `isStillNeeded` returns false the
      // stats stop and the read rejects with an `AbortError`.
      readDirectory: (
        directoryPath: string,
        options?: {
          isInitialRead?: boolean
          isStillNeeded?: () => boolean
          isUsingModifiedTimeCache?: boolean
          onNamesRead?: (entries: DirectoryEntry[]) => void
          // eslint-disable-next-line @typescript-eslint/naming-convention -- matches the preload's runtime option name
          withModifiedTime?: boolean
        },
      ) => Promise<DirectoryEntry[]>
      readImageData: (
        filePath: string,
        // Streams byte-level read progress (0–100) as the file loads; omitted
        // for the fake FS and the HEIC transcode path, which resolve in one go.
        onProgress?: (downloadPercentage: number) => void,
        // Names this read, unique within the window, so
        // `cancelReadImageData` can stop it. A read with no id cannot be
        // canceled.
        requestId?: string,
      ) => Promise<ImageBytes>
      // Stops the read named `requestId` because no view holds its image any
      // more. The read rejects with an `AbortError`. A HEIC decode that no
      // other window waits for is dropped from main's queue. Does nothing
      // once the read has settled.
      cancelReadImageData: (requestId: string) => void
      // Recursive folder-name search under `rootPath` (folders only, every
      // depth, bounded). `onBatch` streams each directory level's matches as
      // they are found; the promise settles on the authoritative full list —
      // which is how the fake FS, that streams nothing, still works.
      searchFolders: (
        rootPath: string,
        query: string,
        onBatch?: (matches: FolderMatch[]) => void,
      ) => Promise<FolderMatch[]>
      // Record the last-viewed image index for a folder path (session-only,
      // shared across windows; last write wins).
      setFolderLastIndex: (
        folderPath: string,
        index: number,
      ) => void
      statPath: (targetPath: string) => PathStat
      // Calls `onChange` (settled, once per burst) when an entry directly
      // inside `directoryPath` is added, removed or renamed. Returns an
      // unsubscribe; a folder that cannot be watched returns a no-op one.
      watchDirectory: (
        directoryPath: string,
        onChange: () => void,
      ) => () => void
      path: {
        basename: (targetPath: string) => string
        dirname: (targetPath: string) => string
        extname: (targetPath: string) => string
        join: (...segments: string[]) => string
        resolve: (...segments: string[]) => string
        sep: string
      }
    }
  }
}
