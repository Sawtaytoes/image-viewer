import {
  act,
  renderHook,
  waitFor,
} from "@testing-library/react"
import { createElement, type ReactNode } from "react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import SettingsContext from "../settings/SettingsContext"
import { sortOrders } from "../settings/sortOrders"
import useFolderListing from "./useFolderListing"

const originalReadDirectory = window.api.readDirectory
const originalWatchDirectory = window.api.watchDirectory

afterEach(() => {
  vi.useRealTimers()
  window.api.readDirectory = originalReadDirectory
  window.api.watchDirectory = originalWatchDirectory
})

const galleryEntry = (fileName: string) => ({
  fileName,
  filePath: `/pics/${fileName}`,
  isDirectory: true,
  isFile: false,
  modifiedTime: 0,
})

describe("useFolderListing", () => {
  test("reads the folder on mount and again on refresh()", async () => {
    // Typed with the bridge's own signature so the call assertions below check
    // the arguments the real `readDirectory` takes, not a bare `() => …`.
    const readDirectory = vi.fn<
      Window["api"]["readDirectory"]
    >(() => Promise.resolve([]))
    window.api.readDirectory = readDirectory

    const { result } = renderHook(() =>
      useFolderListing("/pics"),
    )

    await waitFor(() => {
      expect(readDirectory).toHaveBeenCalledTimes(1)
    })

    act(() => {
      result.current.refresh()
    })

    await waitFor(() => {
      expect(readDirectory).toHaveBeenCalledTimes(2)
    })

    // Default (name) sort skips the per-entry mtime stat, so it opts out.
    expect(readDirectory).toHaveBeenLastCalledWith(
      "/pics",
      {
        withModifiedTime: false,
      },
    )
  })

  test("does not read when there is no folder path", () => {
    const readDirectory = vi.fn<
      Window["api"]["readDirectory"]
    >(() => Promise.resolve([]))
    window.api.readDirectory = readDirectory

    renderHook(() => useFolderListing(undefined))

    expect(readDirectory).not.toHaveBeenCalled()
  })

  test("re-reads in place when a watched folder changes on disk", async () => {
    const readDirectory = vi
      .fn<Window["api"]["readDirectory"]>()
      .mockResolvedValueOnce([galleryEntry("old")])
      .mockResolvedValueOnce([galleryEntry("new")])
    window.api.readDirectory = readDirectory

    const notifyChange: { current?: () => void } = {}
    const stopWatching = vi.fn()

    window.api.watchDirectory = vi.fn<
      Window["api"]["watchDirectory"]
    >((_directoryPath, onChange) => {
      notifyChange.current = onChange

      return stopWatching
    })

    const { result, unmount } = renderHook(() =>
      useFolderListing("/pics", {
        isWatchingForChanges: true,
      }),
    )

    await waitFor(() => {
      expect(
        result.current.directories.map(({ name }) => name),
      ).toEqual(["old"])
    })

    act(() => {
      notifyChange.current?.()
    })

    // No blank-and-spinner in between: the old tile stays until the new read.
    expect(result.current.isLoading).toBe(false)

    await waitFor(() => {
      expect(
        result.current.directories.map(({ name }) => name),
      ).toEqual(["new"])
    })

    unmount()

    expect(stopWatching).toHaveBeenCalledOnce()
  })

  test("does not watch unless asked to", () => {
    const watchDirectory = vi.fn<
      Window["api"]["watchDirectory"]
    >(() => () => undefined)
    window.api.watchDirectory = watchDirectory

    renderHook(() => useFolderListing("/pics"))

    expect(watchDirectory).not.toHaveBeenCalled()
  })
})

test("polling reconciles missed notifications and marks only additions until leaving", async () => {
  vi.useFakeTimers()
  const entry = galleryEntry("old")
  const added = galleryEntry("added")
  window.api.readDirectory = vi
    .fn()
    .mockResolvedValueOnce([entry])
    .mockResolvedValue([entry, added])
  const { result, rerender, unmount } = renderHook(
    ({ path }) =>
      useFolderListing(path, {
        isWatchingForChanges: true,
      }),
    { initialProps: { path: "/pics" } },
  )
  await act(async () => {})
  expect(result.current.directories).toHaveLength(1)
  expect([...result.current.addedPaths]).toEqual([])
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000)
  })
  expect([...result.current.addedPaths]).toEqual([
    added.filePath,
  ])
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000)
  })
  expect([...result.current.addedPaths]).toEqual([
    added.filePath,
  ])
  rerender({ path: "/other" })
  await act(async () => {})
  expect([...result.current.addedPaths]).toEqual([])
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})

