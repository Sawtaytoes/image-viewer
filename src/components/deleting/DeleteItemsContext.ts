import { createContext } from "react"

import type {
  DeleteJobResult,
  DeleteTarget,
} from "../../deleting/deleteItems"

export interface RequestDeleteOptions {
  // Called when the answer is "Yes", before anything is removed. A screen
  // showing the target leaves it here instead of waiting for the delete.
  onConfirmed?: () => void
}

// What `DeleteItemsProvider` supplies. Every delete button in the app asks
// here, so every delete gets the same question, and then runs in the
// background with its progress and Stop button in the title bar.
export interface DeleteItemsContextValue {
  // Paths being deleted, or deleted a moment ago. Lists leave them out.
  hiddenPaths: ReadonlySet<string>
  // True while the question or a delete's details are open, and not while a
  // delete runs in the background. Keyboard handlers read it so a key meant
  // for the dialog never also drives the screen behind it.
  isDeleteDialogVisible: boolean
  // Resolves to null when the answer is "No", or to the result once the
  // delete ends, which can be long after the question. A request made while
  // another question is open resolves to null at once.
  requestDelete: (
    targets: readonly DeleteTarget[],
    options?: RequestDeleteOptions,
  ) => Promise<DeleteJobResult | null>
}

const DeleteItemsContext =
  createContext<DeleteItemsContextValue>({
    hiddenPaths: new Set(),
    isDeleteDialogVisible: false,
    requestDelete: () => Promise.resolve(null),
  })

export default DeleteItemsContext
