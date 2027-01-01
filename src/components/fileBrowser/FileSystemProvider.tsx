import {
  memo,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import DeleteItemsContext from "../deleting/DeleteItemsContext"
import withoutHiddenPaths from "../deleting/withoutHiddenPaths"
import SettingsContext from "../settings/SettingsContext"
import {
  getFolderSortOrder,
  sortOrders,
} from "../settings/sortOrders"
import WorkspaceContext from "../workspace/WorkspaceContext"
// The drive list surfaced at the root (empty filePath), shared with the
// in-viewer `PaneGallery` so both climb to the same all-drives view.
import driveDirectories from "./driveDirectories"
import FileSystemContext, {
  type FileSystemContextValue,
} from "./FileSystemContext"
import useDirectoriesByFileCount from "./useDirectoriesByFileCount"
import useFolderListing from "./useFolderListing"

// All Node/Electron access goes through the preload bridge. See
// docs/research/0002-electron-security-model.md.
const pathApi = window.api.path

// Resolved in the main process from the launch path or the configured default
// directory (IMAGE_VIEWER_DEFAULT_DIRECTORY). Empty string ⇒ show the drive list.
const filePathArg = window.api.cliFilePath

const initialFilePath =
  new URLSearchParams(window.location.search).get(
    "filePath",
  ) ||
  (filePathArg &&
    pathApi.resolve(
      window.api.statPath(filePathArg).isDirectory
        ? filePathArg
        : pathApi.dirname(filePathArg),
    )) ||
  ""

interface FileSystemProviderProps {
  children: ReactNode
}

const FileSystemProvider = ({
  children,
}: FileSystemProviderProps) => {
  const [filePath, setFilePath] = useState(initialFilePath)

  useEffect(() => {
    const urlSearchParams = new URLSearchParams(
      window.location.search,
    )

    urlSearchParams.set("filePath", filePath)

    window.history.replaceState(
      null,
      "",
      `?${urlSearchParams}`,
    )
  }, [filePath])

  const isRootFilePath = useMemo(
    () => !filePath || Object.is(filePath, pathApi.sep),
    [filePath],
  )

  const navigateUpFolderTree = useCallback(() => {
    if (isRootFilePath) {
      return
    }

    const nextFilePath = pathApi.resolve(
      pathApi.join(filePath, ".."),
    )

    if (filePath === nextFilePath) {
      setFilePath("")
    } else {
      setFilePath(nextFilePath)
    }
  }, [filePath, isRootFilePath])

  // While multi-pane viewer columns cover the browser, each pane owns its own
  // live listing; pause the hidden browser folder's watcher and 3-second poll
  // so it does not compete with image reads, and reconcile once on return.
  // Keep watching when `panes` is empty (both in the browser and in the legacy
  // single-image overlay, which reads `FileSystemContext.imageFiles`).
  const { panes } = useContext(WorkspaceContext)

  const { sortOrdersByFolder } = useContext(SettingsContext)

  const {
    addedPaths,
    directories: listedDirectories,
    imageFiles: listedImageFiles,
    isAwaitingDates,
    isLoading,
  } = useFolderListing(filePath, {
    isShowingNamesFirst: true,
    isPaused: panes.length > 0,
    isWatchingForChanges: true,
  })

  // What is being deleted is gone from the lists from the moment the user says
  // "Yes", while the delete runs in the background.
  const { hiddenPaths } = useContext(DeleteItemsContext)

  const visibleDirectories = useMemo(
    () =>
      withoutHiddenPaths(listedDirectories, hiddenPaths),
    [hiddenPaths, listedDirectories],
  )

  const imageFiles = useMemo(
    () => withoutHiddenPaths(listedImageFiles, hiddenPaths),
    [hiddenPaths, listedImageFiles],
  )

  // Never at the root: counting there would walk every whole drive.
  const {
    directories: orderedDirectories,
    isCountingFiles,
  } = useDirectoriesByFileCount(visibleDirectories, {
    isEnabled:
      Boolean(filePath) &&
      getFolderSortOrder(sortOrdersByFolder, filePath) ===
        sortOrders.fileCountDesc,
    isPaused: panes.length > 0,
  })

  // At the root there is no folder to list, so surface the drives instead.
  const directories = filePath
    ? orderedDirectories
    : driveDirectories

  const filePathProviderValue =
    useMemo<FileSystemContextValue>(
      () => ({
        addedPaths,
        directories,
        filePath,
        imageFiles,
        isAwaitingDates,
        isCountingFiles,
        isLoading,
        isRootFilePath,
        navigateUpFolderTree,
        setFilePath,
      }),
      [
        addedPaths,
        directories,
        filePath,
        imageFiles,
        isAwaitingDates,
        isCountingFiles,
        isLoading,
        isRootFilePath,
        navigateUpFolderTree,
      ],
    )

  return (
    <FileSystemContext.Provider
      value={filePathProviderValue}
    >
      {children}
    </FileSystemContext.Provider>
  )
}

const MemoizedFileSystemProvider = memo(FileSystemProvider)

export default MemoizedFileSystemProvider
