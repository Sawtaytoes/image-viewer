import { useEffect, useMemo, useState } from "react"

import type { ImageFile } from "../../types"

// How long a folder's count is trusted before opening its parent counts it
// again. Going into a folder and back must not repeat a whole network walk.
const countFreshnessMs = 5 * 60_000

// Folders counted at once. Each walk reads one folder at a time through the
// preload's count gate, so this only keeps a folder with hundreds of subfolders
// from queueing them all ahead of the badges on screen.
const maxFoldersCountedAtOnce = 2

interface FolderCount {
  count: number
  countedAtMs: number
}

// This window's counts, by folder path. The tile badges add theirs, so what the
// order uses follows what the tiles show.
const countsByFolderPath = new Map<string, FolderCount>()

export const rememberFolderImageCount = (
  folderPath: string,
  count: number,
) => {
  countsByFolderPath.set(folderPath, {
    count,
    countedAtMs: Date.now(),
  })
}

const getIsFresh = (folderCount: FolderCount | undefined) =>
  folderCount !== undefined &&
  Date.now() - folderCount.countedAtMs < countFreshnessMs

export interface DirectoriesByFileCount {
  directories: ImageFile[]
  // Some folders have no count yet, so the order is not final.
  isCountingFiles: boolean
}

// Folders with the most files first: the number on each tile, which is the
// images in the folder and its subfolders. Counting costs a disk walk per
// folder, so the folders keep the order they came in (by name) until every one
// is counted, then sort once. `directories` is returned as is when not enabled.
const useDirectoriesByFileCount = (
  directories: ImageFile[],
  {
    isEnabled,
    isPaused = false,
  }: {
    isEnabled: boolean
    // Something covers the folders: count nothing until they show again.
    isPaused?: boolean
  },
): DirectoriesByFileCount => {
  // A copy, replaced only when a count pass ends, so the tiles do not move
  // around while the folders are being counted.
  const [folderCounts, setFolderCounts] = useState<
    ReadonlyMap<string, FolderCount>
  >(() => new Map(countsByFolderPath))

  // The folders of the last pass that ended, counted or not. They are in order,
  // and stay so when a folder is added to them or removed.
  const [passedFolderPaths, setPassedFolderPaths] =
    useState<ReadonlySet<string>>(() => new Set())

  const [isCounting, setIsCounting] = useState(false)

  useEffect(() => {
    if (!isEnabled || isPaused) {
      setIsCounting(false)

      return undefined
    }

    let isCancelled = false

    const foldersToCount = directories.filter(
      ({ path }) =>
        !getIsFresh(countsByFolderPath.get(path)),
    )

    // A stale count still gives an order, so refreshing one stays quiet.
    setIsCounting(
      foldersToCount.some(
        ({ path }) => !countsByFolderPath.has(path),
      ),
    )

    let nextCursor = 0

    const countNextFolders = async () => {
      while (
        !isCancelled &&
        nextCursor < foldersToCount.length
      ) {
        const { path } = foldersToCount[nextCursor]

        nextCursor += 1

        try {
          const count = await window.api.countFolderImages(
            path,
            () => !isCancelled,
          )

          // A cancelled walk resolves with what it had found so far.
          if (!isCancelled) {
            rememberFolderImageCount(path, count)
          }
        } catch {
          // No count: the folder sorts last, by name.
        }
      }
    }

    void Promise.all(
      Array.from(
        { length: maxFoldersCountedAtOnce },
        countNextFolders,
      ),
    ).then(() => {
      if (!isCancelled) {
        setFolderCounts(new Map(countsByFolderPath))

        setPassedFolderPaths(
          new Set(directories.map(({ path }) => path)),
        )

        setIsCounting(false)
      }
    })

    return () => {
      isCancelled = true
    }
  }, [directories, isEnabled, isPaused])

  return {
    directories: useMemo(
      () =>
        // Some counts are often known before the first pass, from the badges on
        // screen. An order from only those would change again at its end.
        isEnabled &&
        (directories.some(({ path }) =>
          passedFolderPaths.has(path),
        ) ||
          directories.every(({ path }) =>
            folderCounts.has(path),
          ))
          ? // The sort is stable, so folders with equal counts stay by name.
            directories
              .slice()
              .sort(
                (left, right) =>
                  (folderCounts.get(right.path)?.count ??
                    -1) -
                  (folderCounts.get(left.path)?.count ??
                    -1),
              )
          : directories,
      [
        directories,
        folderCounts,
        isEnabled,
        passedFolderPaths,
      ],
    ),
    isCountingFiles: isEnabled && isCounting,
  }
}

export default useDirectoriesByFileCount
