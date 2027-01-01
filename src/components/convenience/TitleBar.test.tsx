import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react"
import { describe, expect, test, vi } from "vitest"

import { version as appVersion } from "../../../package.json"
import ImageViewerContext, {
  type ImageViewerContextValue,
} from "../imageViewer/ImageViewerContext"
import WorkspaceContext, {
  defaultWorkspaceContextValue,
  type WorkspaceContextValue,
} from "../workspace/WorkspaceContext"
import WorkspaceProvider from "../workspace/WorkspaceProvider"
import FullScreenContext from "./FullScreenContext"
import TitleBar from "./TitleBar"

// jsdom has no `PointerEvent`; the edge-swipe listeners only read `pointerId`,
// `clientY` and `pointerType`, so a `MouseEvent` with those grafted on is
// enough to drive the summon/dismiss gestures the title bar listens for on the
// document (same shape as `useEdgeSwipe.test.ts`).
const createPointerEvent = (
  type: string,
  {
    clientY = 0,
    pointerId = 1,
  }: { clientY?: number; pointerId?: number } = {},
) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    clientY,
  })

  Object.defineProperty(event, "pointerId", {
    value: pointerId,
  })

  Object.defineProperty(event, "pointerType", {
    value: "touch",
  })

  return event
}

const renderTitleBar = ({
  imageFilePath,
  isFullScreen,
}: {
  imageFilePath?: string
  isFullScreen: boolean
}) => {
  const viewerValue: ImageViewerContextValue = {
    imageFileName: imageFilePath ? "photo.jpg" : undefined,
    imageFilePath,
    leaveImageViewer: vi.fn(),
    setImageFile: vi.fn(),
  }

  return render(
    <WorkspaceProvider>
      <ImageViewerContext.Provider value={viewerValue}>
        <FullScreenContext.Provider
          value={{
            isFullScreen,
            toggleFullScreen: vi.fn(),
          }}
        >
          <TitleBar />
        </FullScreenContext.Provider>
      </ImageViewerContext.Provider>
    </WorkspaceProvider>,
  )
}

// The bar div is the element carrying the inline slide transform; its first
// child is the app-name span.
const getBar = () =>
  screen.getByText("Image Viewer")
    .parentElement as HTMLElement

describe("TitleBar", () => {
  test("shows the installed version from the package metadata when the app title is hovered", async () => {
    renderTitleBar({ isFullScreen: false })

    const appTitle = screen.getByText("Image Viewer")

    fireEvent.mouseEnter(appTitle)
    fireEvent.mouseMove(appTitle)

    expect(
      await screen.findByRole("tooltip"),
    ).toHaveTextContent(`Image Viewer ${appVersion}`)
  })

  test("stands the bar down in fullscreen while the viewer is open, so only the viewer chrome is the one summonable bar", () => {
    const { container } = renderTitleBar({
      imageFilePath: "C:\\pics\\photo.jpg",
      isFullScreen: true,
    })

    // Put away (slid fully up), not flashed open, the instant fullscreen + a
    // viewer coincide — the second of the two stacked bars is gone.
    expect(getBar().style.transform).toBe(
      "translateY(-100%)",
    )

    // And no grab-handle strip is mounted to summon it.
    expect(
      container.querySelector(".pointer-events-none"),
    ).toBeNull()
  })

  test("is a window drag area only while it is pinned, never while it stands down for the viewer", () => {
    const { unmount } = renderTitleBar({
      isFullScreen: false,
    })

    expect(getBar().className).toContain(
      "[-webkit-app-region:drag]",
    )

    unmount()

    renderTitleBar({
      imageFilePath: "C:\\pics\\photo.jpg",
      isFullScreen: true,
    })

    // Slid out of view, it must not keep the top edge as a drag region: the OS
    // would take a touch there as a window move before the viewer sees it.
    expect(getBar().className).toContain(
      "[-webkit-app-region:no-drag]",
    )
    expect(getBar().className).not.toContain(
      "[-webkit-app-region:drag]",
    )
  })

  test("stays slid up in fullscreen while the viewer is open, no matter what pointer events arrive", () => {
    renderTitleBar({
      imageFilePath: "C:\\pics\\photo.jpg",
      isFullScreen: true,
    })

    // The old fullscreen summon gesture is gone: a downward drag from the top
    // edge must not bring the standing-down bar back — the viewer chrome is the
    // one summonable bar in this state.
    act(() => {
      document.documentElement.dispatchEvent(
        createPointerEvent("pointerdown", { clientY: 5 }),
      )

      document.documentElement.dispatchEvent(
        createPointerEvent("pointermove", { clientY: 400 }),
      )
    })

    expect(getBar().style.transform).toBe(
      "translateY(-100%)",
    )
  })

  test("pins the bar open in the fullscreen file browser and mounts no reveal strip, so it never covers the directory controls", () => {
    const { container } = renderTitleBar({
      isFullScreen: true,
    })

    // No viewer open: the bar is pinned (not auto-hiding), so the fullscreen
    // browser insets its content below it rather than the bar overlaying the
    // directory controls (2026-08-05 decision — "pin the bar, push the content
    // down").
    expect(getBar().style.transform).toBe("translateY(0)")

    // Nothing is mounted to summon a hidden bar — there is no hidden state to
    // summon, and no covering strip that could swallow a tap on the directory
    // controls beneath the top edge.
    expect(
      container.querySelector(".pointer-events-none"),
    ).toBeNull()
  })

  test("keeps the bar pinned open when windowed regardless of the viewer", () => {
    renderTitleBar({
      imageFilePath: "C:\\pics\\photo.jpg",
      isFullScreen: false,
    })

    expect(getBar().style.transform).toBe("translateY(0)")
  })

  test("leaves the right edge clear for the window buttons on Windows and Linux", () => {
    renderTitleBar({ isFullScreen: false })

    expect(getBar().style.paddingLeft).toBe("10px")
    expect(getBar().style.paddingRight).toBe("140px")
  })

  test("leaves the left edge clear for the traffic lights on macOS", () => {
    const originalPlatform = window.api.platform

    window.api.platform = "darwin"

    try {
      renderTitleBar({ isFullScreen: false })

      expect(getBar().style.paddingLeft).toBe("78px")
      expect(getBar().style.paddingRight).toBe("10px")
    } finally {
      window.api.platform = originalPlatform
    }
  })

  test("reclaims the macOS gutter in fullscreen, where the traffic lights are hidden", () => {
    const originalPlatform = window.api.platform

    window.api.platform = "darwin"

    try {
      renderTitleBar({ isFullScreen: true })

      expect(getBar().style.paddingLeft).toBe("10px")
    } finally {
      window.api.platform = originalPlatform
    }
  })
})

