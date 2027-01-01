import type { SelfUpdate } from "@charcuterie/server/electron"

// How often the updater is asked whether another copy of the app has installed
// the update. Each check it makes is four hours apart, so this only has to feel
// prompt after one ends.
const defaultPollIntervalMs = 30_000

export interface ReadyUpdate {
  // False when another copy of the app installed it: Electron then refuses
  // `quitAndInstall` (see `restartIntoInstalledUpdate`).
  isInstalledHere: boolean
  version: string
}

// Calls `onReady` once, when an update is installed and waits for a restart.
//
// Electron's `update-downloaded` covers the copy of the app that downloaded it.
// Image Viewer often runs as several processes, and the others get no event:
// their updater finds the version installed already and only its state changes.
// So this also reads the state on a timer, until an update is ready or the
// updater is off.
const watchSelfUpdate = ({
  autoUpdater,
  onReady,
  pollIntervalMs = defaultPollIntervalMs,
  selfUpdate,
}: {
  autoUpdater: {
    on: (
      eventName: "update-downloaded",
      listener: () => void,
    ) => unknown
  }
  onReady: (update: ReadyUpdate) => void
  pollIntervalMs?: number
  selfUpdate: Pick<SelfUpdate, "getState">
}) => {
  let isDone = false

  const report = (isInstalledHere: boolean) => {
    const state = selfUpdate.getState()

    if (!isDone && state.kind === "ready") {
      isDone = true
      onReady({ isInstalledHere, version: state.version })
    }
  }

  const timer = setInterval(() => {
    report(false)

    const { kind } = selfUpdate.getState()

    if (isDone || kind === "off" || kind === "stopped") {
      clearInterval(timer)
    }
  }, pollIntervalMs)

  autoUpdater.on("update-downloaded", () => {
    report(true)
  })
}

export default watchSelfUpdate
