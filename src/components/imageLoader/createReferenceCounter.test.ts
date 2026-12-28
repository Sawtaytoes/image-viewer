import {
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import createReferenceCounter from "./createReferenceCounter"

describe("createReferenceCounter", () => {
  const filePath = "/photos/a.png"
  const loadedPaths = new Set<string>()
  const onLastRelease = vi.fn()

  let counter: ReturnType<typeof createReferenceCounter>

  beforeEach(() => {
    loadedPaths.clear()
    loadedPaths.add(filePath)
    onLastRelease.mockClear()
    counter = createReferenceCounter({
      getIsLoaderHolding: (path) => loadedPaths.has(path),
      onLastRelease,
    })
  })

  test("keeps the image while holders remain and evicts it once, on the final release", () => {
    counter.retain({ filePath })
    counter.retain({ filePath })

    counter.release({ filePath })
    expect(onLastRelease).not.toHaveBeenCalled()

    counter.release({ filePath })
    expect(onLastRelease).toHaveBeenCalledExactlyOnceWith({
      filePath,
    })
  })

  test("scopes counts per path", () => {
    const otherFilePath = "/photos/b.png"

    loadedPaths.add(otherFilePath)
    counter.retain({ filePath })
    counter.retain({ filePath: otherFilePath })

    counter.release({ filePath })

    expect(onLastRelease).toHaveBeenCalledExactlyOnceWith({
      filePath,
    })
  })

  test("has nothing to evict for an image that never loaded", () => {
    loadedPaths.clear()
    counter.retain({ filePath })
    counter.release({ filePath })

    expect(onLastRelease).not.toHaveBeenCalled()
  })
})
