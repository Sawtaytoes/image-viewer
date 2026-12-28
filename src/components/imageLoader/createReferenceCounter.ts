import type { FilePathPayload } from "./imageLoaderActions"

// Counts who needs each image kept in memory: an open folder, or the full-screen
// viewer. `onLastRelease` runs when the last of them lets go.
//
// A plain `Map`, not a slice of the store. An open folder holds every image it
// lists, and each store action copies its slice and wakes every subscriber, so
// counting there froze the window on a folder of thousands of images, once on
// the way in and once on the way out.
//
// Retaining never starts a download; `updateImageVisibility` does that. So most
// paths in a large folder were never loaded, and `getIsLoaderHolding` lets their
// release skip the store too.
const createReferenceCounter = ({
  getIsLoaderHolding,
  onLastRelease,
}: {
  getIsLoaderHolding: (filePath: string) => boolean
  onLastRelease: (payload: FilePathPayload) => void
}) => {
  const counts = new Map<string, number>()

  return {
    release: ({ filePath }: FilePathPayload) => {
      const remainingCount = (counts.get(filePath) ?? 0) - 1

      if (remainingCount > 0) {
        counts.set(filePath, remainingCount)

        return
      }

      counts.delete(filePath)

      if (getIsLoaderHolding(filePath)) {
        onLastRelease({ filePath })
      }
    },
    retain: ({ filePath }: FilePathPayload) => {
      counts.set(filePath, (counts.get(filePath) ?? 0) + 1)
    },
  }
}

export default createReferenceCounter
