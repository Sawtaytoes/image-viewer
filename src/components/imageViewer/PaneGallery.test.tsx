import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react"
import { Observable } from "rxjs"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"
import type { DirectoryEntry } from "../../types"
import useFolderListing from "../fileBrowser/useFolderListing"
import type { ImageLoaderContextValue } from "../imageLoader/ImageLoaderContext"
import ImageLoaderContext from "../imageLoader/ImageLoaderContext"
import type {
  ImageLoaderSelection,
  ImageLoaderState,
} from "../imageLoader/reducers"
import WorkspaceContext, {
  defaultWorkspaceContextValue,
} from "../workspace/WorkspaceContext"
import PaneGallery from "./PaneGallery"
import useLiveImageIndex from "./useLiveImageIndex"

// The setup stub's `getDriveRoots` is empty, so stand in a single drive for
// the all-drives root the gallery climbs to (see the drive-root climb test).
vi.mock("../fileBrowser/driveDirectories", () => ({
  default: [{ name: "MockDrive", path: "/" }],
}))

// The gallery captures `window.api.path` once, so mutating `.dirname` in a test
// is seen live; restore it afterwards.
const originalDirname = window.api.path.dirname

// useStateSelector subscribes here; emit a blob URL for any path so every
// thumbnail renders an <img> (and is findable by its alt text). The Proxy hands
// back the same fake URL for whatever filePath the selector reads — typed
// through its own generic rather than cast, so it really is the slice shape the
// store publishes.
const fakeLoaderState: ImageLoaderState = {
  // Indexed off `ImageLoaderState` rather than restating the slice's type, so
  // the fake follows the store if the reducer's shape ever changes.
  downloadedFiles: new Proxy<
    ImageLoaderState["downloadedFiles"]
  >({}, { get: () => "blob:fake" }),
  downloadPercentages: {},
  filePathsQueue: {},
  imageDomElements: {},
  priorityQueue: {},
  processingQueue: {},
  referenceCounts: {},
  standbyQueue: {},
}

// A real `Observable` rather than a duck-typed `{ subscribe }`: the context is
// typed now, and `CreateStateObservable` says what it returns.
const imageLoaderValue: ImageLoaderContextValue = {
  createStateObservable: <
    Selected extends ImageLoaderSelection,
  >(
    stateSelector: (state: ImageLoaderState) => Selected,
  ) =>
    new Observable<Selected>((subscriber) => {
      subscriber.next(stateSelector(fakeLoaderState))
    }),
  releaseImage: () => {},
  retainImage: () => {},
  updateImageVisibility: () => {},
}

const FOLDER_PATH = "/cats"

// `modifiedTime` is part of the bridge's `DirectoryEntry`, so the fixtures
// carry it now — 0 is what the preload reports for an entry it couldn't stat,
// and the default (name) sort these tests run under never reads it.
const catsListing: DirectoryEntry[] = [
  {
    fileName: "Kittens",
    filePath: "/cats/Kittens",
    isDirectory: true,
    isFile: false,
    modifiedTime: 0,
  },
  {
    fileName: "cat-01.bmp",
    filePath: "/cats/cat-01.bmp",
    isDirectory: false,
    isFile: true,
    modifiedTime: 0,
  },
  {
    fileName: "cat-02.bmp",
    filePath: "/cats/cat-02.bmp",
    isDirectory: false,
    isFile: true,
    modifiedTime: 0,
  },
]

const kittensListing: DirectoryEntry[] = [
  {
    fileName: "kitten-01.bmp",
    filePath: "/cats/Kittens/kitten-01.bmp",
    isDirectory: false,
    isFile: true,
    modifiedTime: 0,
  },
]

const renderGallery = () => {
  const onClose = vi.fn()
  const onOpenImage = vi.fn()
  const addFoldersToQueue = vi.fn()

  window.api.readDirectory = (directoryPath: string) =>
    Promise.resolve(
      directoryPath === "/cats/Kittens"
        ? kittensListing
        : catsListing,
    )

  render(
    <ImageLoaderContext.Provider value={imageLoaderValue}>
      <WorkspaceContext.Provider
        value={{
          ...defaultWorkspaceContextValue,
          addFoldersToQueue,
        }}
      >
        <PaneGallery
          folderPath={FOLDER_PATH}
          onClose={onClose}
          onOpenImage={onOpenImage}
        />
      </WorkspaceContext.Provider>
    </ImageLoaderContext.Provider>,
  )

  return { addFoldersToQueue, onClose, onOpenImage }
}

