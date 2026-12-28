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

// How long the first dates may take before the listing shows without them. A
// folder that is quick to date then opens straight in date order.
const namesFirstDelayMs = 200

export interface FolderListing {
  directories: ImageFile[]
  imageFiles: ImageFile[]
  // Sorted by date, but the dates are still being read: the entries are in name
  // order and will be sorted again. An index into them does not last.
  isAwaitingDates: boolean
  isLoading: boolean
  addedPaths: ReadonlySet<string>
  // This folder's final listing has arrived at least once.
  hasLoaded: boolean
  refresh: () => void
}

const useFolderListing = (
  folderPath = "",
  {
    isPaused = false,
    isShowingNamesFirst = false,
    isWatchingForChanges = false,
  }: {
    // Something covers this listing: read nothing, not even the rest of its
    // first listing, until it shows again.
    isPaused?: boolean
    // Show a date-sorted folder by name until its dates are read, instead of
    // showing nothing. Only for galleries: an image pane keeps its place by
    // index, so it has to wait for the final order.
    isShowingNamesFirst?: boolean
    isWatchingForChanges?: boolean
  } = {},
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
    isAwaitingDates: boolean
  }>({
    path: folderPath,
    contents: initialDirectoryContents,
    addedPaths: initialAddedPaths,
    hasLoaded: false,
    isAwaitingDates: false,
  })
  const [isLoading, setIsLoading] = useState(
    Boolean(folderPath),
  )
  // Tracks which `(folderPath, hasModifiedTimeSort, revision)` snapshot has
  // already loaded so pausing and resuming on the same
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
        ? {
            ...previous,
            // Back to the name order before the dates arrived: nothing is
            // awaited any more.
            isAwaitingDates:
              previous.isAwaitingDates &&
              hasModifiedTimeSort,
          }
        : {
            path: folderPath,
            contents: initialDirectoryContents,
            addedPaths: initialAddedPaths,
            hasLoaded: false,
            isAwaitingDates: false,
          },
    )

    if (isPaused) return undefined

    let namesFirstTimer: number | undefined

    const showNamesFirst = (contents: DirectoryEntry[]) => {
      if (isCancelled) return
      namesFirstTimer = window.setTimeout(() => {
        // A folder that already loaded keeps its own entries, so the "New"
        // markers still compare against them.
        setListing((previous) =>
          previous.hasLoaded
            ? { ...previous, isAwaitingDates: true }
            : {
                ...previous,
                contents,
                isAwaitingDates: true,
              },
        )
        setIsLoading(false)
      }, namesFirstDelayMs)
    }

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
                isStillNeeded: () => !isCancelled,
                isUsingModifiedTimeCache: true,
                withModifiedTime: true,
              }
            : {
                withModifiedTime: hasModifiedTimeSort,
                ...(hasModifiedTimeSort && {
                  // Only the read that opens the folder. A later full read
                  // updates a gallery that is already on screen.
                  isInitialRead:
                    lastLoadedKeyRef.current !==
                    fullReadKey,
                  isStillNeeded: () => !isCancelled,
                  ...(isShowingNamesFirst &&
                    lastLoadedKeyRef.current !==
                      fullReadKey && {
                      onNamesRead: showNamesFirst,
                    }),
                }),
              }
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
              return previous.isAwaitingDates
                ? { ...previous, isAwaitingDates: false }
                : previous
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
              isAwaitingDates: false,
            }
          })
        }
      } catch {
        // Keep the last successful listing through a temporary disconnect.
      } finally {
        window.clearTimeout(namesFirstTimer)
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
      window.clearTimeout(namesFirstTimer)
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
    isPaused,
    isShowingNamesFirst,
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
    isAwaitingDates:
      listing.path === folderPath &&
      listing.isAwaitingDates,
    isLoading,
    addedPaths:
      listing.path === folderPath
        ? listing.addedPaths
        : initialAddedPaths,
    hasLoaded:
      listing.path === folderPath && listing.hasLoaded,
    refresh,
  }
}

export default useFolderListing