// The queue actions read straight off `WorkspaceContext`, so an explicit
// provider (spreading the real default) drives them directly — no async
// `WorkspaceProvider` hydration off `window.api.queue.hasSaved()` to await, and
// `clearSavedQueue` is a spy rather than a real disk write. Same pattern as
// `RevealableChrome.test`.
const renderTitleBarWithWorkspace = (
  workspaceOverrides: Partial<WorkspaceContextValue>,
) =>
  render(
    <WorkspaceContext.Provider
      value={{
        ...defaultWorkspaceContextValue,
        ...workspaceOverrides,
      }}
    >
      <ImageViewerContext.Provider
        value={{
          imageFileName: undefined,
          imageFilePath: undefined,
          leaveImageViewer: vi.fn(),
          setImageFile: vi.fn(),
        }}
      >
        <FullScreenContext.Provider
          value={{
            isFullScreen: false,
            toggleFullScreen: vi.fn(),
          }}
        >
          <TitleBar />
        </FullScreenContext.Provider>
      </ImageViewerContext.Provider>
    </WorkspaceContext.Provider>,
  )

describe("TitleBar 'Save for later'", () => {
  const queuedFolders = [
    { id: "f1", name: "Trip", path: "/photos/Trip" },
  ]

  test("clears the live queue once the save lands", async () => {
    const clearQueue = vi.fn()

    renderTitleBarWithWorkspace({
      clearQueue,
      queuedFolders,
      saveQueue: () => Promise.resolve(true),
    })

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Save for later",
        }),
      )
    })

    expect(clearQueue).toHaveBeenCalledTimes(1)
  })

  test("keeps the live queue when the save fails, since nothing else holds it", async () => {
    const clearQueue = vi.fn()

    renderTitleBarWithWorkspace({
      clearQueue,
      queuedFolders,
      saveQueue: () => Promise.resolve(false),
    })

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Save for later",
        }),
      )
    })

    expect(clearQueue).not.toHaveBeenCalled()
  })
})

describe("TitleBar 'Delete saved'", () => {
  test("shows the button when a saved queue exists and clears the saved slot on click", () => {
    const clearSavedQueue = vi.fn()

    renderTitleBarWithWorkspace({
      clearSavedQueue,
      hasSavedQueue: true,
    })

    const deleteSaved = screen.getByRole("button", {
      name: "Delete saved",
    })

    fireEvent.click(deleteSaved)

    expect(clearSavedQueue).toHaveBeenCalledTimes(1)
  })

  test("hides the button when there is no saved queue", () => {
    renderTitleBarWithWorkspace({ hasSavedQueue: false })

    expect(
      screen.queryByRole("button", {
        name: "Delete saved",
      }),
    ).not.toBeInTheDocument()
  })
})

describe("TitleBar 'Restart to update'", () => {
  test("shows the button when an update is ready and restarts on click", () => {
    const restartToUpdate = vi.fn(() =>
      Promise.resolve(true),
    )

    renderTitleBarWithWorkspace({
      readyUpdateVersion: "2.17.4",
      restartToUpdate,
    })

    const restartButton = screen.getByRole("button", {
      name: "Restart to update",
    })

    fireEvent.click(restartButton)

    expect(restartToUpdate).toHaveBeenCalledTimes(1)
  })

  test("turns the button off while another window deletes", () => {
    const original = window.api.onDeleteRunningChange

    let tellRunning: (isRunning: boolean) => void = () => {}

    window.api.onDeleteRunningChange = (callback) => {
      tellRunning = callback

      return () => {}
    }

    renderTitleBarWithWorkspace({
      readyUpdateVersion: "2.17.4",
    })

    const restartButton = screen.getByRole("button", {
      name: "Restart to update",
    })

    act(() => {
      tellRunning(true)
    })
    expect(restartButton).toBeDisabled()

    act(() => {
      tellRunning(false)
    })
    expect(restartButton).toBeEnabled()

    window.api.onDeleteRunningChange = original
  })

  test("hides the button when no update is ready", () => {
    renderTitleBarWithWorkspace({
      readyUpdateVersion: null,
    })

    expect(
      screen.queryByRole("button", {
        name: "Restart to update",
      }),
    ).not.toBeInTheDocument()
  })
})
