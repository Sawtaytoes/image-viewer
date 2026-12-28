import { expect, type Page, test } from "@playwright/test"

// A folder sorted by date on a slow drive. The browser bridge is mutable, so the
// fixture hands over the names and holds the dates until the test releases them.
const openSlowFolder = async (page: Page) => {
  await page.addInitScript(() => {
    window.localStorage.setItem(
      "imageViewer.sortOrdersByFolder",
      JSON.stringify({ "/Cats": "modifiedDesc" }),
    )
  })
  await page.goto("/?filePath=%2F")
  await page.evaluate(() => {
    const { readDirectory } = window.api

    window.api.readDirectory = async (path, options) => {
      const entries = await readDirectory(path, options)

      if (path !== "/Cats" || !options?.isInitialRead) {
        return entries
      }

      options.onNamesRead?.(
        entries.map((entry) => ({
          ...entry,
          modifiedTime: 0,
        })),
      )
      await new Promise((resolve) => {
        window.addEventListener("test:dates", resolve, {
          once: true,
        })
      })

      // Newest last by name, so the date order is the reverse of the name order.
      return entries
        .sort((left, right) =>
          left.fileName.localeCompare(right.fileName),
        )
        .map((entry, index) => ({
          ...entry,
          modifiedTime: Date.UTC(2020, 0, 1 + index),
        }))
    }
  })
  await page.getByRole("button", { name: "Cats" }).click()
}

const releaseDates = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new Event("test:dates"))
  })

test("a slow folder sorted by date shows its images before their dates", async ({
  page,
}, testInfo) => {
  await openSlowFolder(page)

  const images = page.locator("button[aria-label$='.bmp']")

  await expect(
    page.getByText("Sorting by date…"),
  ).toBeVisible()
  await expect(images.first()).toHaveAttribute(
    "aria-label",
    "cats-01.bmp",
  )
  await expect(images.first().locator("img")).toBeVisible()
  await testInfo.attach("Names first", {
    body: await page.screenshot({
      path: `__screenshots__/names-first-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })

  await releaseDates(page)

  await expect(
    page.getByText("Sorting by date…"),
  ).toBeHidden()
  await expect(
    page.getByText("A long time ago"),
  ).toBeVisible()
  await expect(images.first()).not.toHaveAttribute(
    "aria-label",
    "cats-01.bmp",
  )
  await testInfo.attach("Sorted by date", {
    body: await page.screenshot({
      path: `__screenshots__/sorted-by-date-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })
})