test("a notification during initial read is reconciled after that read", async () => {
  let resolveInitial:
    | ((entries: ReturnType<typeof galleryEntry>[]) => void)
    | undefined
  let notify: (() => void) | undefined
  const read = vi
    .fn<Window["api"]["readDirectory"]>()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitial = resolve
        }),
    )
    .mockResolvedValue([galleryEntry("new")])
  window.api.readDirectory = read
  window.api.watchDirectory = (_path, onChange) => {
    notify = onChange
    return () => {}
  }
  const { result } = renderHook(() =>
    useFolderListing("/pics", {
      isWatchingForChanges: true,
    }),
  )
  act(() => {
    notify?.()
  })
  expect(read).toHaveBeenCalledTimes(1)
  await act(async () => {
    resolveInitial?.([galleryEntry("old")])
  })
  await waitFor(() =>
    expect(
      result.current.directories.map(({ name }) => name),
    ).toEqual(["new"]),
  )
  expect([...result.current.addedPaths]).toEqual([
    "/pics/new",
  ])
})

test("late reads cannot replace the folder after navigation", async () => {
  let resolveInitial:
    | ((entries: ReturnType<typeof galleryEntry>[]) => void)
    | undefined
  window.api.readDirectory = vi
    .fn<Window["api"]["readDirectory"]>()
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveInitial = resolve
        }),
    )
    .mockResolvedValue([galleryEntry("other")])
  const { result, rerender } = renderHook(
    ({ path }) => useFolderListing(path),
    { initialProps: { path: "/pics" } },
  )
  rerender({ path: "/other" })
  await waitFor(() =>
    expect(
      result.current.directories.map(({ name }) => name),
    ).toEqual(["other"]),
  )
  await act(async () => {
    resolveInitial?.([galleryEntry("stale")])
  })
  expect(
    result.current.directories.map(({ name }) => name),
  ).toEqual(["other"])
})

test("newest-sort reconciliations opt into cached modified times while initial load and refresh read fresh", async () => {
  vi.useFakeTimers()

  const readDirectory = vi.fn<
    Window["api"]["readDirectory"]
  >(() => Promise.resolve([galleryEntry("old")]))
  window.api.readDirectory = readDirectory

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(
      SettingsContext.Provider,
      {
        value: {
          setSortOrder: () => {},
          sortOrdersByFolder: {
            "/pics": sortOrders.modifiedDesc,
          },
          toggleSortOrder: () => {},
        },
      },
      children,
    )

  const { result, rerender, unmount } = renderHook(
    ({ isWatchingForChanges }) =>
      useFolderListing("/pics", {
        isWatchingForChanges,
      }),
    {
      initialProps: { isWatchingForChanges: true },
      wrapper,
    },
  )

  await act(async () => {})

  expect(readDirectory).toHaveBeenNthCalledWith(
    1,
    "/pics",
    {
      isInitialRead: true,
      isStillNeeded: expect.any(Function),
      withModifiedTime: true,
    },
  )

  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000)
  })

  expect(readDirectory).toHaveBeenNthCalledWith(
    2,
    "/pics",
    {
      isStillNeeded: expect.any(Function),
      isUsingModifiedTimeCache: true,
      withModifiedTime: true,
    },
  )

  act(() => {
    result.current.refresh()
  })

  await act(async () => {})

  expect(readDirectory).toHaveBeenNthCalledWith(
    3,
    "/pics",
    {
      isInitialRead: true,
      isStillNeeded: expect.any(Function),
      withModifiedTime: true,
    },
  )

  // Pausing and resuming watching re-reads fresh mtimes so changes while
  // paused are not missed, without flashing loading.
  rerender({ isWatchingForChanges: false })
  rerender({ isWatchingForChanges: true })
  expect(result.current.isLoading).toBe(false)

  await act(async () => {})

  expect(readDirectory).toHaveBeenNthCalledWith(
    4,
    "/pics",
    {
      isInitialRead: false,
      isStillNeeded: expect.any(Function),
      withModifiedTime: true,
    },
  )

  unmount()
})

