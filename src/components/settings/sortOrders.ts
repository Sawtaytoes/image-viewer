// The orderings the gallery + viewer offer. `name` is the long-standing
// natural-name sort (the default); `modifiedDesc` sorts newest-first by the
// file's modified time and unlocks the Windows-style date grouping;
// `fileCountDesc` puts the folders holding the most images first and leaves the
// images by name (see `useDirectoriesByFileCount`). Kept as a
// tiny standalone module so both the settings provider and the file-browser
// hooks can import the values without a circular dependency.
export type SortOrder =
  | "fileCountDesc"
  | "modifiedDesc"
  | "name"

// `folderPath → sortOrder`, holding ONLY the folders that differ from the
// default — see `sortOrdersByFolderStorageKey` below. A missing key therefore
// means "default", not "unknown folder", which is why every read goes through
// `getFolderSortOrder`.
export type SortOrdersByFolder = Record<string, SortOrder>

// A mapped type rather than a plain object annotation, so each property keeps
// its own literal type: `sortOrders.name` is `"name"`, not the whole union.
// Call sites like the sort-toggle label map depend on that.
const sortOrders: { readonly [Order in SortOrder]: Order } =
  {
    fileCountDesc: "fileCountDesc",
    modifiedDesc: "modifiedDesc",
    name: "name",
  }

// What a folder uses until the user changes it. Per-folder persistence and the
// separate image/folder defaults are a locked decision
// (`docs/decisions/2026-06-04-sort-persists-per-folder-images-and-folders-separate.md`).
const defaultSortOrder: SortOrder = sortOrders.name

// Persisted as a JSON map of `folderPath → sortOrder` so each directory
// remembers its own choice (see SettingsProvider). Only non-default entries are
// stored, so the default (Name) is implicit and the map stays small.
const sortOrdersByFolderStorageKey =
  "imageViewer.sortOrdersByFolder"

// A type predicate, so narrowing a value read back out of localStorage is the
// guard itself rather than a cast at the call site.
const isSortOrder = (value: string): value is SortOrder =>
  value === sortOrders.name ||
  value === sortOrders.modifiedDesc ||
  value === sortOrders.fileCountDesc

// The orders as `@charcuterie/ui` `Listbox` options — one array, so the
// file browser's picker and the in-pane gallery's are literally the same
// control with the same labels rather than two `Record<SortOrder, string>` maps
// that have to be kept in step by hand.
//
// `value` keeps its `SortOrder` literal type (`ListboxItem.value` is a
// `string`, and `SortOrder` is assignable to it), so adding another order to
// the union and forgetting this array is a type error at the annotation.
//
// `readonly`, which `ListboxProps` accepts (`options: readonly ListboxItem[]`)
// where the demoted `SelectProps` did not — the old mutable annotation existed
// only because a `readonly` array was rejected outright (TS4104) and the
// workarounds were a fresh array every render, defeating the `memo` on both
// call sites, or a cast.
const sortOrderOptions: readonly {
  label: string
  value: SortOrder
}[] = [
  { label: "Name", value: "name" },
  { label: "Newest", value: "modifiedDesc" },
  { label: "Most files", value: "fileCountDesc" },
]

// The order for a folder, falling back to the default when it has none stored
// (or when the path is unknown, e.g. the drive list at the root, where callers
// have no folder path at all).
const getFolderSortOrder = (
  sortOrdersByFolder: SortOrdersByFolder,
  folderPath: string | null,
): SortOrder =>
  (folderPath == null
    ? undefined
    : sortOrdersByFolder[folderPath]) ?? defaultSortOrder

export {
  defaultSortOrder,
  getFolderSortOrder,
  isSortOrder,
  sortOrderOptions,
  sortOrders,
  sortOrdersByFolderStorageKey,
}
