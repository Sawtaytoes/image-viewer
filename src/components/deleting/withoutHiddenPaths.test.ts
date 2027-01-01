import { afterEach, describe, expect, test } from "vitest"

import withoutHiddenPaths from "./withoutHiddenPaths"

const originalPlatform = window.api.platform

afterEach(() => {
  window.api.platform = originalPlatform
})

const getVisiblePaths = (
  platform: typeof window.api.platform,
  paths: string[],
  hiddenPaths: string[],
) => {
  window.api.platform = platform

  return withoutHiddenPaths(
    paths.map((path) => ({ path })),
    new Set(hiddenPaths),
  ).map(({ path }) => path)
}

describe("withoutHiddenPaths", () => {
  test("hides a Windows folder however it is written, and what is inside it", () => {
    expect(
      getVisiblePaths(
        "win32",
        [
          "G:\\Pictures\\Cats",
          "G:\\Pictures\\Cats\\Kittens",
          "G:\\Pictures\\Cats and Dogs",
        ],
        ["g:/pictures/cats\\"],
      ),
    ).toEqual(["G:\\Pictures\\Cats and Dogs"])
  })

  test("hides the folders of a network share", () => {
    expect(
      getVisiblePaths(
        "win32",
        [
          "\\\\nas\\photos\\Cats\\One",
          "\\\\nas\\photos\\Dogs",
        ],
        ["\\\\NAS\\photos\\Cats"],
      ),
    ).toEqual(["\\\\nas\\photos\\Dogs"])
  })

  test("keeps names apart that differ only by case or a backslash on Linux", () => {
    expect(
      getVisiblePaths(
        "linux",
        ["/photos/Cats", "/photos/cats", "/photos\\cats"],
        ["/photos/cats"],
      ),
    ).toEqual(["/photos/Cats", "/photos\\cats"])
  })

  test("returns the same list when nothing in it is hidden", () => {
    const entries = [{ path: "/photos/Dogs" }]

    expect(
      withoutHiddenPaths(
        entries,
        new Set(["/photos/Cats"]),
      ),
    ).toBe(entries)
  })
})