test("pausing and resuming watching stops polling without an extra read and reconciles quietly on return", async () => {
  vi.useFakeTimers()

  const entry = galleryEntry("old")
  const added = galleryEntry("added")
  const readDirectory = vi
    .fn<Window["api"]["readDirectory"]>()
    .mockResolvedValueOnce([entry])
    .mockResolvedValue([entry, added])
  const stopWatching = vi.fn()

  window.api.readDirectory = readDirectory
  window.api.watchDirectory = vi.fn(() => stopWatching)

  const { result, rerender, unmount } = renderHook(
    ({ isWatchingForChanges }) =>
      useFolderListing("/pics", {
        isWatchingForChanges,
      }),
    { initialProps: { isWatchingForChanges: true } },
  )

  await act(async () => {})

  expect(readDirectory).toHaveBeenCalledTimes(1)

  rerender({ isWatchingForChanges: false })

  expect(stopWatching).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)

  await act(async () => {
    await vi.advanceTimersByTimeAsync(9000)
  })

  // Pausing watching does not re-read or keep polling.
  expect(readDirectory).toHaveBeenCalledTimes(1)

  rerender({ isWatchingForChanges: true })

  // Returning to the same loaded folder reconciles without flashing loading.
  expect(result.current.isLoading).toBe(false)

  await act(async () => {})

  expect(readDirectory).toHaveBeenCalledTimes(2)
  expect([...result.current.addedPaths]).toEqual([
    added.filePath,
  ])

  unmount()
})

test("polling skips ticks while the document is hidden and reconciles when visible again", async () => {
  vi.useFakeTimers()

  const readDirectory = vi.fn<
    Window["api"]["readDirectory"]
  >(() => Promise.resolve([galleryEntry("old")]))
  window.api.readDirectory = readDirectory

  let isHidden = true
  const hiddenDescriptor = Object.getOwnPropertyDescriptor(
    Document.prototype,
    "hidden",
  )

  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => isHidden,
  })

  try {
    const { unmount } = renderHook(() =>
      useFolderListing("/pics", {
        isWatchingForChanges: true,
      }),
    )

    await act(async () => {})
    expect(readDirectory).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000)
    })

    expect(readDirectory).toHaveBeenCalledTimes(1)

    isHidden = false

    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"))
    })

    expect(readDirectory).toHaveBeenCalledTimes(2)

    unmount()
  } finally {
    if (hiddenDescriptor) {
      Object.defineProperty(
        document,
        "hidden",
        hiddenDescriptor,
      )
    } else {
      Reflect.deleteProperty(document, "hidden")
    }
  }
})

