import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Trash2,
  XCircle,
} from "lucide-react"

import type {
  DeleteItemResult,
  DeleteJobResult,
} from "../../deleting/deleteItems"
import { describeOutcome } from "./deleteItemsText"

const getOutcomeIcon = (
  outcome: DeleteItemResult["outcome"],
) => {
  switch (outcome) {
    case "movedToTrash":
      return (
        <Trash2
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
      )

    case "deletedPermanently":
      return (
        <CheckCircle2
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
      )

    case "partlyDeleted":
      return (
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
      )

    case "failed":
      return (
        <XCircle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
      )

    case "notDeleted":
      return (
        <Circle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0"
        />
      )
  }
}

// The report: each item, and what happened to it — moved to the trash,
// deleted permanently, stopped partway, untouched, or failed.
const DeleteReportList = ({
  result,
  trashName,
}: {
  result: DeleteJobResult
  trashName: string
}) => (
  <ul className="flex animate-fade-in flex-col gap-2">
    {result.items.map((item) => (
      <li className="flex flex-col" key={item.filePath}>
        <span className="break-all font-semibold text-content-primary text-lg">
          {item.name}
        </span>

        <span
          className={
            item.outcome === "failed" ||
            item.outcome === "partlyDeleted"
              ? "inline-flex items-start gap-1.5 text-intent-danger-content text-sm"
              : "inline-flex items-start gap-1.5 text-content-secondary text-sm"
          }
        >
          {getOutcomeIcon(item.outcome)}
          <span>{describeOutcome(item, trashName)}</span>
        </span>
      </li>
    ))}
  </ul>
)

export default DeleteReportList
