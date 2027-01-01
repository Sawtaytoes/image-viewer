import { spawn } from "node:child_process"
import path from "node:path"

// Starts the newest version Squirrel has installed, for an update that another
// copy of this app installed. Electron's `quitAndInstall` refuses those: it
// restarts only into an update its own process downloaded. This runs the same
// command it would: `Update.exe`, beside the `app-<version>` folders, starts the
// newest one. Resolves to whether that command started, so the caller quits only
// when something will take its place.
const restartIntoInstalledUpdate = ({
  executablePath = process.execPath,
  spawnProcess = spawn,
}: {
  executablePath?: string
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
    updater.once("spawn", () => {
      updater.unref()
      resolve(true)
    })
  })

export default restartIntoInstalledUpdate
