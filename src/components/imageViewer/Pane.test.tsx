import { act, render, screen } from "@testing-library/react"
import { useContext } from "react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type { DirectoryEntry } from "../../types"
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

const originalReadDirectory = window.api.readDirectory

afterEach(() => {
  window.api.readDirectory = originalReadDirectory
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

  render(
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
