import { act, render } from "@testing-library/react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type { Pane } from "../workspace/WorkspaceContext"

const originalReadDirectory = window.api.readDirectory
const originalWatchDirectory = window.api.watchDirectory

afterEach(() => {
  vi.useRealTimers()
  window.api.readDirectory = originalReadDirectory
  window.api.watchDirectory = originalWatchDirectory
  window.history.replaceState(null, "", "/")
})

describe("FileSystemProvider", () => {
  test("pauses background folder watching while multi-pane viewer columns are open and resumes on close", async () => {
    vi.useFakeTimers()
    window.history.replaceState(
      null,
      "",
      "?filePath=%2Fpics",
    )
    vi.resetModules()

    const [
      { default: FileSystemProvider },
      {
        default: WorkspaceContext,
        defaultWorkspaceContextValue,
      },
    ] = await Promise.all([
      import("./FileSystemProvider"),
      import("../workspace/WorkspaceContext"),
    ])

    const readDirectory = vi.fn<
      Window["api"]["readDirectory"]
    >(() => Promise.resolve([]))
    const stopWatching = vi.fn()
    const watchDirectory = vi.fn<
      Window["api"]["watchDirectory"]
    >(() => stopWatching)

    window.api.readDirectory = readDirectory
    window.api.watchDirectory = watchDirectory

    const renderWithPanes = (panes: Pane[]) => (
      <WorkspaceContext.Provider
        value={{
          ...defaultWorkspaceContextValue,
          panes,
        }}
      >
        <FileSystemProvider>
          <div />
        </FileSystemProvider>
      </WorkspaceContext.Provider>
    )

    const { rerender, unmount } = render(
      renderWithPanes([]),
    )

    await act(async () => {})

    expect(watchDirectory).toHaveBeenCalledTimes(1)
    expect(readDirectory).toHaveBeenCalledTimes(1)

    rerender(
      renderWithPanes([
        { currentIndex: 0, folderId: "f1", id: "p1" },
      ]),
    )

    expect(stopWatching).toHaveBeenCalledTimes(1)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(9000)
    })

    // No background polling while viewer panes cover the file browser.
    expect(readDirectory).toHaveBeenCalledTimes(1)

    rerender(renderWithPanes([]))

    await act(async () => {})

    // Resuming starts watching again and reconciles once.
    expect(watchDirectory).toHaveBeenCalledTimes(2)
    expect(readDirectory).toHaveBeenCalledTimes(2)

    unmount()
  })
})
