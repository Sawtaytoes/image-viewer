import { describe, expect, test } from "vitest"

import type {
  DeleteJobResult,
  DeleteOutcome,
  DeleteProgress,
  DeleteSummary,
  DeleteTarget,
} from "../../deleting/deleteItems"
import {
  type DeleteItemsAction,
  type DeleteItemsState,
  deleteItemsReducer,
  getDeleteProgressValue,
  hasDeleteProblem,
  initialDeleteItemsState,
} from "./deleteItemsState"

const targets: readonly DeleteTarget[] = [
  { filePath: "/Cats", isDirectory: true },
  { filePath: "/Dogs", isDirectory: true },
]

const summary: DeleteSummary = {
  fileCount: 3,
  folderCount: 0,
  isComplete: true,
  items: [],
  totalBytes: 30,
}

const createResult = (
  outcomes: Record<string, DeleteOutcome>,
  isStopped = false,
): DeleteJobResult => ({
  isStopped,
  items: Object.entries(outcomes).map(
    ([filePath, outcome]) => ({
      entriesRemoved: 0,
      entriesTotal: null,
      errorMessage: null,
      filePath,
      isDirectory: true,
      name: filePath.slice(1),
      outcome,
      trashErrorMessage: null,
    }),
  ),
})

const allRemoved = createResult({
  "/Cats": "movedToTrash",
  "/Dogs": "deletedPermanently",
})

const createProgress = (
  overrides: Partial<DeleteProgress> = {},
): DeleteProgress => ({
  currentPath: null,
  entriesDone: 0,
  entriesTotal: null,
  isStopRequested: false,
  itemCount: 1,
  itemIndex: 0,
  itemName: "Cats",
  itemPath: "/Cats",
  phase: "trashing",
  ...overrides,
})

const reduce = (
  state: DeleteItemsState,
  ...actions: DeleteItemsAction[]
) => actions.reduce(deleteItemsReducer, state)

const asking = reduce(initialDeleteItemsState, {
  targets,
  type: "asked",
})

const running = reduce(
  asking,
  { jobId: "job-1", type: "confirmed" },
  { jobId: "job-1", type: "started" },
)

