import { expect, test } from "@playwright/test"

test("a delete runs in the title bar while the app stays usable, and can be stopped there", async ({
  page,
}, testInfo) => {
  await page.goto(
    "/?filePath=%2FCats&fakeDeleteDelayMs=400&fakeTrashUnavailable=1",
  )
  // The dev server compiles the app on its first page load.
  await expect(
    page.locator("button[data-tap-surface]").first(),
  ).toBeVisible({ timeout: 30_000 })

  await page
    .getByRole("button", { name: "Delete this folder" })
    .click()
  await page
    .getByRole("button", { exact: true, name: "Yes" })
    .click()

  // The dialog is gone, and so is the folder, one level up.
  const tiles = page.locator("button[data-tap-surface]")

  await expect(page.getByRole("dialog")).toBeHidden()
  await expect(tiles.first()).toContainText("Abstract")
  await expect(
    tiles.filter({ hasText: "Cats" }),
  ).toHaveCount(0)
  await expect(
    page.getByText("Deleting “Cats”"),
  ).toBeVisible()

  // Another folder opens while the delete goes on.
  await tiles.filter({ hasText: "Dogs" }).click()
  await expect(
    page.locator("button[aria-label$='.bmp'] img").first(),
  ).toBeVisible()
  await testInfo.attach("Deleting in the background", {
    body: await page.screenshot({
      path: `__screenshots__/background-delete-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })

  await page
    .getByRole("button", { name: "Stop deleting" })
    .click()

  const report = page.getByRole("button", {
    name: /Delete stopped/,
  })

  await expect(report).toBeVisible()
  await testInfo.attach("Stopped", {
    body: await page.screenshot({
      path: `__screenshots__/background-delete-stopped-${testInfo.project.name}.png`,
    }),
    contentType: "image/png",
  })

  // What is left of the folder is back in its list.
  await page
    .getByRole("button", { name: "Go up a directory" })
    .click()
  await expect(
    tiles.filter({ hasText: "Cats" }),
  ).toHaveCount(1)

  await report.click()
  await expect(
    page.getByRole("dialog", { name: /Delete stopped/ }),
  ).toBeVisible()
})

test("Stop stays in reach when the title bar also shows the queue actions", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const folders = [
      { id: "dogs", name: "Dogs", path: "/Dogs" },
    ]

    localStorage.setItem(
      "imageViewer.browser.queue",
      JSON.stringify(folders),
    )
    localStorage.setItem(
      "imageViewer.browser.savedQueue",
      JSON.stringify({
        activePaneIndex: null,
        folders,
        lastIndexByPath: {},
        panes: [],
      }),
    )
  })
  await page.goto(
    "/?filePath=%2FCats&fakeDeleteDelayMs=400&fakeTrashUnavailable=1",
  )
  await expect(
    page.locator("button[data-tap-surface]").first(),
  ).toBeVisible({ timeout: 30_000 })
  await expect(
    page.getByRole("button", { name: "Load queue" }),
  ).toBeAttached()

  await page
    .getByRole("button", { name: "Delete this folder" })
    .click()
  await page
    .getByRole("button", { exact: true, name: "Yes" })
    .click()

  // A click fails when another button covers this one.
  await page
    .getByRole("button", { name: "Stop deleting" })
    .click({ timeout: 5000 })
  await expect(
    page.getByRole("button", { name: /Delete stopped/ }),
  ).toBeVisible()
})

test("a folder found by a search comes back when its delete fails", async ({
  page,
}) => {
  await page.goto("/?filePath=%2F")

  const tiles = page.locator("button[data-tap-surface]")

  await expect(tiles.first()).toBeVisible({
    timeout: 30_000,
  })
  await page.evaluate(() => {
    window.api.deleteItems.start = ({ targets }) =>
      Promise.resolve({
        isStopped: false,
        items: targets.map(({ filePath, isDirectory }) => ({
          entriesRemoved: 0,
          entriesTotal: null,
          errorMessage: "Refused",
          filePath,
          isDirectory,
          name: window.api.path.basename(filePath),
          outcome: "failed" as const,
          trashErrorMessage: null,
        })),
      })
  })
  await page
    .getByPlaceholder(/Search folders/)
    .fill("Mountains")

  const mountains = tiles.filter({ hasText: "Mountains" })

  await expect(mountains.locator("img")).toBeVisible()

  // A long press selects the folder.
  await mountains.hover()
  await page.mouse.down()
  await expect(
    page.getByRole("button", { name: "Delete selected" }),
  ).toBeVisible()
  await page.mouse.up()
  await page
    .getByRole("button", { name: "Delete selected" })
    .click()
  await page
    .getByRole("button", { exact: true, name: "Yes" })
    .click()

  await expect(
    page.getByRole("button", { name: /Could not delete/ }),
  ).toBeVisible()
  await expect(mountains).toHaveCount(1)
})
