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
