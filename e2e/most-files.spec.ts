import { expect, type Page, test } from "@playwright/test"

// Folder counts on a slow drive: every count waits until the test releases it.
const holdCounts = (page: Page) =>
  page.evaluate(() => {
    const { countFolderImages } = window.api

    const released = new Promise((resolve) => {
      window.addEventListener("test:counts", resolve, {
        once: true,
      })
    })

    window.api.countFolderImages = async (...args) => {
      await released

      return countFolderImages(...args)
    }
  })

test("folders sort by most files once they are counted, and show before that", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "imageViewer.sortOrdersByFolder",
      JSON.stringify({ "/": "fileCountDesc" }),
    )
  })
  // Start inside a folder, so the tiles one level up are not counted yet.
  await page.goto("/?filePath=%2FCats")

  const tiles = page.locator("button[data-tap-surface]")

  // The dev server compiles the app on its first page load.
  await expect(tiles.first()).toBeVisible({
    timeout: 30_000,
  })
  await holdCounts(page)
  await page
    .getByRole("button", { name: "Go up a directory" })
    .click()

  await expect(
    page.getByText("Counting files…"),
  ).toBeVisible()
  // By name: Abstract, Cats, Dogs, Landscapes.
  await expect(tiles.nth(2)).toContainText("Dogs")
  await testInfo.attach("Counting files", {
    body: await page.screenshot({
      path: `__screenshots__/counting-files-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })

  await page.evaluate(() => {
    window.dispatchEvent(new Event("test:counts"))
  })

  await expect(
    page.getByText("Counting files…"),
  ).toBeHidden()
  // Landscapes holds 12 images with its subfolder, and Dogs holds 9.
  await expect(tiles.nth(2)).toContainText("Landscapes")
  await testInfo.attach("Most files first", {
    body: await page.screenshot({
      path: `__screenshots__/most-files-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })
})
