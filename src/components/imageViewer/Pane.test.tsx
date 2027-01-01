import { act, render, screen } from "@testing-library/react"
import { useContext } from "react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import normalizeSavedQueue from "../../savedQueue"
import type {
  DirectoryEntry,
  SavedQueue,
  SavedQueueLayout,
} from "../../types"
import WorkspaceContext, {
  type WorkspaceContextValue,
} from "../workspace/WorkspaceContext"
import WorkspaceProvider from "../workspace/WorkspaceProvider"
import Pane from "./Pane"

// The pane's choice of image, without the image pipeline behind it.
vi.mock("./ImageView", () => ({
  default: ({
    imageFilePath,
  }: {
    imageFilePath: string
  }) => <div data-testid="image">{imageFilePath}</div>,
}))

const originalApi = { ...window.api }

afterEach(() => {
  Object.assign(window.api, originalApi)
})

const image = (filePath: string): DirectoryEntry => ({
  fileName: filePath.split("/").pop() ?? "",
  filePath,
  isDirectory: false,
  isFile: true,
  modifiedTime: 0,
})

// One real workspace column whose folder listings arrive when the test says so.
const renderPane = () => {
  const listFolder = new Map<
    string,
    (entries: DirectoryEntry[]) => void
  >()
  const current: { workspace?: WorkspaceContextValue } = {}

  window.api.readDirectory = (directoryPath) =>
    new Promise((resolve) => {
      listFolder.set(directoryPath, resolve)
    })

  const Column = () => {
    const workspace = useContext(WorkspaceContext)

    current.workspace = workspace

    return workspace.panes.map((pane) => (
      <Pane
        isActive
        isChromeRevealed={false}
        key={pane.id}
        pane={pane}
        spawn={() => {}}
      />
    ))
  }

  const { unmount } = render(
    <WorkspaceProvider>
      <Column />
    </WorkspaceProvider>,
  )

  const getWorkspace = () => {
    if (!current.workspace) {
      throw new Error("The workspace did not render.")
    }

    return current.workspace
  }

  // The gallery's tap, on an image that was second in the order it showed.
  const openTappedImage = async () => {
    let paneId = ""

    await act(async () => {
      paneId = getWorkspace().addPane().id
    })
    await act(async () => {
      getWorkspace().assignFolderPathToPane(
        paneId,
        { name: "pics", path: "/pics" },
        1,
        "/pics/tapped.png",
      )
    })
  }

  return {
    getPane: () => getWorkspace().panes[0],
    getWorkspace,
    list: (
      directoryPath: string,
      entries: DirectoryEntry[],
    ) =>
      act(async () => {
        listFolder.get(directoryPath)?.(entries)
      }),
    openTappedImage,
    unmount,
  }
}

const getShownImage = () =>
  screen.queryByTestId("image")?.textContent ?? null

describe("Pane opened on a tapped image", () => {
  test("shows it at once, and finds its place when the folder is listed", async () => {
    const { getPane, list, openTappedImage } = renderPane()

    await openTappedImage()
    expect(getShownImage()).toBe("/pics/tapped.png")

    await list(
      "/pics",
      ["a", "b", "c", "tapped"].map((name) =>
        image(`/pics/${name}.png`),
      ),
    )

    expect(getShownImage()).toBe("/pics/tapped.png")
    expect(getPane()).toMatchObject({
      currentIndex: 3,
      startImagePath: undefined,
    })
  })

  test("falls back to the index when the image is gone from the folder", async () => {
    const { getPane, list, openTappedImage } = renderPane()

    await openTappedImage()
    await list("/pics", [
      image("/pics/a.png"),
      image("/pics/b.png"),
    ])

    expect(getShownImage()).toBe("/pics/b.png")
    expect(getPane().startImagePath).toBeUndefined()
  })

  test("shows nothing when the image was the only one and is gone", async () => {
    const { getPane, list, openTappedImage } = renderPane()

    await openTappedImage()
    await list("/pics", [])

    expect(getShownImage()).toBeNull()
    expect(getPane().startImagePath).toBeUndefined()
  })

  test("does not carry the image into the folder loaded next", async () => {
    const { getPane, getWorkspace, openTappedImage } =
      renderPane()

    await openTappedImage()

    const [pics] = getWorkspace().queuedFolders

    await act(async () => {
      getWorkspace().addFoldersToQueue([
        { name: "next", path: "/next" },
      ])
    })
    await act(async () => {
      getWorkspace().removeFolder(pics.id)
    })

    expect(getPane().folderId).not.toBeNull()
    expect(getPane().startImagePath).toBeUndefined()
    expect(getShownImage()).toBeNull()
  })
})

