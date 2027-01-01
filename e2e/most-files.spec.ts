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
  await page.goto("/?filePath=%2F")

  const tiles = page.locator("button[data-tap-surface]")

  await expect(tiles.first()).toContainText("Abstract")
  await holdCounts(page)
  await page
    .getByRole("button", { name: "Sort order" })
    .click()
  await page
    .getByRole("option", { name: "Most files" })
    .click()

  await expect(
    page.getByText("Counting files…"),
  ).toBeVisible()
  await expect(tiles.first()).toContainText("Abstract")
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
  await expect(tiles.first()).not.toContainText("Abstract")
  await testInfo.attach("Most files first", {
    body: await page.screenshot({
      path: `__screenshots__/most-files-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })
})
