// The files and folders a list shows: everything but what is being deleted.
// Returns the same array when nothing is hidden, so memos keyed on it hold.
const withoutHiddenPaths = <
  EntryType extends { path: string },
>(
  entries: EntryType[],
  hiddenPaths: ReadonlySet<string>,
): EntryType[] =>
  entries.some(({ path }) => hiddenPaths.has(path))
    ? entries.filter(({ path }) => !hiddenPaths.has(path))
    : entries

export default withoutHiddenPaths