describe("deleteItemsReducer", () => {
  test("a Yes closes the question, starts a job, and hides what it deletes", () => {
    expect(running.question).toBeNull()
    expect(running.detailsJobId).toBeNull()
    expect(running.jobs).toMatchObject([
      { isStarted: true, jobId: "job-1", result: null },
    ])
    expect([...running.hiddenPaths]).toEqual([
      "/Cats",
      "/Dogs",
    ])
  })

  test("a No leaves no trace", () => {
    expect(reduce(asking, { type: "declined" })).toEqual(
      initialDeleteItemsState,
    )
  })

  test("a new question can open while a delete runs, but not over another question", () => {
    const otherTargets = [
      { filePath: "/Birds", isDirectory: true },
    ]

    expect(
      reduce(running, {
        targets: otherTargets,
        type: "asked",
      }).question?.targets,
    ).toBe(otherTargets)
    expect(
      reduce(asking, {
        targets: otherTargets,
        type: "asked",
      }),
    ).toBe(asking)
  })

  test("drops a summary that belongs to an earlier question", () => {
    expect(
      reduce(asking, {
        summary,
        targets,
        type: "summarized",
      }).question?.summary,
    ).toBe(summary)
    expect(
      reduce(asking, {
        summary,
        targets: [...targets],
        type: "summarized",
      }),
    ).toBe(asking)
  })

  test("takes progress and Stop only for a job that is still going", () => {
    const progress = createProgress()

    expect(
      reduce(
        running,
        { jobId: "job-1", progress, type: "progressed" },
        { jobId: "job-1", type: "stopRequested" },
      ).jobs,
    ).toMatchObject([{ isStopRequested: true, progress }])

    const finished = reduce(running, {
      jobId: "job-1",
      result: allRemoved,
      type: "finished",
    })

    for (const state of [running, finished]) {
      expect(
        reduce(state, {
          jobId: state === running ? "job-0" : "job-1",
          progress,
          type: "progressed",
        }),
      ).toBe(state)
    }
  })

  test("shows what is still on disk at once, and keeps the rest hidden until the lists caught up", () => {
    const finished = reduce(running, {
      jobId: "job-1",
      result: createResult({
        "/Cats": "movedToTrash",
        "/Dogs": "failed",
      }),
      type: "finished",
    })

    expect([...finished.hiddenPaths]).toEqual(["/Cats"])
    expect(
      reduce(finished, {
        jobId: "job-1",
        type: "listsCaughtUp",
      }).hiddenPaths.size,
    ).toBe(0)
  })

  test("a job that ends shows only its own paths, not one another job still deletes", () => {
    const twice = reduce(
      running,
      { targets, type: "asked" },
      { jobId: "job-2", type: "confirmed" },
    )

    expect([
      ...reduce(twice, {
        jobId: "job-2",
        result: createResult({
          "/Cats": "notDeleted",
          "/Dogs": "notDeleted",
        }),
        type: "finished",
      }).hiddenPaths,
    ]).toEqual(["/Cats", "/Dogs"])

    expect([
      ...reduce(twice, {
        jobId: "job-1",
        type: "listsCaughtUp",
      }).hiddenPaths,
    ]).toEqual(["/Cats", "/Dogs"])
  })

  test("closing the details keeps a running delete, and ends a report", () => {
    const opened = reduce(running, {
      jobId: "job-1",
      type: "detailsOpened",
    })

    expect(
      reduce(opened, { type: "detailsClosed" }),
    ).toMatchObject({
      detailsJobId: null,
      jobs: [{ jobId: "job-1" }],
    })
    expect(
      reduce(
        opened,
        {
          jobId: "job-1",
          result: allRemoved,
          type: "finished",
        },
        { type: "detailsClosed" },
      ).jobs,
    ).toEqual([])
  })

  test("a dismissal never drops a running delete or a report being read", () => {
    const dismissal: DeleteItemsAction = {
      jobId: "job-1",
      type: "dismissed",
    }

    expect(reduce(running, dismissal).jobs).toHaveLength(1)

    const finished = reduce(running, {
      jobId: "job-1",
      result: allRemoved,
      type: "finished",
    })

    expect(
      reduce(
        finished,
        { jobId: "job-1", type: "detailsOpened" },
        dismissal,
      ).jobs,
    ).toHaveLength(1)
    expect(reduce(finished, dismissal).jobs).toEqual([])
  })
})

describe("hasDeleteProblem", () => {
  test("is true when something is still there or the delete was stopped", () => {
    expect(hasDeleteProblem(allRemoved)).toBe(false)
    expect(
      hasDeleteProblem(
        createResult({
          "/Cats": "movedToTrash",
          "/Dogs": "failed",
        }),
      ),
    ).toBe(true)
    expect(
      hasDeleteProblem(
        createResult({ "/Cats": "movedToTrash" }, true),
      ),
    ).toBe(true)
  })
})

describe("getDeleteProgressValue", () => {
  test("is indeterminate for one item while the trash works or files are listed", () => {
    expect(getDeleteProgressValue(null, 1)).toBeNull()
    expect(
      getDeleteProgressValue(createProgress(), 1),
    ).toBeNull()
    expect(
      getDeleteProgressValue(
        createProgress({ phase: "listing" }),
        1,
      ),
    ).toBeNull()
  })

  test("measures one item by the entries removed", () => {
    expect(
      getDeleteProgressValue(
        createProgress({
          entriesDone: 25,
          entriesTotal: 100,
          phase: "removing",
        }),
        1,
      ),
    ).toEqual({ max: 1, value: 0.25 })
  })

  test("measures several items by the items done plus the current one's share", () => {
    expect(getDeleteProgressValue(null, 4)).toEqual({
      max: 4,
      value: 0,
    })

    expect(
      getDeleteProgressValue(
        createProgress({ itemCount: 4, itemIndex: 2 }),
        4,
      ),
    ).toEqual({ max: 4, value: 2 })

    expect(
      getDeleteProgressValue(
        createProgress({
          entriesDone: 5,
          entriesTotal: 10,
          itemCount: 4,
          itemIndex: 1,
          phase: "removing",
        }),
        4,
      ),
    ).toEqual({ max: 4, value: 1.5 })
  })
})
