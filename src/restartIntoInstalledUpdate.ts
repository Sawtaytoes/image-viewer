import { spawn } from "node:child_process"
import path from "node:path"

// Starts the newest version Squirrel has installed, for an update that another
// copy of this app installed. Electron's `quitAndInstall` refuses those: it
// restarts only into an update its own process downloaded. This runs the same
// command it would: `Update.exe`, beside the `app-<version>` folders, starts the
// newest one.
//
// `Update.exe` finds the version to start first, and then waits for this process
// to end. If it cannot find one it ends at once, so an `Update.exe` that is still
// running after a moment is waiting for the app to quit. Resolves to whether it
// is, so the caller quits only when something will take its place.
const defaultSettleMs = 2000

const restartIntoInstalledUpdate = ({
  executablePath = process.execPath,
  settleMs = defaultSettleMs,
  spawnProcess = spawn,
}: {
  executablePath?: string
  settleMs?: number
  spawnProcess?: typeof spawn
} = {}): Promise<boolean> =>
  new Promise((resolve) => {
    const updater = spawnProcess(
      path.resolve(
        path.dirname(executablePath),
        "..",
        "Update.exe",
      ),
      [
        "--processStartAndWait",
        path.basename(executablePath),
      ],
      {
        detached: true,
        stdio: "ignore",
        windowsHide: true,
      },
    )

    updater.once("error", () => {
      resolve(false)
    })
    updater.once("exit", () => {
      resolve(false)
    })
    updater.once("spawn", () => {
      updater.unref()

      setTimeout(() => {
        resolve(true)
      }, settleMs)
    })
  })

export default restartIntoInstalledUpdate
