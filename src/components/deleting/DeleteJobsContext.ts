import { createContext } from "react"

import type { DeleteJob } from "./deleteItemsState"

// The deletes in the background, for the title bar. Separate from
// `DeleteItemsContext` because progress changes several times a second, and
// every list and keyboard handler in the app reads that one.
export interface DeleteJobsContextValue {
  dismissJob: (jobId: string) => void
  jobs: readonly DeleteJob[]
  openJobDetails: (jobId: string) => void
  stopJob: (jobId: string) => void
}

const DeleteJobsContext =
  createContext<DeleteJobsContextValue>({
    dismissJob: () => {},
    jobs: [],
    openJobDetails: () => {},
    stopJob: () => {},
  })

export default DeleteJobsContext
