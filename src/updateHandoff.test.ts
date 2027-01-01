// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest"

// The moment between starting `Update.exe` and quitting for it, in a copy of
// the app whose update another copy installed. `main.ts` runs with a fake
// Electron; the test decides when and how `Update.exe` answers.

type IpcHandler = (...args: unknown[]) => unknown

const fakes = vi.hoisted(() => ({
  answerUpdater: (_isWaiting: boolean) => {},
  handlers: new Map<string, IpcHandler>(),
  quit: vi.fn(),
  startUpdater: vi.fn(),
  trashItem: vi.fn(async () => {}),
}))

vi.mock("electron", () => {
  class BrowserWindow {
    static fromWebContents = () => null
    static getAllWindows = () => []
    loadFile = async () => {}
    loadURL = async () => {}
    on = () => {}
    once = () => {}
    webContents = {
      on: () => {},
      once: () => {},
      send: () => {},
      setWindowOpenHandler: () => {},
    }
  }

  return {
    app: {
      getPath: () => "/tmp/image-viewer-handoff-test",
      getVersion: () => "1.0.0",
      isPackaged: true,
      on: () => {},
      quit: fakes.quit,
      setPath: () => {},
      whenReady: () => Promise.resolve(),
    },
    autoUpdater: { on: () => {} },
    BrowserWindow,
    ipcMain: {
      handle: (channel: string, handler: IpcHandler) => {
        fakes.handlers.set(channel, handler)
      },
      on: () => {},
    },
    nativeTheme: {
      on: () => {},
      shouldUseDarkColors: false,
    },
    screen: {
      getPrimaryDisplay: () => ({
        workAreaSize: { height: 800, width: 1000 },
      }),
    },
    shell: { trashItem: fakes.trashItem },
    utilityProcess: {},
  }
})

vi.mock("electron-squirrel-startup", () => ({
  default: false,
}))

vi.mock("@charcuterie/server/electron", () => ({
  readInstalledVersions: () => [],
  startSelfUpdate: () => ({}),
}))

vi.mock("./watchSelfUpdate", () => ({
  default: ({
    onReady,
  }: {
    onReady: (update: {
      isInstalledHere: boolean
      version: string
    }) => void
  }) => {
    onReady({ isInstalledHere: false, version: "9.9.9" })
  },
}))

vi.mock("./restartIntoInstalledUpdate", () => ({
  default: () => {
    fakes.startUpdater()

    return new Promise<boolean>((resolve) => {
      fakes.answerUpdater = resolve
    })
  },
}))

const invoke = async (
  channel: string,
  ...args: unknown[]
) =>
  fakes.handlers.get(channel)?.(
    {
      sender: {
        isDestroyed: () => false,
        on: () => {},
        once: () => {},
        removeListener: () => {},
        send: () => {},
      },
    },
    ...args,
  )

const startDelete = () =>
  invoke("delete:start", {
    jobId: "job-1",
    targets: [
      { filePath: "/photos/one.jpg", isDirectory: false },
    ],
  })

beforeEach(async () => {
  vi.clearAllMocks()
  fakes.handlers.clear()
  Object.defineProperty(process, "resourcesPath", {
    configurable: true,
    value: "/tmp/image-viewer-handoff-test",
  })
  // Electron Forge's Vite plugin defines this one in a build.
  vi.stubGlobal(
    "MAIN_WINDOW_VITE_DEV_SERVER_URL",
    "http://localhost",
  )
  vi.resetModules()
  await import("./main")
  await vi.waitFor(async () => {
    expect(await invoke("selfUpdate:getReadyVersion")).toBe(
      "9.9.9",
    )
  })
})

test("no delete begins, and no second updater starts, while the app is about to quit for an update", async () => {
  const restart = invoke("selfUpdate:restartToUpdate")

  await expect(startDelete()).rejects.toThrow(
    "restarting to update",
  )
  expect(fakes.trashItem).not.toHaveBeenCalled()
  await expect(
    invoke("selfUpdate:restartToUpdate"),
  ).resolves.toBe(false)
  expect(fakes.startUpdater).toHaveBeenCalledTimes(1)

  fakes.answerUpdater(true)
  await expect(restart).resolves.toBe(true)
  expect(fakes.quit).toHaveBeenCalledTimes(1)
})

test("deletes work again when the updater fails and the app stays open", async () => {
  const restart = invoke("selfUpdate:restartToUpdate")

  fakes.answerUpdater(false)
  await expect(restart).resolves.toBe(false)
  expect(fakes.quit).not.toHaveBeenCalled()

  await startDelete()
  expect(fakes.trashItem).toHaveBeenCalledTimes(1)
})
