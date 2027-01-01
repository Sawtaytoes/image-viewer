import {
  act,
  renderHook,
  waitFor,
} from "@testing-library/react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type { ImageFile } from "../../types"
import useDirectoriesByFileCount, {
  rememberFolderImageCount,
} from "./useDirectoriesByFileCount"

const originalCountFolderImages =
  window.api.countFolderImages

afterEach(() => {
  vi.useRealTimers()
  window.api.countFolderImages = originalCountFolderImages
})

// The counts are kept for the whole window, so every test uses its own root.
const getDirectories = (root: string): ImageFile[] =>
  ["alpha", "bravo", "charlie", "delta"].map((name) => ({
    name,
    path: `/${root}/${name}`,
  }))

const getNames = (directories: ImageFile[]) =>
  directories.map(({ name }) => name)

const nameOrder = ["alpha", "bravo", "charlie", "delta"]
const countOrder = ["delta", "bravo", "alpha", "charlie"]

const countsByName: Record<string, number> = {
  alpha: 2,
  bravo: 9,
  charlie: 2,
  delta: 40,
}

const getCount = (folderPath: string) =>
  countsByName[folderPath.split("/").at(-1) ?? ""] ?? 0

// Walks that end only when the test says so.
const holdCounts = () => {
  const walks: {
    finish: () => void
    folderPath: string
    isStillNeeded: (() => boolean) | undefined
  }[] = []

  window.api.countFolderImages = (
    folderPath,
    isStillNeeded,
  ) =>
    new Promise((resolve) => {
      walks.push({
        finish: () => resolve(getCount(folderPath)),
        folderPath,
        isStillNeeded,
      })
    })

  return walks
}

describe("useDirectoriesByFileCount", () => {
  test("leaves the folders alone and counts nothing for another order", () => {
    const walks = holdCounts()
    const directories = getDirectories("off")

    const { result } = renderHook(() =>
      useDirectoriesByFileCount(directories, {
        isEnabled: false,
      }),
    )

    expect(result.current.directories).toBe(directories)
    expect(result.current.isCountingFiles).toBe(false)
    expect(walks).toHaveLength(0)
  })

  test("shows folders by name while counting two at a time, then sorts once, with ties by name", async () => {
    const walks = holdCounts()
    const directories = getDirectories("slow")

    const { result } = renderHook(() =>
      useDirectoriesByFileCount(directories, {
        isEnabled: true,
      }),
    )

    expect(walks).toHaveLength(2)

    for (const index of [0, 1, 2, 3]) {
      expect(result.current.isCountingFiles).toBe(true)
      expect(getNames(result.current.directories)).toEqual(
        nameOrder,
      )

      await act(async () => {
        walks[index].finish()
      })
    }

    expect(getNames(result.current.directories)).toEqual(
      countOrder,
    )
    expect(result.current.isCountingFiles).toBe(false)
  })

  test("keeps the name order while only some folders have a count from their badge", async () => {
    const walks = holdCounts()
    const directories = getDirectories("badges")

    rememberFolderImageCount("/badges/delta", 40)

    const { result } = renderHook(() =>
      useDirectoriesByFileCount(directories, {
        isEnabled: true,
      }),
    )

    for (const index of [0, 1, 2]) {
      expect(getNames(result.current.directories)).toEqual(
        nameOrder,
      )

      await act(async () => {
        walks[index].finish()
      })
    }

    expect(getNames(result.current.directories)).toEqual(
      countOrder,
    )
  })

  test("keeps the order when a folder appears, with the new one last until it is counted", async () => {
    const walks = holdCounts()
    const allDirectories = getDirectories("added")

    const { rerender, result } = renderHook(
      ({ directories }) =>
        useDirectoriesByFileCount(directories, {
          isEnabled: true,
        }),
      {
        initialProps: {
          directories: allDirectories.slice(0, 3),
        },
      },
    )

    for (const index of [0, 1, 2]) {
      await act(async () => {
        walks[index].finish()
      })
    }

    rerender({ directories: allDirectories })
    expect(getNames(result.current.directories)).toEqual([
      "bravo",
      "alpha",
      "charlie",
      "delta",
    ])

    await act(async () => {
      walks[3].finish()
    })
    expect(getNames(result.current.directories)).toEqual(
      countOrder,
    )
  })

  test("stops while paused, drops the cut-off counts, and counts only the rest on return", async () => {
    const walks = holdCounts()
    const directories = getDirectories("paused")

    const { rerender, result } = renderHook(
      ({ isPaused }) =>
        useDirectoriesByFileCount(directories, {
          isEnabled: true,
          isPaused,
        }),
      { initialProps: { isPaused: false } },
    )

    await act(async () => {
      walks[0].finish()
    })
    rerender({ isPaused: true })

    expect(walks).toHaveLength(3)
    expect(walks[1].isStillNeeded?.()).toBe(false)

    // A cut-off walk resolves with only part of its count.
    await act(async () => {
      walks[1].finish()
      walks[2].finish()
    })
    expect(walks).toHaveLength(3)

    rerender({ isPaused: false })

    for (const index of [3, 4, 5]) {
      await act(async () => {
        walks[index].finish()
      })
    }

    expect(
      walks.slice(3).map(({ folderPath }) => folderPath),
    ).toEqual([
      "/paused/bravo",
      "/paused/charlie",
      "/paused/delta",
    ])
    expect(getNames(result.current.directories)).toEqual(
      countOrder,
    )
  })

  test("opens a counted folder in order at once, and refreshes old counts quietly", async () => {
    vi.useFakeTimers()

    const countFolderImages = vi.fn(
      async (folderPath: string) => getCount(folderPath),
    )

    window.api.countFolderImages = countFolderImages

    const directories = getDirectories("again")
    const openFolder = () =>
      renderHook(() =>
        useDirectoriesByFileCount(directories, {
          isEnabled: true,
        }),
      )

    const firstVisit = openFolder()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    firstVisit.unmount()

    const secondVisit = openFolder()

    expect(
      getNames(secondVisit.result.current.directories),
    ).toEqual(countOrder)
    expect(countFolderImages).toHaveBeenCalledTimes(4)
    secondVisit.unmount()

    vi.advanceTimersByTime(6 * 60_000)

    const thirdVisit = openFolder()

    expect(thirdVisit.result.current.isCountingFiles).toBe(
      false,
    )
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(countFolderImages).toHaveBeenCalledTimes(8)
  })

  test("a folder that cannot be counted goes last and does not hold up the rest", async () => {
    window.api.countFolderImages = async (folderPath) => {
      if (folderPath.endsWith("delta")) {
        throw new Error("gone")
      }

      return getCount(folderPath)
    }

    const directories = getDirectories("broken")

    const { result } = renderHook(() =>
      useDirectoriesByFileCount(directories, {
        isEnabled: true,
      }),
    )

    await waitFor(() => {
      expect(getNames(result.current.directories)).toEqual([
        "bravo",
        "alpha",
        "charlie",
        "delta",
      ])
    })
    expect(result.current.isCountingFiles).toBe(false)
  })
})
