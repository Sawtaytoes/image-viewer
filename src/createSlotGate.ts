// Limits how many tasks of one kind run at the same time; the rest wait their
// turn, first come first served. Node reads the disk on four shared worker
// threads, so each kind of folder read gets a gate that leaves threads for the
// reads the user is waiting for.
//
// `getLimit` is read again each time a slot could open, so a limit may depend
// on what else is running. Call `drain` when something it depends on changes.
export interface SlotGate {
  drain: () => void
  getIsBusy: () => boolean
  run: <Result>(
    task: () => Promise<Result>,
  ) => Promise<Result>
}

const createSlotGate = (
  getLimit: () => number,
): SlotGate => {
  const waiters: (() => void)[] = []

  let activeCount = 0

  const drain = () => {
    while (activeCount < getLimit() && waiters.length > 0) {
      activeCount += 1
      waiters.shift()?.()
    }
  }

  return {
    drain,
    getIsBusy: () => activeCount > 0 || waiters.length > 0,
    run: async (task) => {
      await new Promise<void>((resolve) => {
        waiters.push(resolve)
        drain()
      })

      try {
        return await task()
      } finally {
        activeCount -= 1
        drain()
      }
    },
  }
}

export default createSlotGate
