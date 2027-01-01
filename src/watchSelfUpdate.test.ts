// @vitest-environment node

import { EventEmitter } from "node:events"
import type { SelfUpdateState } from "@charcuterie/server/electron"
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import watchSelfUpdate from "./watchSelfUpdate"

const startWatching = () => {
  const autoUpdater = new EventEmitter()
  const onReady = vi.fn()

  let state: SelfUpdateState = { kind: "idle" }

  watchSelfUpdate({
    autoUpdater,
    onReady,
    pollIntervalMs: 1000,
    selfUpdate: { getState: () => state },
  })

  return {
    autoUpdater,
    onReady,
    setState: (nextState: SelfUpdateState) => {
      state = nextState
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe("watchSelfUpdate", () => {
  test("reports an update this copy downloaded, once", () => {
    const { autoUpdater, onReady, setState } =
      startWatching()

    setState({ kind: "ready", version: "9.9.9" })
    autoUpdater.emit("update-downloaded")
    vi.advanceTimersByTime(5000)

    expect(onReady.mock.calls).toEqual([
      [{ isInstalledHere: true, version: "9.9.9" }],
    ])
    expect(vi.getTimerCount()).toBe(0)
  })

  test("reports an update another copy installed, which sends no event", () => {
    const { onReady, setState } = startWatching()

    vi.advanceTimersByTime(3000)
    expect(onReady).not.toHaveBeenCalled()

    setState({ kind: "ready", version: "9.9.9" })
    vi.advanceTimersByTime(5000)

    expect(onReady.mock.calls).toEqual([
      [{ isInstalledHere: false, version: "9.9.9" }],
    ])
    expect(vi.getTimerCount()).toBe(0)
  })

  test("stops asking when this copy cannot update itself", () => {
    const { onReady, setState } = startWatching()

    setState({ kind: "off", reason: "not installed" })
    vi.advanceTimersByTime(1000)

    expect(vi.getTimerCount()).toBe(0)
    expect(onReady).not.toHaveBeenCalled()
  })
})