// Both ways a window's columns are kept: the saved queue, and the one-time copy
// that "Restart to update" leaves for the next start.
describe("Pane saved before its folder is listed", () => {
  const sortedNames = ["a", "b", "c", "tapped"]

  // The resume store, with what was viewed in the folder on an earlier visit.
  const useResumeStore = () => {
    const lastIndexes = new Map([["/pics", 7]])

    window.api.getFolderLastIndex = async (folderPath) =>
      lastIndexes.get(folderPath) ?? null
    window.api.setFolderLastIndex = (folderPath, index) => {
      lastIndexes.set(folderPath, index)
    }

    return lastIndexes
  }

  const saveTappedImage = async (
    save: (
      workspace: WorkspaceContextValue,
    ) => Promise<unknown>,
  ) => {
    const { getWorkspace, openTappedImage, unmount } =
      renderPane()

    await openTappedImage()

    const folders = getWorkspace().queuedFolders

    await act(async () => {
      await save(getWorkspace())
    })
    unmount()

    return folders
  }

  const toSlot = (
    layout: SavedQueueLayout,
    folders: SavedQueue["folders"],
  ) =>
    normalizeSavedQueue(
      JSON.parse(JSON.stringify({ ...layout, folders })),
    )

  test("comes back from a saved queue on the same image", async () => {
    const lastIndexes = useResumeStore()
    const layouts: SavedQueueLayout[] = []

    window.api.queue = {
      ...originalApi.queue,
      save: async (layout) => {
        layouts.push(layout)

        return true
      },
    }

    const folders = await saveTappedImage((workspace) =>
      workspace.saveQueue(),
    )

    // The unsorted index is not this folder's resume point.
    expect(layouts[0].lastIndexByPath).toEqual({
      "/pics": 7,
    })

    window.api.queue = {
      ...originalApi.queue,
      load: async () => toSlot(layouts[0], folders),
    }

    const { getPane, getWorkspace, list } = renderPane()

    await act(async () => {
      getWorkspace().loadQueue()
    })
    expect(getShownImage()).toBe("/pics/tapped.png")

    await list(
      "/pics",
      sortedNames.map((name) => image(`/pics/${name}.png`)),
    )

    expect(getShownImage()).toBe("/pics/tapped.png")
    expect(getPane()).toMatchObject({
      currentIndex: 3,
      startImagePath: undefined,
    })
    expect(lastIndexes.get("/pics")).toBe(3)
  })

  test("comes back from a restart to update on the same image", async () => {
    useResumeStore()

    const layouts: SavedQueueLayout[] = []

    window.api.selfUpdate = {
      consumeRestore: async () => null,
      getReadyVersion: async () => "9.9.9",
      onReady: () => () => {},
      restartToUpdate: async (layout) => {
        layouts.push(layout)

        return true
      },
    }

    const folders = await saveTappedImage((workspace) =>
      workspace.restartToUpdate("/"),
    )

    window.api.selfUpdate = {
      ...window.api.selfUpdate,
      consumeRestore: async () =>
        toSlot(layouts[0], folders),
    }

    const { getPane, list } = renderPane()

    await act(async () => {})
    await list(
      "/pics",
      sortedNames.map((name) => image(`/pics/${name}.png`)),
    )

    expect(getShownImage()).toBe("/pics/tapped.png")
    expect(getPane().currentIndex).toBe(3)
  })

  test("records its place even when the index was already right", async () => {
    const lastIndexes = useResumeStore()
    const { list, openTappedImage } = renderPane()

    await openTappedImage()
    await list("/pics", [
      image("/pics/a.png"),
      image("/pics/tapped.png"),
    ])

    expect(lastIndexes.get("/pics")).toBe(1)
  })
})
