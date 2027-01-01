import {
  type ReactNode,
  useCallback,
  useMemo,
  useReducer,
  useRef,
} from "react"

import type {
  DeleteJobResult,
  DeleteTarget,
} from "../../deleting/deleteItems"
import DeleteItemsContext, {
  type RequestDeleteOptions,
} from "./DeleteItemsContext"
import DeleteItemsDialog from "./DeleteItemsDialog"
import DeleteJobsContext from "./DeleteJobsContext"
import {
  createDeleteJobId,
  createUnansweredDeleteResult,
  createUntouchedDeleteResult,
  deleteItemsReducer,
  hasDeleteProblem,
  initialDeleteItemsState,
} from "./deleteItemsState"
import { getTrashName } from "./deleteItemsText"

// How long the title bar says a delete went well before it clears itself. A
// delete with a problem stays until the user has seen it.
const successShownMs = 5000

// How long a removed path stays hidden after its delete. An open folder is read
// again every three seconds (`useFolderListing`), and a slow drive needs longer.
const listCatchUpMs = 15_000

const toErrorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

const getName = (filePath: string) =>
  window.api.path.basename(filePath) || filePath

interface PendingRequest extends RequestDeleteOptions {
  resolve: (result: DeleteJobResult | null) => void
}

// Owns every delete: the question with what will be removed, the deletes
// running in the background, and the details of any one of them. It sits above
// every screen, so a delete goes on when the popover or toolbar that started it
// goes away. `DeleteStatus` shows the deletes in the title bar.
const DeleteItemsProvider = ({
  children,
}: {
  children: ReactNode
}) => {
  const [state, dispatch] = useReducer(
    deleteItemsReducer,
    initialDeleteItemsState,
  )

  // The request whose question is open. A ref, because `requestDelete` must
  // answer a second request at once, before any re-render could tell it.
  const pendingRequestRef = useRef<PendingRequest | null>(
    null,
  )

  // Deletes run one after another: two at once on one network drive would only
  // slow each other down. The ones still waiting can be called off here.
  const lastJobRef = useRef(Promise.resolve())

  const waitingJobsRef = useRef(
    new Map<string, () => void>(),
  )

  const requestDelete = useCallback(
    (
      targets: readonly DeleteTarget[],
      options: RequestDeleteOptions = {},
    ) => {
      if (
        pendingRequestRef.current ||
        targets.length === 0
      ) {
        return Promise.resolve(null)
      }

      return new Promise<DeleteJobResult | null>(
        (resolve) => {
          pendingRequestRef.current = {
            ...options,
            resolve,
          }

          dispatch({ targets, type: "asked" })

          window.api.deleteItems
            .summarize(targets)
            .then((summary) => {
              dispatch({
                summary,
                targets,
                type: "summarized",
              })
            })
            .catch((error: unknown) => {
              dispatch({
                errorMessage: toErrorMessage(error),
                targets,
                type: "summaryFailed",
              })
            })
        },
      )
    },
    [],
  )

  const decline = useCallback(() => {
    dispatch({ type: "declined" })
    pendingRequestRef.current?.resolve(null)
    pendingRequestRef.current = null
  }, [])

  const targets = state.question?.targets

  const confirm = useCallback(() => {
    const request = pendingRequestRef.current

    if (!targets || !request) {
      return
    }

    pendingRequestRef.current = null

    const jobId = createDeleteJobId()

    const finish = (result: DeleteJobResult) => {
      dispatch({ jobId, result, type: "finished" })

      if (!hasDeleteProblem(result)) {
        window.setTimeout(() => {
          dispatch({ jobId, type: "dismissed" })
        }, successShownMs)
      }

      window.setTimeout(() => {
        dispatch({ jobId, type: "listsCaughtUp" })
      }, listCatchUpMs)

      request.resolve(result)
    }

    dispatch({ jobId, type: "confirmed" })
    request.onConfirmed?.()

    waitingJobsRef.current.set(jobId, () => {
      finish(createUntouchedDeleteResult(targets, getName))
    })

    lastJobRef.current = lastJobRef.current.then(
      async () => {
        // Called off while it waited.
        if (!waitingJobsRef.current.delete(jobId)) {
          return
        }

        dispatch({ jobId, type: "started" })

        try {
          finish(
            await window.api.deleteItems.start(
              { jobId, targets },
              (progress) => {
                dispatch({
                  jobId,
                  progress,
                  type: "progressed",
                })
              },
            ),
          )
        } catch (error) {
          finish(
            createUnansweredDeleteResult(
              targets,
              toErrorMessage(error),
              getName,
            ),
          )
        }
      },
    )
  }, [targets])

  const stopJob = useCallback((jobId: string) => {
    const callOff = waitingJobsRef.current.get(jobId)

    if (callOff) {
      waitingJobsRef.current.delete(jobId)
      callOff()

      return
    }

    dispatch({ jobId, type: "stopRequested" })
    window.api.deleteItems.stop(jobId)
  }, [])

  const openJobDetails = useCallback((jobId: string) => {
    dispatch({ jobId, type: "detailsOpened" })
  }, [])

  const closeDetails = useCallback(() => {
    dispatch({ type: "detailsClosed" })
  }, [])

  const dismissJob = useCallback((jobId: string) => {
    dispatch({ jobId, type: "dismissed" })
  }, [])

  const { detailsJobId, hiddenPaths, jobs, question } =
    state

  const isDeleteDialogVisible =
    question !== null || detailsJobId !== null

  const itemsContextValue = useMemo(
    () => ({
      hiddenPaths,
      isDeleteDialogVisible,
      requestDelete,
    }),
    [hiddenPaths, isDeleteDialogVisible, requestDelete],
  )

  const jobsContextValue = useMemo(
    () => ({ dismissJob, jobs, openJobDetails, stopJob }),
    [dismissJob, jobs, openJobDetails, stopJob],
  )

  return (
    <DeleteItemsContext.Provider value={itemsContextValue}>
      <DeleteJobsContext.Provider value={jobsContextValue}>
        {children}
      </DeleteJobsContext.Provider>

      <DeleteItemsDialog
        getName={getName}
        job={
          jobs.find(
            ({ jobId }) => jobId === detailsJobId,
          ) ?? null
        }
        onCloseDetails={closeDetails}
        onConfirm={confirm}
        onDecline={decline}
        onStop={stopJob}
        question={question}
        // The deletes still waiting for their turn. The title bar has room for
        // one delete, so these are listed, and stopped, here.
        waitingJobs={jobs.filter(
          ({ isStarted, jobId, result }) =>
            !isStarted &&
            result === null &&
            jobId !== detailsJobId,
        )}
        trashName={getTrashName(window.api.platform)}
      />
    </DeleteItemsContext.Provider>
  )
}

export default DeleteItemsProvider
