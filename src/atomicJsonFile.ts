import { randomUUID } from "node:crypto"
import fs from "node:fs"
import path from "node:path"

export type ReadJsonFileResult<Result> =
  | { status: "ok"; value: Result }
  | { status: "missing" }
  | { backupPath: string | null; status: "corrupt" }
  | { status: "error" }

const isFileNotFoundError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as NodeJS.ErrnoException).code === "ENOENT"

// ISO timestamps contain colons, which are illegal in Windows filenames.
const formatCorruptTimestamp = (timestampMs: number) =>
  new Date(timestampMs).toISOString().replace(/[:.]/g, "-")

const nextCorruptBackupPath = (
  filePath: string,
  timestampMs: number,
) => {
  const baseBackupPath = `${filePath}.corrupt-${formatCorruptTimestamp(timestampMs)}`

  if (!fs.existsSync(baseBackupPath)) {
    return baseBackupPath
  }

  return `${baseBackupPath}-${randomUUID()}`
}

const moveCorruptFileAside = (
  filePath: string,
  timestampMs: number,
): string | null => {
  const backupPath = nextCorruptBackupPath(
    filePath,
    timestampMs,
  )

  try {
    fs.renameSync(filePath, backupPath)

    return backupPath
  } catch {
    return null
  }
}

// On Windows, antivirus or the search indexer can briefly hold a file that was
// just written, and the rename then fails with EPERM, EACCES, or EBUSY. A few
// short retries ride that out without blocking the main process for long.
const RENAME_RETRY_DELAYS_MS = [20, 40, 80, 160]

const RETRYABLE_RENAME_ERROR_CODES = new Set([
  "EACCES",
  "EBUSY",
  "EPERM",
])

const isRetryableRenameError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  RETRYABLE_RENAME_ERROR_CODES.has(
    String((error as NodeJS.ErrnoException).code),
  )

const sleepSync = (delayMs: number) => {
  Atomics.wait(
    new Int32Array(new SharedArrayBuffer(4)),
    0,
    0,
    delayMs,
  )
}

const renameReplacingFile = (
  fromPath: string,
  toPath: string,
  platform: NodeJS.Platform,
) => {
  const retryDelaysMs =
    platform === "win32" ? RENAME_RETRY_DELAYS_MS : []

  for (const delayMs of retryDelaysMs) {
    try {
      fs.renameSync(fromPath, toPath)

      return
    } catch (error) {
      if (!isRetryableRenameError(error)) {
        throw error
      }
    }

    sleepSync(delayMs)
  }

  fs.renameSync(fromPath, toPath)
}

// Write JSON to a unique sibling temporary file, flush it to disk, close it,
// and rename it over the target. Keeping the temporary file in the same
// directory keeps the rename on one filesystem so a crash or power loss
// mid-write leaves either the previous complete file or the new one, never
// truncated JSON.
export const writeJsonFileAtomically = (
  filePath: string,
  value: unknown,
  {
    platform = process.platform,
  }: { platform?: NodeJS.Platform } = {},
) => {
  const serialized = JSON.stringify(value)

  if (serialized === undefined) {
    throw new TypeError(
      "Value cannot be serialized as JSON.",
    )
  }

  const temporaryFilePath = path.join(
    path.dirname(filePath),
    `${path.basename(filePath)}.${process.pid}.${randomUUID()}.tmp`,
  )

  let fileDescriptor: number | null = null

  try {
    fileDescriptor = fs.openSync(temporaryFilePath, "wx")
    fs.writeFileSync(fileDescriptor, serialized, "utf8")
    fs.fsyncSync(fileDescriptor)
    fs.closeSync(fileDescriptor)
    fileDescriptor = null

    renameReplacingFile(
      temporaryFilePath,
      filePath,
      platform,
    )
  } catch (error) {
    if (fileDescriptor !== null) {
      try {
        fs.closeSync(fileDescriptor)
      } catch {
        // Ignore close errors so the original write failure surfaces.
      }
    }

    try {
      fs.rmSync(temporaryFilePath, { force: true })
    } catch {
      // Ignore cleanup errors so the original write failure surfaces.
    }

    throw error
  }
}

// Read and validate a JSON file. Missing files and OS read errors leave the
// path untouched; corrupt JSON or an unrecognized shape is moved to a
// `.corrupt-<timestamp>` sibling so the contents are preserved instead of
// silently discarded or overwritten by the next save.
export const readJsonFile = <Result>({
  filePath,
  now = Date.now,
  parse,
}: {
  filePath: string
  now?: () => number
  parse: (raw: unknown) => Result | null
}): ReadJsonFileResult<Result> => {
  let rawText: string

  try {
    rawText = fs.readFileSync(filePath, "utf8")
  } catch (error) {
    if (isFileNotFoundError(error)) {
      return { status: "missing" }
    }

    return { status: "error" }
  }

  let value: Result | null = null

  try {
    value = parse(JSON.parse(rawText))
  } catch {
    // Invalid JSON or parser rejection; preserve the corrupt file below.
  }

  if (value !== null) {
    return { status: "ok", value }
  }

  const backupPath = moveCorruptFileAside(filePath, now())

  return { backupPath, status: "corrupt" }
}
