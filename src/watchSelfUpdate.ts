import {
  getIsNewerVersion,
  type SelfUpdate,
} from "@charcuterie/server/electron"

// How often this asks whether another copy of the app has installed an update.
// The updater's own checks are four hours apart.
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
// Image Viewer often runs as several processes, and the others get no event.
// Their updater finds out only at its next check, up to four hours later, so
// this looks at the installed versions on a timer, until an update is ready or
// the updater is off.
const watchSelfUpdate = ({
  autoUpdater,
  currentVersion,
  getInstalledVersions,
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
  currentVersion: string
  // Only the versions whose install has finished (`readInstalledVersions`).
  getInstalledVersions: () => readonly string[]
  onReady: (update: ReadyUpdate) => void
  pollIntervalMs?: number
  selfUpdate: Pick<SelfUpdate, "getState">
}) => {
  let isDone = false

  const report = (update: ReadyUpdate) => {
    if (!isDone) {
      isDone = true
      onReady(update)
    }
  }

  const findUpdateFromAnotherCopy = () => {
    const state = selfUpdate.getState()

    if (state.kind === "ready") {
      return state.version
    }

    // This copy is installing one itself: `update-downloaded` follows, and only
    // then can Electron restart into it.
    if (
      state.kind === "downloading" ||
      state.kind === "installing"
    ) {
      return null
    }

    return getInstalledVersions().reduce<string | null>(
      (newestVersion, version) =>
        getIsNewerVersion({
          currentVersion: newestVersion ?? currentVersion,
          version,
        })
          ? version
          : newestVersion,
      null,
    )
  }

  const timer = setInterval(() => {
    const { kind } = selfUpdate.getState()

    if (!isDone && kind !== "off" && kind !== "stopped") {
      const version = findUpdateFromAnotherCopy()

      if (version === null) {
        return
      }

      report({ isInstalledHere: false, version })
    }

    clearInterval(timer)
  }, pollIntervalMs)

  autoUpdater.on("update-downloaded", () => {
    const state = selfUpdate.getState()

    if (state.kind === "ready") {
      report({
        isInstalledHere: true,
        version: state.version,
      })
    }
  })
}

export default watchSelfUpdate