describe("a folder sorted by date that is slow to date", () => {
  let sortOrder: "modifiedDesc" | "name" = sortOrders.name

  const newestWrapper = ({
    children,
  }: {
    children: ReactNode
  }) =>
    createElement(
      SettingsContext.Provider,
      {
        value: {
          setSortOrder: () => {},
          sortOrdersByFolder: {
            "/pics": sortOrders.modifiedDesc,
          },
          toggleSortOrder: () => {},
        },
      },
      children,
    )

  // Hands over the names at once and holds the dates until `finish`.
  const mockSlowDates = () => {
    const held: {
      finish?: () => void
      getIsStillNeeded?: () => boolean
    } = {}
    const names = ["alpha", "beta"].map(galleryEntry)

    window.api.readDirectory = (_path, options) =>
      new Promise((resolve) => {
        held.getIsStillNeeded = options?.isStillNeeded
        held.finish = () =>
          resolve(
            names.map((entry, index) => ({
              ...entry,
              modifiedTime: index + 1,
            })),
          )
        options?.onNamesRead?.(names)
      })

    return held
  }

  test("shows by name first, then sorts once the dates arrive", async () => {
    vi.useFakeTimers()

    const held = mockSlowDates()
    const { result } = renderHook(
      () =>
        useFolderListing("/pics", {
          isShowingNamesFirst: true,
        }),
      { wrapper: newestWrapper },
    )
    const getNames = () =>
      result.current.directories.map(({ name }) => name)

    await act(() => vi.advanceTimersByTimeAsync(199))
    expect(result.current.isLoading).toBe(true)

    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(result.current.isLoading).toBe(false)
    expect(result.current.isAwaitingDates).toBe(true)
    expect(getNames()).toEqual(["alpha", "beta"])

    await act(async () => held.finish?.())
    expect(result.current.isAwaitingDates).toBe(false)
    expect(getNames()).toEqual(["beta", "alpha"])
    // The names shown first were not additions.
    expect(result.current.addedPaths.size).toBe(0)
  })

  test("opens straight in date order when the dates are quick", async () => {
    vi.useFakeTimers()

    const held = mockSlowDates()
    const { result } = renderHook(
      () =>
        useFolderListing("/pics", {
          isShowingNamesFirst: true,
        }),
      { wrapper: newestWrapper },
    )

    await act(() => vi.advanceTimersByTimeAsync(100))
    await act(async () => held.finish?.())
    await act(() => vi.advanceTimersByTimeAsync(500))

    expect(result.current.isAwaitingDates).toBe(false)
    expect(result.current.directories[0]?.name).toBe("beta")
  })

  test("keeps an image pane waiting for the final order", async () => {
    vi.useFakeTimers()

    mockSlowDates()
    const { result } = renderHook(
      () => useFolderListing("/pics"),
      { wrapper: newestWrapper },
    )

    await act(() => vi.advanceTimersByTimeAsync(1000))

    expect(result.current.isLoading).toBe(true)
    expect(result.current.directories).toEqual([])
  })

  test("goes back to the name order while the dates are still coming", async () => {
    vi.useFakeTimers()

    mockSlowDates()
    const readSlowDates = window.api.readDirectory
    window.api.readDirectory = (path, options) =>
      options?.withModifiedTime
        ? readSlowDates(path, options)
        : Promise.resolve([galleryEntry("alpha")])

    const { result, rerender } = renderHook(
      () =>
        useFolderListing("/pics", {
          isShowingNamesFirst: true,
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(
            SettingsContext.Provider,
            {
              value: {
                setSortOrder: () => {},
                sortOrdersByFolder: { "/pics": sortOrder },
                toggleSortOrder: () => {},
              },
            },
            children,
          ),
      },
    )

    await act(() => vi.advanceTimersByTimeAsync(0))
    sortOrder = sortOrders.modifiedDesc
    rerender()
    await act(() => vi.advanceTimersByTimeAsync(300))
    expect(result.current.isAwaitingDates).toBe(true)

    sortOrder = sortOrders.name
    rerender()
    expect(result.current.isAwaitingDates).toBe(false)
    sortOrder = sortOrders.modifiedDesc
    rerender()
    expect(result.current.isAwaitingDates).toBe(false)
  })

  test("reads nothing while paused, and finishes opening once it shows again", async () => {
    const held = mockSlowDates()
    const readDirectory = vi.fn(window.api.readDirectory)
    window.api.readDirectory = readDirectory

    const { rerender } = renderHook(
      ({ isPaused }) =>
        useFolderListing("/pics", {
          isPaused,
          isShowingNamesFirst: true,
          isWatchingForChanges: true,
        }),
      {
        initialProps: { isPaused: false },
        wrapper: newestWrapper,
      },
    )

    rerender({ isPaused: true })
    expect(held.getIsStillNeeded?.()).toBe(false)
    expect(readDirectory).toHaveBeenCalledTimes(1)

    rerender({ isPaused: false })
    expect(readDirectory).toHaveBeenCalledTimes(2)
    expect(
      readDirectory.mock.lastCall?.[1]?.isInitialRead,
    ).toBe(true)
  })

  test("stops reading dates when the folder is closed", async () => {
    const held = mockSlowDates()
    const { unmount } = renderHook(
      () => useFolderListing("/pics"),
      { wrapper: newestWrapper },
    )

    expect(held.getIsStillNeeded?.()).toBe(true)
    unmount()
    expect(held.getIsStillNeeded?.()).toBe(false)
  })
})
