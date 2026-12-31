import { IconButton, Tooltip } from "@charcuterie/ui"
import { ChevronRight, Folder } from "lucide-react"
import {
  Fragment,
  memo,
  useCallback,
  useContext,
  useMemo,
} from "react"

import { isTargetRemoved } from "../../deleting/deleteItems"
import DeleteItemsContext from "../deleting/DeleteItemsContext"
import ArrowUpwardIcon from "../icons/ArrowUpwardIcon"
import DeleteForeverIcon from "../icons/DeleteForeverIcon"
import SortIcon from "../icons/SortIcon"
import SettingsContext from "../settings/SettingsContext"
import {
  getFolderSortOrder,
  isSortOrder,
} from "../settings/sortOrders"
import FileSystemContext from "./FileSystemContext"
import MultiSelectContext from "./MultiSelectContext"
import SortOrderPicker from "./SortOrderPicker"

const pathApi = window.api.path

// `SortOrderPicker`'s trigger is `w-full`, so the fixed width belongs to this
// wrapper, which also holds the leading `SortIcon`.
const sortPickerClassName =
  "flex w-[132px] flex-none items-center gap-1"

// Shared metrics for every breadcrumb rung so the trail doesn't shift between
// the current segment and the clickable ones. `min-w-[2rem]` + `text-center`
// give a real tap target even to a one-character root label (the POSIX `/`,
// which was ~1ch and near-impossible to hit); the padding lifts the rest toward
// this touch-first app's target size.
const breadcrumbSegmentClassName =
  "inline-flex min-w-[2rem] items-center justify-center gap-1 rounded-[5px] px-2 py-1 text-center"

// One rung of the ancestor trail: what to show, and where clicking it goes.
interface BreadcrumbSegment {
  label: string
  path: string
}

// Build the ancestor trail with the real path API (never hand-split — Windows
// drive roots like `G:\` are fiddly). Walk up via `dirname` until it stops
// shortening (the root is its own parent). Returns root → current order.
const buildBreadcrumbSegments = (
  filePath: string,
): BreadcrumbSegment[] => {
  const segments: BreadcrumbSegment[] = []

  let current = filePath

  // Bounded so a misbehaving `dirname` can never spin forever.
  for (let depth = 0; depth < 64; depth += 1) {
    segments.unshift({
      label:
        pathApi.basename(current) ||
        // Drive/POSIX root: basename is empty, so show the path with any
        // trailing separator stripped (`G:\` → `G:`, `/` → `/`).
        current.replace(/[\\/]+$/, "") ||
        current,
      path: current,
    })

    const parent = pathApi.dirname(current)

    if (parent === current) {
      break
    }

    current = parent
  }

  return segments
}

const DirectoryControls = () => {
  const {
    filePath,
    isRootFilePath,
    navigateUpFolderTree,
    setFilePath,
  } = useContext(FileSystemContext)

  const { setSortOrder, sortOrdersByFolder } =
    useContext(SettingsContext)

  const { isMultiSelectMode } = useContext(
    MultiSelectContext,
  )

  const sortOrder = getFolderSortOrder(
    sortOrdersByFolder,
    filePath,
  )

  // `isSortOrder` narrows `SortOrderPicker`'s raw string back to the union
  // without a cast — see the matching handler in `PaneGallery`.
  const changeFolderSortOrder = useCallback(
    (nextSortOrder: string) => {
      if (isSortOrder(nextSortOrder)) {
        setSortOrder(filePath, nextSortOrder)
      }
    },
    [filePath, setSortOrder],
  )

  const breadcrumbSegments = useMemo(
    () =>
      filePath ? buildBreadcrumbSegments(filePath) : [],
    [filePath],
  )

  const { requestDelete } = useContext(DeleteItemsContext)

  // Delete the folder this toolbar is showing, through the shared dialog. Only
  // a folder that is fully gone sends the browser up a level: after a Stop,
  // or a failure, the folder is still there, so the browser stays in it.
  const deleteFolder = useCallback(() => {
    requestDelete([{ filePath, isDirectory: true }]).then(
      (result) => {
        if (result && isTargetRemoved(result, filePath)) {
          navigateUpFolderTree()
        }
      },
    )
  }, [filePath, navigateUpFolderTree, requestDelete])

  return (
    <div className="flex items-center">
      {/* Was a bare `<div onClick>`: not focusable, not in the tab order, no
          accessible name, and unreachable by the Enter/Space every other
          control in this bar answers to. `IconButton` is a real `<button>` with
          `aria-label`. */}
      {!isRootFilePath && (
        <Tooltip label="Go up a directory">
          <IconButton
            appearance="ghost"
            intent="neutral"
            label="Go up a directory"
            onClick={navigateUpFolderTree}
            size="sm"
          >
            <ArrowUpwardIcon />
          </IconButton>
        </Tooltip>
      )}

      <div className="flex min-w-0 flex-auto flex-wrap items-center font-normal select-none">
        {breadcrumbSegments.map(
          ({ label, path }, index) => {
            const isCurrent =
              index === breadcrumbSegments.length - 1

            return (
              <Fragment key={path}>
                {index > 0 && (
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-content-muted"
                  />
                )}

                {isCurrent ? (
                  // The current folder ("you are here") — same metrics as a
                  // segment button so the trail doesn't shift, but not
                  // interactive.
                  <span
                    className={`${breadcrumbSegmentClassName} cursor-default font-semibold`}
                  >
                    <Folder
                      aria-hidden="true"
                      className="size-3.5 shrink-0"
                    />
                    {label}
                  </span>
                ) : (
                  // An ancestor rung — clickable to jump straight to that
                  // folder. Carry a persistent link affordance
                  // (`text-intent-accent-content`) so it *reads* as a link at
                  // rest, not just on hover; #11 had dropped it to `text-inherit`
                  // + a hover-only background, which left the ancestors looking
                  // like plain text even though they were still buttons.
                  <button
                    className={`${breadcrumbSegmentClassName} cursor-pointer border-0 bg-transparent text-intent-accent-content hover:bg-intent-neutral-surface-hover hover:underline`}
                    onClick={() => {
                      setFilePath(path)
                    }}
                    type="button"
                  >
                    <Folder
                      aria-hidden="true"
                      className="size-3.5 shrink-0"
                    />
                    {label}
                  </button>
                )}
              </Fragment>
            )
          },
        )}
      </div>

      {/* Sort-order picker. `Listbox`'s `selectedValue` is a seed rather than a
          controlled prop, so `OptionPicker` keys the listbox on the committed
          value — that is what makes drilling into a folder with a different
          stored order move the panel's checkmark, not just the label. */}
      <div className={sortPickerClassName}>
        <SortIcon />

        <SortOrderPicker
          onChange={changeFolderSortOrder}
          value={sortOrder}
        />
      </div>

      {/* The other bare `<div onClick>`, and the worse of the two: it deletes
          the current folder and had no name, no focus and no keyboard path at
          all. */}
      {!isMultiSelectMode && (
        <Tooltip label="Delete this folder">
          <IconButton
            appearance="ghost"
            intent="danger"
            label="Delete this folder"
            onClick={deleteFolder}
            size="sm"
          >
            <DeleteForeverIcon />
          </IconButton>
        </Tooltip>
      )}
    </div>
  )
}

const MemoizedDirectoryControls = memo(DirectoryControls)

export default MemoizedDirectoryControls
