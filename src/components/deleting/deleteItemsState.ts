import {
  type DeleteJobResult,
  type DeleteProgress,
  type DeleteSummary,
  type DeleteTarget,
  isTargetRemoved,
} from "../../deleting/deleteItems"

// A delete asks its question in a dialog and then runs in the background. One
// reducer owns the question, every running or reported delete, and the paths
// that lists leave out, so a stale message (a summary for a question already
// answered, progress for a delete already reported) is dropped in one place.

export interface DeleteQuestion {
  summary: DeleteSummary | null
  summaryErrorMessage: string | null
  targets: readonly DeleteTarget[]
}

export interface DeleteJob {
  // False while it waits for the delete before it.
  isStarted: boolean
  isStopRequested: boolean
  jobId: string
  progress: DeleteProgress | null
  // Null until the delete ends.
  result: DeleteJobResult | null
  targets: readonly DeleteTarget[]
}

export interface DeleteItemsState {
  // The delete whose details the dialog shows.
  detailsJobId: string | null
  // Paths being deleted, or deleted a moment ago: lists leave them out, so a
  // folder is gone for the user as soon as the answer is "Yes". Always every
  // path in `hiddenPathsByJobId`.
  hiddenPaths: ReadonlySet<string>
  // By job, so a delete that ends shows only its own paths again, and not one
  // that another delete still works on.
  hiddenPathsByJobId: ReadonlyMap<string, readonly string[]>
  // Oldest first.
  jobs: readonly DeleteJob[]
  question: DeleteQuestion | null
}

export type DeleteItemsAction =
  | { targets: readonly DeleteTarget[]; type: "asked" }
  | {
      summary: DeleteSummary
      targets: readonly DeleteTarget[]
      type: "summarized"
    }
  | {
      errorMessage: string
      targets: readonly DeleteTarget[]
      type: "summaryFailed"
    }
  | { type: "declined" }
  | { jobId: string; type: "confirmed" }
  | { jobId: string; type: "started" }
  | {
      jobId: string
      progress: DeleteProgress
      type: "progressed"
    }
  | { jobId: string; type: "stopRequested" }
  | {
      jobId: string
      result: DeleteJobResult
      type: "finished"
    }
  // Every list has read its folder again since this job ended, so what it
  // removed needs no hiding any more.
  | { jobId: string; type: "listsCaughtUp" }
  | { jobId: string; type: "detailsOpened" }
  | { type: "detailsClosed" }
  | { jobId: string; type: "dismissed" }

export const initialDeleteItemsState: DeleteItemsState = {
  detailsJobId: null,
  hiddenPaths: new Set(),
  hiddenPathsByJobId: new Map(),
  jobs: [],
  question: null,
}

// Whether a result needs the user's attention: something is still there.
export const hasDeleteProblem = (result: DeleteJobResult) =>
  result.isStopped ||
  result.items.some(
    ({ filePath }) => !isTargetRemoved(result, filePath),
  )

const updateJob = (
  state: DeleteItemsState,
  jobId: string,
  changes: Partial<DeleteJob>,
): DeleteItemsState =>
  state.jobs.some(
    (job) => job.jobId === jobId && job.result === null,
  )
    ? {
        ...state,
        jobs: state.jobs.map((job) =>
          job.jobId === jobId
            ? { ...job, ...changes }
            : job,
        ),
      }
    : state

// What one job hides from now on.
const hideJobPaths = (
  state: DeleteItemsState,
  jobId: string,
  paths: readonly string[],
): Pick<
  DeleteItemsState,
  "hiddenPaths" | "hiddenPathsByJobId"
> => {
  const hiddenPathsByJobId = new Map(
    state.hiddenPathsByJobId,
  )

  if (paths.length > 0) {
    hiddenPathsByJobId.set(jobId, paths)
  } else {
    hiddenPathsByJobId.delete(jobId)
  }

  return {
    hiddenPaths: new Set(
      [...hiddenPathsByJobId.values()].flat(),
    ),
    hiddenPathsByJobId,
  }
}

