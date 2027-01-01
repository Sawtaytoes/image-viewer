import { Button } from "@charcuterie/ui"
import { Square } from "lucide-react"

import type { DeleteJob } from "./deleteItemsState"
import { getWaitingLabel } from "./deleteItemsText"

// The deletes that run after this one, each with its own Stop, in the details
// of the running delete.
const WaitingDeletesList = ({
  getName,
  jobs,
  onStop,
}: {
  getName: (filePath: string) => string
  jobs: readonly DeleteJob[]
  onStop: (jobId: string) => void
}) => (
  <section
    aria-label="Waiting deletes"
    className="mt-4 flex flex-col gap-2 border-border-default border-t pt-3"
  >
    <h3 className="font-semibold text-content-primary text-md">
      Next
    </h3>

    <ul className="flex flex-col gap-2">
      {jobs.map(({ jobId, targets }) => {
        const label = getWaitingLabel(targets, getName)

        return (
          <li
            className="flex items-center justify-between gap-3"
            key={jobId}
          >
            <span className="min-w-0 truncate text-content-primary">
              {label}
            </span>

            <Button
              aria-label={`Do not delete ${label}`}
              iconStart={
                <Square
                  aria-hidden="true"
                  className="size-4"
                />
              }
              intent="danger"
              onClick={() => {
                onStop(jobId)
              }}
              size="sm"
            >
              Stop
            </Button>
          </li>
        )
      })}
    </ul>
  </section>
)

export default WaitingDeletesList
