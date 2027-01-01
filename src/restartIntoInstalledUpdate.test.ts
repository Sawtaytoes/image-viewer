// @vitest-environment node
import type {
  ChildProcess,
  spawn,
} from "node:child_process"
import { EventEmitter } from "node:events"
import path from "node:path"
import { describe, expect, test, vi } from "vitest"

import restartIntoInstalledUpdate from "./restartIntoInstalledUpdate"

const createSpawn = (
  ...eventNames: ("error" | "exit" | "spawn")[]
) => {
  const updater = Object.assign(new EventEmitter(), {
    unref: vi.fn(),
  })

  const spawnProcess = vi.fn(() => {
    queueMicrotask(() => {
      for (const eventName of eventNames) {
        updater.emit(
          eventName,
          eventName === "error" ? new Error("ENOENT") : 1,
        )
      }
    })

    return updater as unknown as ChildProcess
  })

  return {
    spawnProcess: spawnProcess as unknown as typeof spawn,
    spy: spawnProcess,
    updater,
  }
}

const executablePath = path.resolve(
  "/apps/image_viewer/app-2.18.2/ImageViewer.exe",
)

describe("restartIntoInstalledUpdate", () => {
  test("asks Squirrel, beside the version folders, to start this app", async () => {
    const { spawnProcess, spy, updater } =
      createSpawn("spawn")

    await expect(
      restartIntoInstalledUpdate({
        executablePath,
        settleMs: 1,
        spawnProcess,
      }),
    ).resolves.toBe(true)

    expect(spy).toHaveBeenCalledWith(
      path.resolve("/apps/image_viewer/Update.exe"),
      ["--processStartAndWait", "ImageViewer.exe"],
      expect.objectContaining({ detached: true }),
    )
    expect(updater.unref).toHaveBeenCalled()
  })

  test("resolves to false when Squirrel ends at once, because it found nothing to start", async () => {
    const { spawnProcess } = createSpawn("spawn", "exit")

    await expect(
      restartIntoInstalledUpdate({
        executablePath,
        settleMs: 1,
        spawnProcess,
      }),
    ).resolves.toBe(false)
  })

  test("resolves to false when Squirrel cannot start, so the app stays open", async () => {
    const { spawnProcess } = createSpawn("error")

    await expect(
      restartIntoInstalledUpdate({
        executablePath,
        spawnProcess,
      }),
    ).resolves.toBe(false)
  })
})
