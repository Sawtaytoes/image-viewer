const isCaseInsensitivePlatform = () =>
  window.api.platform === "win32" ||
  window.api.platform === "darwin"

// One spelling per file: Windows accepts either slash and any letter case, and
// a folder may come with or without its trailing separator.
const getPathKey = (path: string) => {
  const comparablePath = (
    window.api.platform === "win32"
      ? path.replaceAll("\\", "/")
      : path
  ).replace(/\/+$/, "")

  return isCaseInsensitivePlatform()
    ? comparablePath.toLowerCase()
    : comparablePath
}

// Whether a path is one of `paths`, or inside one of them.
export const createIsPathWithin = (
  paths: Iterable<string>,
) => {
  const pathKeys = new Set(
    // The root itself has an empty key, which would match everything.
    [...paths].map(getPathKey).filter(Boolean),
  )

  return (path: string) => {
    if (pathKeys.size === 0) {
      return false
    }

    let pathKey = getPathKey(path)

    while (pathKey) {
      if (pathKeys.has(pathKey)) {
        return true
      }

      pathKey = pathKey.slice(
        0,
        Math.max(0, pathKey.lastIndexOf("/")),
      )
    }

    return false
  }
}

// The files and folders a list shows: everything but what is being deleted and
// what is inside it. Returns the same array when nothing is hidden, so memos
// keyed on it hold.
const withoutHiddenPaths = <
  EntryType extends { path: string },
>(
  entries: EntryType[],
  hiddenPaths: ReadonlySet<string>,
): EntryType[] => {
  if (hiddenPaths.size === 0) {
    return entries
  }

  const getIsHidden = createIsPathWithin(hiddenPaths)

  const visibleEntries = entries.filter(
    ({ path }) => !getIsHidden(path),
  )

  return visibleEntries.length === entries.length
    ? entries
    : visibleEntries
}

export default withoutHiddenPaths
