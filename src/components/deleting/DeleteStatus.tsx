import {
  IconButton,
  ProgressBar,
  Tooltip,
} from "@charcuterie/ui"
import {
  AlertTriangle,
  CheckCircle2,
  Square,
  X,
} from "lucide-react"
import { useContext } from "react"

import DeleteJobsContext from "./DeleteJobsContext"
import {
  getDeleteProgressValue,
  hasDeleteProblem,
} from "./deleteItemsState"
import {
  getReportHeading,
  getRunningHeading,
} from "./deleteItemsText"

const getName = (filePath: string) =>
  window.api.path.basename(filePath) || filePath

// The minimum keeps Stop clear of the buttons after it when a narrow window has
// more of them than fit.
const statusClassName =
  "[-webkit-app-region:no-drag] flex min-w-32 max-w-[320px] flex-initial items-center gap-1"

const detailsButtonClassName =
  "flex min-w-0 flex-auto cursor-pointer items-center gap-2 rounded-[5px] border-0 bg-transparent px-2 py-[5px] text-sm text-content-primary hover:bg-intent-neutral-surface-hover"

// The deletes in the background, in the title bar: one line for the delete that
// runs, with its progress and a Stop button, and then how it went. Pressing the
// line opens the details. It takes no space while nothing is being deleted.
//
// One line covers every delete, so a second one never pushes the other title
// bar controls away: the running delete first, then the reports, oldest first.
const DeleteStatus = () => {
  const { dismissJob, jobs, openJobDetails, stopJob } =
    useContext(DeleteJobsContext)

  const unfinishedJobs = jobs.filter(
    ({ result }) => result === null,
  )

  const job = unfinishedJobs[0] ?? jobs[0]

  const waitingCount = unfinishedJobs.length - 1

  const progressValue =
    job && !job.result
      ? getDeleteProgressValue(
          job.progress,
          job.targets.length,
        )
      : null

  return (
    <>
      {/* Mounted before there is anything to say, or a screen reader misses
          it. Only the outcome: reading out each percentage would never stop. */}
      <span className="sr-only" role="status">
        {job?.result ? getReportHeading(job.result) : ""}
      </span>

      {job && (
        <div className={statusClassName}>
          <Tooltip label="Show the details of this delete">
            <button
              className={detailsButtonClassName}
              onClick={() => {
                openJobDetails(job.jobId)
              }}
              type="button"
            >
              {job.result ? (
                hasDeleteProblem(job.result) ? (
                  <AlertTriangle
                    aria-hidden="true"
                    className="size-4 shrink-0 text-intent-danger-content"
                  />
                ) : (
                  <CheckCircle2
                    aria-hidden="true"
                    className="size-4 shrink-0"
                  />
                )
              ) : (
                <ProgressBar
                  // The track has the title bar's own color. A phone-width
                  // window has room for the words or the bar, not both.
                  className="w-12 shrink-0 rounded-full outline outline-border-strong max-sm:hidden"
                  isIndeterminate={progressValue === null}
                  label="Delete progress"
                  max={progressValue?.max ?? 1}
                  size="sm"
                  value={progressValue?.value ?? 0}
                />
              )}

              <span className="truncate">
                {job.result
                  ? getReportHeading(job.result)
                  : getRunningHeading(job.targets, getName)}
              </span>

              {progressValue && (
                <span className="flex-none text-content-secondary tabular-nums">
                  {Math.floor(
                    (progressValue.value /
                      progressValue.max) *
                      100,
                  )}
                  %
                </span>
              )}

              {waitingCount > 0 && (
                <span className="flex-none text-content-muted">
                  +{waitingCount} more
                </span>
              )}
            </button>
          </Tooltip>

          {job.result ? (
            <Tooltip label="Dismiss">
              <IconButton
                appearance="ghost"
                intent="neutral"
                label="Dismiss this delete report"
                onClick={() => {
                  dismissJob(job.jobId)
                }}
                size="sm"
              >
                <X aria-hidden="true" className="size-4" />
              </IconButton>
            </Tooltip>
          ) : (
            <Tooltip
              label={
                job.isStopRequested
                  ? "Stopping…"
                  : "Stop deleting"
              }
            >
              <IconButton
                appearance="ghost"
                intent="danger"
                isDisabled={job.isStopRequested}
                label="Stop deleting"
                onClick={() => {
                  stopJob(job.jobId)
                }}
                size="sm"
              >
                <Square
                  aria-hidden="true"
                  className="size-4"
                />
              </IconButton>
            </Tooltip>
          )}
        </div>
      )}
    </>
  )
}

export default DeleteStatus