describe("PaneGallery (in-pane gallery)", () => {
  afterEach(() => {
    window.api.readDirectory = () => Promise.resolve([])
    window.api.path.dirname = originalDirname
  })

  test("opens the tapped image in this column at its index", async () => {
    const { onOpenImage } = renderGallery()

    // The second image tile (index 1 within the folder's image listing).
    const secondImage =
      await screen.findByAltText("cat-02.bmp")

    fireEvent.click(secondImage)

    expect(onOpenImage).toHaveBeenCalledWith(
      FOLDER_PATH,
      1,
      "/cats/cat-02.bmp",
    )
  })

  test("drills into a subfolder when its tile is tapped", async () => {
    renderGallery()

    // Wait for the cats listing, then drill into the subfolder; the subfolder's
    // image appearing (and the cats' images being gone) confirms the listing was
    // replaced rather than left stale during the read.
    await screen.findByAltText("cat-01.bmp")

    fireEvent.click(screen.getByText("Kittens"))

    await screen.findByAltText("kitten-01.bmp")

    expect(
      screen.queryByAltText("cat-01.bmp"),
    ).not.toBeInTheDocument()
  })

  test("climbs past the drive root to the all-drives list instead of locking to the drive", async () => {
    // POSIX `dirname` where a drive root ("/") is its own parent — the case that
    // used to disable the up button and strand a queued gallery on one drive.
    window.api.path.dirname = (targetPath: string) => {
      const trimmed = targetPath.replace(/\/+$/, "")
      const index = trimmed.lastIndexOf("/")

      return index <= 0 ? "/" : trimmed.slice(0, index)
    }

    window.api.readDirectory = (directoryPath: string) =>
      Promise.resolve(
        directoryPath === "/cats" ? catsListing : [],
      )

    render(
      <ImageLoaderContext.Provider value={imageLoaderValue}>
        <WorkspaceContext.Provider
          value={defaultWorkspaceContextValue}
        >
          <PaneGallery
            folderPath="/cats"
            onClose={vi.fn()}
            onOpenImage={vi.fn()}
          />
        </WorkspaceContext.Provider>
      </ImageLoaderContext.Provider>,
    )

    await screen.findByAltText("cat-01.bmp")

    // /cats -> /
    fireEvent.click(
      screen.getByRole("button", {
        name: "Go up a directory",
      }),
    )

    // At the drive root the up control MUST stay enabled — the fix. Before it,
    // `dirname("/") === "/"` made `hasParentFolder` false and disabled it here.
    expect(
      screen.getByRole("button", {
        name: "Go up a directory",
      }),
    ).toBeEnabled()

    // / -> "" (all-drives root): the drive tile shows and up is now disabled.
    fireEvent.click(
      screen.getByRole("button", {
        name: "Go up a directory",
      }),
    )

    expect(
      await screen.findByText("MockDrive"),
    ).toBeInTheDocument()

    expect(
      screen.getByRole("button", {
        name: "Go up a directory",
      }),
    ).toBeDisabled()
  })

  test("leaves the gallery via the close control", async () => {
    const { onClose } = renderGallery()

    // By role, not by `title`: the close control is an `IconButton` inside a
    // `Tooltip` now, so the name lives in `aria-label` and the native `title`
    // that used to carry it is gone. Querying the role is also the stronger
    // assertion — `findByTitle` matched a `<div>` just as happily.
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Close gallery",
      }),
    )

    expect(onClose).toHaveBeenCalled()
  })
})

test("gallery selection uses the pane's live snapshot while a change read is delayed", async () => {
  const originalRead = window.api.readDirectory
  const originalWatch = window.api.watchDirectory
  const oldEntries = catsListing.filter(
    (entry) => entry.isFile,
  )
  const newEntry: DirectoryEntry = {
    fileName: "cat-03.bmp",
    filePath: "/cats/cat-03.bmp",
    isDirectory: false,
    isFile: true,
    modifiedTime: 0,
  }
  let resolveRead:
    | ((entries: DirectoryEntry[]) => void)
    | undefined
  let notify: (() => void) | undefined
  const read = vi
    .fn<Window["api"]["readDirectory"]>()
    .mockResolvedValueOnce(oldEntries)
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRead = resolve
        }),
    )
  window.api.readDirectory = read
  window.api.watchDirectory = (_path, onChange) => {
    notify = onChange
    return () => {}
  }
  try {
    const hook = renderHook(
      ({ index }) => {
        const listing = useFolderListing(FOLDER_PATH, {
          isWatchingForChanges: true,
        })
        const currentIndex = useLiveImageIndex(
          FOLDER_PATH,
          listing.imageFiles,
          index,
          vi.fn(),
        )
        return { listing, currentIndex }
      },
      { initialProps: { index: 0 } },
    )
    await waitFor(() =>
      expect(
        hook.result.current.listing.imageFiles,
      ).toHaveLength(2),
    )
    const onOpenImage = vi.fn(
      (_folder: string, index: number) =>
        hook.rerender({ index }),
    )
    const gallery = (
      listing: typeof hook.result.current.listing,
    ) => (
      <ImageLoaderContext.Provider value={imageLoaderValue}>
        <PaneGallery
          folderPath={FOLDER_PATH}
          folderListing={listing}
          onClose={vi.fn()}
          onOpenImage={onOpenImage}
        />
      </ImageLoaderContext.Provider>
    )
    const view = render(
      gallery(hook.result.current.listing),
    )
    expect(read).toHaveBeenCalledTimes(1)
    act(() => {
      notify?.()
    })
    expect(read).toHaveBeenCalledTimes(2)
    expect(
      screen.queryByAltText("cat-03.bmp"),
    ).not.toBeInTheDocument()
    await act(async () => {
      resolveRead?.([...oldEntries, newEntry])
    })
    view.rerender(gallery(hook.result.current.listing))
    fireEvent.click(
      await screen.findByAltText("cat-03.bmp"),
    )
    expect(onOpenImage).toHaveBeenCalledWith(
      FOLDER_PATH,
      2,
      "/cats/cat-03.bmp",
    )
    expect(
      hook.result.current.listing.imageFiles[
        hook.result.current.currentIndex
      ]?.path,
    ).toBe(newEntry.filePath)
    expect(read).toHaveBeenCalledTimes(2)
    view.unmount()
    hook.unmount()
  } finally {
    window.api.readDirectory = originalRead
    window.api.watchDirectory = originalWatch
  }
})