export const deleteItemsReducer = (
  state: DeleteItemsState,
  action: DeleteItemsAction,
): DeleteItemsState => {
  switch (action.type) {
    case "asked":
      return state.question
        ? state
        : {
            ...state,
            question: {
              summary: null,
              summaryErrorMessage: null,
              targets: action.targets,
            },
          }

    case "summarized":
      return state.question?.targets === action.targets
        ? {
            ...state,
            question: {
              ...state.question,
              summary: action.summary,
            },
          }
        : state

    case "summaryFailed":
      return state.question?.targets === action.targets
        ? {
            ...state,
            question: {
              ...state.question,
              summaryErrorMessage: action.errorMessage,
            },
          }
        : state

    case "declined":
      return { ...state, question: null }

    case "confirmed":
      return state.question
        ? {
            ...state,
            ...hideJobPaths(
              state,
              action.jobId,
              state.question.targets.map(
                ({ filePath }) => filePath,
              ),
            ),
            jobs: [
              ...state.jobs,
              {
                isStarted: false,
                isStopRequested: false,
                jobId: action.jobId,
                progress: null,
                result: null,
                targets: state.question.targets,
              },
            ],
            question: null,
          }
        : state

    case "started":
      return updateJob(state, action.jobId, {
        isStarted: true,
      })

    case "progressed":
      return updateJob(state, action.jobId, {
        progress: action.progress,
      })

    case "stopRequested":
      return updateJob(state, action.jobId, {
        isStopRequested: true,
      })

    case "finished": {
      const nextState = updateJob(state, action.jobId, {
        result: action.result,
      })

      // What is still on disk comes back at once. What was removed stays
      // hidden until the lists have noticed (`listsCaughtUp`).
      return nextState === state
        ? state
        : {
            ...nextState,
            ...hideJobPaths(
              state,
              action.jobId,
              action.result.items
                .map(({ filePath }) => filePath)
                .filter((filePath) =>
                  isTargetRemoved(action.result, filePath),
                ),
            ),
          }
    }

    case "listsCaughtUp":
      return {
        ...state,
        ...hideJobPaths(state, action.jobId, []),
      }

    case "detailsOpened":
      return state.jobs.some(
        ({ jobId }) => jobId === action.jobId,
      )
        ? { ...state, detailsJobId: action.jobId }
        : state

    // A report that was read is done; a running delete goes back to the bar.
    case "detailsClosed":
      return {
        ...state,
        detailsJobId: null,
        jobs: state.jobs.filter(
          ({ jobId, result }) =>
            jobId !== state.detailsJobId || result === null,
        ),
      }

    case "dismissed":
      return action.jobId === state.detailsJobId
        ? state
        : {
            ...state,
            jobs: state.jobs.filter(
              ({ jobId, result }) =>
                jobId !== action.jobId || result === null,
            ),
          }

    default:
      return state
  }
}

// How far along the whole delete is, as `value` out of `max` for a progress
// bar, or null while there is nothing to measure yet (one item, still in the
// trash or still being listed).
export const getDeleteProgressValue = (
  progress: DeleteProgress | null,
  itemCount: number,
): { max: number; value: number } | null => {
  if (!progress) {
    return itemCount > 1
      ? { max: itemCount, value: 0 }
      : null
  }

  const isMeasurable =
    progress.phase === "removing" &&
    progress.entriesTotal !== null &&
    progress.entriesTotal > 0

  if (!isMeasurable && progress.itemCount <= 1) {
    return null
  }

  const itemFraction =
    isMeasurable && progress.entriesTotal
      ? Math.min(
          1,
          progress.entriesDone / progress.entriesTotal,
        )
      : 0

  return {
    max: progress.itemCount,
    value: progress.itemIndex + itemFraction,
  }
}

// A job id unique across every window, since main tracks all of their jobs in
// one map.
export const createDeleteJobId = () =>
  `delete-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2)}`

// A result for a delete whose job never answered (the IPC call itself threw),
// so the report can still say what happened: nothing it can vouch for.
export const createUnansweredDeleteResult = (
  targets: readonly DeleteTarget[],
  errorMessage: string,
  getName: (filePath: string) => string,
): DeleteJobResult => ({
  isStopped: false,
  items: targets.map(({ filePath, isDirectory }) => ({
    entriesRemoved: 0,
    entriesTotal: null,
    errorMessage,
    filePath,
    isDirectory,
    name: getName(filePath),
    outcome: "failed",
    trashErrorMessage: null,
  })),
})

// The result of a delete stopped before its turn came: nothing was touched.
export const createUntouchedDeleteResult = (
  targets: readonly DeleteTarget[],
  getName: (filePath: string) => string,
): DeleteJobResult => ({
  isStopped: true,
  items: targets.map(({ filePath, isDirectory }) => ({
    entriesRemoved: 0,
    entriesTotal: null,
    errorMessage: null,
    filePath,
    isDirectory,
    name: getName(filePath),
    outcome: "notDeleted",
    trashErrorMessage: null,
  })),
})
