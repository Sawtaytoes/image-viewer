import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"

import type { DirectoryEntry, ImageFile } from "../../types"
import SettingsContext from "../settings/SettingsContext"
import {
  getFolderSortOrder,
  sortOrders,
} from "../settings/sortOrders"
import useDirectories from "./useDirectories"
import useImageFiles from "./useImageFiles"

const initialDirectoryContents: DirectoryEntry[] = []
const initialAddedPaths: ReadonlySet<string> = new Set()

const areDirectoryContentsEqual = (
  previous: readonly DirectoryEntry[],
  next: readonly DirectoryEntry[],
): boolean => {
  if (previous.length !== next.length) {
    return false
  }

  for (let index = 0; index < previous.length; index += 1) {
    const left = previous[index]
    const right = next[index]

    if (
      left.fileName !== right.fileName ||
      left.filePath !== right.filePath ||
      left.isDirectory !== right.isDirectory ||
      left.isFile !== right.isFile ||
      left.modifiedTime !== right.modifiedTime
    ) {
      return false
    }
  }

  return true
}

export interface FolderListing {
  directories: ImageFile[]
  imageFiles: ImageFile[]
  isLoading: boolean
  addedPaths: ReadonlySet<string>
  refresh: () => void
}

const useFolderListing = (
  folderPath = "",
  {
    isWatchingForChanges = false,
  }: { isWatchingForChanges?: boolean } = {},
): FolderListing => {
  const { sortOrdersByFolder } = useContext(SettingsContext)
  const hasModifiedTimeSort =
    getFolderSortOrder(sortOrdersByFolder, folderPath) ===
    sortOrders.modifiedDesc
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(
    () => setRevision((value) => value + 1),
    [],
  )
  const [listing, setListing] = useState<{
    path: string
    contents: DirectoryEntry[]
    addedPaths: ReadonlySet<string>
    hasLoaded: boolean
  }>({
    path: folderPath,
    contents: initialDirectoryContents,
    addedPaths: initialAddedPaths,
    hasLoaded: false,
  })
  const [isLoading, setIsLoading] = useState(
    Boolean(folderPath),
  )
  // Tracks which `(folderPath, hasModifiedTimeSort, revision)` snapshot has
  // already loaded so pausing/resuming `isWatchingForChanges` on the same
  // folder (e.g. opening/closing the multi-pane viewer) does not flash a
  // loading spinner or trigger a redundant read when pausing.
  const lastLoadedKeyRef = useRef("")

  useEffect(() => {
    let isCancelled = false
    let isReading = false
    let hasPendingRead = false
    let isPendingReconcile = true

    const fullReadKey = `${folderPath}\0${hasModifiedTimeSort}\0${revision}`

    if (!folderPath) {
      lastLoadedKeyRef.current = ""
    }

    const isAlreadyLoaded =
      Boolean(folderPath) &&
      lastLoadedKeyRef.current === fullReadKey

    setListing((previous) =>
      previous.path === folderPath
        ? previous
        : {
            path: folderPath,
            contents: initialDirectoryContents,
            addedPaths: initialAddedPaths,
            hasLoaded: false,
          },
    )

    // Serialize reads: a change during a slow read schedules one more read.
    // Navigation cancels the old effect, so a late result cannot replace it.
    const read = async (isReconcile: boolean) => {
      if (isReading) {
        hasPendingRead = true
        isPendingReconcile =
          isPendingReconcile && isReconcile
        return
      }
      if (!folderPath || isCancelled) return
      isReading = true
      try {
        const readOptions =
          hasModifiedTimeSort && isReconcile
            ? {
                isUsingModifiedTimeCache: true,
                withModifiedTime: true,
              }
            : { withModifiedTime: hasModifiedTimeSort }
        const contents = await window.api.readDirectory(
          folderPath,
          readOptions,
        )
        if (!isCancelled) {
          lastLoadedKeyRef.current = fullReadKey
          setListing((previous) => {
            if (
              previous.path === folderPath &&
              previous.hasLoaded &&
              areDirectoryContentsEqual(
                previous.contents,
                contents,
              )
            )
              return previous
            const knownPaths = new Set(
              previous.contents.map(
                (entry) => entry.filePath,
              ),
            )
            const addedPaths = new Set<string>()
            for (const entry of contents) {
              if (
                previous.path === folderPath &&
                previous.hasLoaded &&
                (previous.addedPaths.has(entry.filePath) ||
                  !knownPaths.has(entry.filePath))
              )
                addedPaths.add(entry.filePath)
            }
            return {
              path: folderPath,
              contents,
              addedPaths,
              hasLoaded: true,
            }
          })
        }
      } catch {
        // Keep the last successful listing through a temporary disconnect.
      } finally {
        isReading = false
        if (!isCancelled) {
          setIsLoading(false)
          if (hasPendingRead) {
            const isNextReconcile = isPendingReconcile
            hasPendingRead = false
            isPendingReconcile = true
            void read(isNextReconcile)
          }
        }
      }
    }

    if (!isAlreadyLoaded) {
      setIsLoading(Boolean(folderPath))
    }

    // Subscribe before reading so additions during startup are not lost.
    const stopWatching =
      isWatchingForChanges && folderPath
        ? window.api.watchDirectory(
            folderPath,
            () => void read(true),
          )
        : undefined

    if (!isAlreadyLoaded) {
      void read(false)
    } else if (isWatchingForChanges) {
      // Resuming after the watcher was paused (e.g. closing the viewer) reads
      // fresh mtimes so changes that occurred while unwatched are not missed.
      void read(false)
    }

    // fs.watch is advisory and can miss network-share changes or stop after a
    // disconnect. A bounded reconciliation also covers those cases, paused
    // while the window is hidden and resumed once visible again.
    const timer =
      isWatchingForChanges && folderPath
        ? window.setInterval(() => {
            if (!isReading && !document.hidden) {
              void read(true)
            }
          }, 3000)
        : undefined

    const onVisibilityChange = () => {
      if (!document.hidden && !isReading) {
        void read(false)
      }
    }

    if (isWatchingForChanges && folderPath) {
      document.addEventListener(
        "visibilitychange",
        onVisibilityChange,
      )
    }

    return () => {
      isCancelled = true
      stopWatching?.()
      window.clearInterval(timer)
      if (isWatchingForChanges && folderPath) {
        document.removeEventListener(
          "visibilitychange",
          onVisibilityChange,
        )
      }
    }
  }, [
    folderPath,
    hasModifiedTimeSort,
    isWatchingForChanges,
    revision,
  ])

  const contents =
    listing.path === folderPath
      ? listing.contents
      : initialDirectoryContents
  const directories = useDirectories(contents, folderPath)
  const imageFiles = useImageFiles(contents, folderPath)
  return {
    directories,
    imageFiles,
    isLoading,
    addedPaths:
      listing.path === folderPath
        ? listing.addedPaths
        : initialAddedPaths,
    refresh,
  }
}

export default useFolderListing
