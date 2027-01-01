import { Button, Dialog } from "@charcuterie/ui"
import { Check, Square, Trash2, X } from "lucide-react"
import { useEffect, useRef } from "react"

import useKeyboardControls from "../convenience/useKeyboardControls"
import DeleteConfirmList from "./DeleteConfirmList"
import DeleteProgressPanel from "./DeleteProgressPanel"
import DeleteReportList from "./DeleteReportList"
import type {
  DeleteJob,
  DeleteQuestion,
} from "./deleteItemsState"
import {
  getConfirmHeading,
  getReportHeading,
  getRunningHeading,
} from "./deleteItemsText"
import WaitingDeletesList from "./WaitingDeletesList"

// The two buttons of the question splay to opposite ends. That is the mis-tap
// guard the delete-confirmation decision asks for in layout form
// (`docs/decisions/2026-06-03-delete-needs-confirmation-and-guards-stray-delete-key.md`).
const splitFooterClassName =
  "flex w-full items-center justify-between gap-4"

const reportFooterClassName =
  "flex w-full items-center justify-end gap-4"

// Enter on a focused button already clicks it. The window-level Enter below is
// for the rest of the dialog, so it must not click a second thing.
const isButtonFocused = () =>
  document.activeElement?.tagName === "BUTTON"

// One dialog for two things: the question (what will be removed, with counts
// and size), and the details of one delete, which the title bar opens on
// request (progress and Stop while it runs, then what was removed and how). A
// running delete never holds the dialog open. See
// `docs/decisions/2027-01-01-a-delete-runs-in-the-background.md`.
const DeleteItemsDialog = ({
  getName,
  job,
  onCloseDetails,
  onConfirm,
  onDecline,
  onStop,
  question,
  trashName,
  waitingJobs,
}: {
  getName: (filePath: string) => string
  job: DeleteJob | null
  onCloseDetails: () => void
  onConfirm: () => void
  onDecline: () => void
  onStop: (jobId: string) => void
  question: DeleteQuestion | null
  trashName: string
  waitingJobs: readonly DeleteJob[]
}) => {
  const confirmButtonRef = useRef<HTMLButtonElement>(null)
  const progressPanelRef = useRef<HTMLDivElement>(null)
  const doneButtonRef = useRef<HTMLButtonElement>(null)

  const isReportShown = Boolean(job?.result)

  // Enter closes the report, also when the delete ends with its details open.
  useEffect(() => {
    if (isReportShown) {
      doneButtonRef.current?.focus()
    }
  }, [isReportShown])

  // [Enter] answers yes and [Backspace] answers no, as the confirmation
  // decision asks; [Escape] and an outside press arrive through `onClose`.
  useKeyboardControls((event: KeyboardEvent) => {
    if (question) {
      if (event.code === "Backspace") {
        onDecline()
      } else if (
        event.code === "Enter" &&
        !isButtonFocused()
      ) {
        onConfirm()
      }
    } else if (
      job?.result &&
      event.code === "Enter" &&
      !isButtonFocused()
    ) {
      onCloseDetails()
    }
  })

  if (!question && !job) {
    return (
      <Dialog
        heading="Delete"
        isVisible={false}
        onClose={onDecline}
      />
    )
  }

  if (question) {
    return (
      <Dialog
        footer={
          <div className={splitFooterClassName}>
            <Button
              iconStart={
                <X aria-hidden="true" className="size-5" />
              }
              intent="danger"
              onClick={onDecline}
              size="lg"
            >
              No
            </Button>

            <Button
              iconStart={
                <Trash2
                  aria-hidden="true"
                  className="size-5"
                />
              }
              intent="success"
              onClick={onConfirm}
              ref={confirmButtonRef}
              size="lg"
            >
              Yes
            </Button>
          </div>
        }
        heading={getConfirmHeading(
          question.targets,
          getName,
        )}
        initialFocus={confirmButtonRef}
        isVisible
        onClose={onDecline}
      >
        <DeleteConfirmList
          getName={getName}
          summary={question.summary}
          summaryErrorMessage={question.summaryErrorMessage}
          targets={question.targets}
          trashName={trashName}
        />
      </Dialog>
    )
  }

  if (!job) {
    return null
  }

  if (!job.result) {
    return (
      <Dialog
        footer={
          <div className={splitFooterClassName}>
            <Button
              iconStart={
                <Square
                  aria-hidden="true"
                  className="size-5"
                />
              }
              intent="danger"
              isDisabled={job.isStopRequested}
              onClick={() => {
                onStop(job.jobId)
              }}
              size="lg"
            >
              {job.isStopRequested ? "Stopping…" : "Stop"}
            </Button>

            <Button
              iconStart={
                <Check
                  aria-hidden="true"
                  className="size-5"
                />
              }
              intent="accent"
              onClick={onCloseDetails}
              size="lg"
            >
              Hide
            </Button>
          </div>
        }
        heading={getRunningHeading(job.targets, getName)}
        // Neither button has focus at first, so an Enter cannot press Stop.
        initialFocus={progressPanelRef}
        isVisible
        onClose={onCloseDetails}
      >
        <DeleteProgressPanel
          getName={getName}
          isStarted={job.isStarted}
          isStopRequested={job.isStopRequested}
          itemCount={job.targets.length}
          panelRef={progressPanelRef}
          progress={job.progress}
          trashName={trashName}
        />

        {waitingJobs.length > 0 && (
          <WaitingDeletesList
            getName={getName}
            jobs={waitingJobs}
            onStop={onStop}
          />
        )}
      </Dialog>
    )
  }

  return (
    <Dialog
      footer={
        <div className={reportFooterClassName}>
          <Button
            iconStart={
              <Check
                aria-hidden="true"
                className="size-5"
              />
            }
            intent="accent"
            onClick={onCloseDetails}
            ref={doneButtonRef}
            size="lg"
          >
            Done
          </Button>
        </div>
      }
      heading={getReportHeading(job.result)}
      isVisible
      onClose={onCloseDetails}
    >
      <DeleteReportList
        result={job.result}
        trashName={trashName}
      />
    </Dialog>
  )
}

export default DeleteItemsDialog
