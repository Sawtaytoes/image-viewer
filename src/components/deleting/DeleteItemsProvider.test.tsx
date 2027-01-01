import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { useContext } from "react"
import {
  afterEach,
  describe,
  expect,
  test,
  vi,
} from "vitest"

import type {
  DeleteJobResult,
  DeleteOutcome,
  DeleteProgress,
  DeleteTarget,
} from "../../deleting/deleteItems"
import DeleteItemsContext from "./DeleteItemsContext"
import DeleteItemsProvider from "./DeleteItemsProvider"
import DeleteStatus from "./DeleteStatus"

const originalDeleteItems = window.api.deleteItems

afterEach(() => {
  vi.useRealTimers()
  window.api.deleteItems = originalDeleteItems
})

const targets: readonly DeleteTarget[] = [
  { filePath: "/photos/Cats", isDirectory: true },
]

// A `window.api.deleteItems` whose job the test drives by hand: it hands
// progress in through `sendProgress` and ends the job with `finish`.
const installControlledDeleteItems = () => {
  let onProgress: (progress: DeleteProgress) => void =
    () => {}

  let resolveJob: (result: DeleteJobResult) => void =
    () => {}

  const stop = vi.fn()

  const start = vi.fn(
    (
      _request: {
        jobId: string
        targets: readonly DeleteTarget[]
      },
      nextOnProgress: (progress: DeleteProgress) => void,
    ) => {
      onProgress = nextOnProgress

      return new Promise<DeleteJobResult>((resolve) => {
        resolveJob = resolve
      })
    },
  )

  window.api.deleteItems = {
    start,
    stop,
    summarize: () =>
      Promise.resolve({
        fileCount: 1204,
        folderCount: 3,
        isComplete: true,
        items: [
          {
            errorMessage: null,
            fileCount: 1204,
            filePath: "/photos/Cats",
            folderCount: 3,
            isComplete: true,
            isDirectory: true,
            name: "Cats",
            totalBytes: 45 * 1024 * 1024,
          },
        ],
        totalBytes: 45 * 1024 * 1024,
      }),
  }

  return {
    finish: (result: DeleteJobResult) => {
      resolveJob(result)
    },
    sendProgress: (progress: DeleteProgress) => {
      onProgress(progress)
    },
    start,
    stop,
  }
}

// Stands in for a delete button anywhere in the app.
const DeleteButton = ({
  onConfirmed,
  onResult,
}: {
  onConfirmed: () => void
  onResult: (result: DeleteJobResult | null) => void
}) => {
  const {
    hiddenPaths,
    isDeleteDialogVisible,
    requestDelete,
  } = useContext(DeleteItemsContext)

  return (
    <>
      <button
        onClick={() => {
          requestDelete(targets, { onConfirmed }).then(
            onResult,
          )
        }}
        type="button"
      >
        Delete Cats
      </button>
      <p>
        {`hidden: ${[...hiddenPaths].join()}; dialog: ${isDeleteDialogVisible}`}
      </p>
    </>
  )
}

const renderProvider = () => {
  const onConfirmed = vi.fn()
  const onResult = vi.fn()

  render(
    <DeleteItemsProvider>
      <DeleteStatus />
      <DeleteButton
        onConfirmed={onConfirmed}
        onResult={onResult}
      />
    </DeleteItemsProvider>,
  )

  return { onConfirmed, onResult }
}

const answerYes = async () => {
  fireEvent.click(screen.getByText("Delete Cats"))

  await act(async () => {
    fireEvent.click(screen.getByText("Yes"))
  })
}

const createResult = (
  outcome: DeleteOutcome,
): DeleteJobResult => ({
  isStopped: outcome === "partlyDeleted",
  items: [
    {
      entriesRemoved: 124,
      entriesTotal: 1208,
      errorMessage: null,
      filePath: "/photos/Cats",
      isDirectory: true,
      name: "Cats",
      outcome,
      trashErrorMessage: null,
    },
  ],
})

const removingProgress = (
  entriesDone: number,
): DeleteProgress => ({
  currentPath: `/photos/Cats/photo-${entriesDone}.jpg`,
  entriesDone,
  entriesTotal: 1208,
  isStopRequested: false,
  itemCount: 1,
  itemIndex: 0,
  itemName: "Cats",
  itemPath: "/photos/Cats",
  phase: "removing",
})

describe("DeleteItemsProvider", () => {
  test("the question names the folder and what it holds", async () => {
    installControlledDeleteItems()
    renderProvider()

    fireEvent.click(screen.getByText("Delete Cats"))

    expect(
      screen.getByRole("dialog", {
        name: "Delete the folder “Cats”?",
      }),
    ).toBeInTheDocument()

    expect(
      await screen.findByText(
        "In all: 1,204 files and 4 folders, 45 MB.",
      ),
    ).toBeInTheDocument()
  })

  test("No resolves the request to null and starts nothing", async () => {
    const { start } = installControlledDeleteItems()
    const { onResult } = renderProvider()

    fireEvent.click(screen.getByText("Delete Cats"))
    fireEvent.click(screen.getByText("No"))

    await waitFor(() => {
      expect(onResult).toHaveBeenCalledWith(null)
    })
    expect(start).not.toHaveBeenCalled()
  })

  test("Yes closes the dialog at once, and the delete goes on in the title bar", async () => {
    const { finish, sendProgress, start } =
      installControlledDeleteItems()
    const { onConfirmed, onResult } = renderProvider()

    await answerYes()

    expect(
      screen.queryByRole("dialog"),
    ).not.toBeInTheDocument()
    expect(onConfirmed).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledWith(
      { jobId: expect.any(String), targets },
      expect.any(Function),
    )
    // The folder is gone from the lists, and the keyboard is free again.
    expect(
      screen.getByText(
        "hidden: /photos/Cats; dialog: false",
      ),
    ).toBeInTheDocument()

    act(() => {
      sendProgress(removingProgress(302))
    })

    expect(
      screen.getByText("Deleting “Cats”"),
    ).toBeInTheDocument()
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0.25",
    )
    expect(onResult).not.toHaveBeenCalled()

    vi.useFakeTimers()
    await act(async () => {
      finish(createResult("movedToTrash"))
    })

    expect(onResult).toHaveBeenCalledWith(
      createResult("movedToTrash"),
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      "Deleted “Cats”",
    )
    expect(
      screen.queryByRole("dialog"),
    ).not.toBeInTheDocument()

    // Good news clears itself, and the path is free for a new folder later.
    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    expect(
      screen.queryByText("Deleted “Cats”"),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText("hidden: ; dialog: false"),
    ).toBeInTheDocument()
  })

  test("Stop in the title bar halts the delete, and its report stays until it is read", async () => {
    const { finish, start, stop } =
      installControlledDeleteItems()

    renderProvider()
    await answerYes()

    fireEvent.click(
      screen.getByRole("button", { name: "Stop deleting" }),
    )
    expect(stop).toHaveBeenCalledWith(
      start.mock.calls[0]?.[0].jobId,
    )
    expect(
      screen.getByRole("button", { name: "Stop deleting" }),
    ).toBeDisabled()

    vi.useFakeTimers()
    await act(async () => {
      finish(createResult("partlyDeleted"))
    })
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    vi.useRealTimers()

    // The folder is still there, so the lists show it again.
    expect(
      screen.getByText("hidden: ; dialog: false"),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete stopped: 0 of 1 item deleted",
      }),
    )
    expect(
      screen.getByText(
        "Stopped partway: 124 of 1,208 files and folders were deleted permanently. The rest are still there.",
      ),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText("Done"))
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.queryByRole("button", {
        name: "Delete stopped: 0 of 1 item deleted",
      }),
    ).not.toBeInTheDocument()
  })

  test("the details show what is being removed, and hiding them does not stop the delete", async () => {
    const { sendProgress, stop } =
      installControlledDeleteItems()

    renderProvider()
    await answerYes()
    act(() => {
      sendProgress(removingProgress(120))
    })

    fireEvent.click(
      screen.getByRole("button", {
        name: /Deleting “Cats”/,
      }),
    )
    expect(
      screen.getByText(
        "Deleting permanently: 120 of 1,208 files and folders removed.",
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Now: photo-120.jpg"),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText("Hide"))
    await waitFor(() => {
      expect(
        screen.queryByRole("dialog"),
      ).not.toBeInTheDocument()
    })
    expect(stop).not.toHaveBeenCalled()
    expect(
      screen.getByText("Deleting “Cats”"),
    ).toBeInTheDocument()
  })

  test("deletes run one after another", async () => {
    const { finish, start, stop } =
      installControlledDeleteItems()
    const { onResult } = renderProvider()

    await answerYes()
    await answerYes()
    await answerYes()

    expect(start).toHaveBeenCalledTimes(1)
    expect(screen.getByText("+2 more")).toBeInTheDocument()

    await act(async () => {
      finish(createResult("failed"))
    })

    // The second one runs now, and the third still waits.
    expect(start).toHaveBeenCalledTimes(2)
    expect(screen.getByText("+1 more")).toBeInTheDocument()

    await act(async () => {
      finish(createResult("movedToTrash"))
    })
    expect(start).toHaveBeenCalledTimes(3)
    expect(stop).not.toHaveBeenCalled()
    expect(onResult).toHaveBeenCalledTimes(2)
  })

  test("the details list the deletes that wait, and each can be stopped there", async () => {
    const { start, stop } = installControlledDeleteItems()
    const { onResult } = renderProvider()

    await answerYes()
    await answerYes()

    fireEvent.click(
      screen.getByRole("button", {
        name: /Deleting “Cats”/,
      }),
    )
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Do not delete “Cats”",
        }),
      )
    })

    expect(
      screen.queryByText("Next"),
    ).not.toBeInTheDocument()
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({ isStopped: true }),
    )
    // The running one goes on, and its folder stays hidden.
    expect(stop).not.toHaveBeenCalled()
    expect(start).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText(
        "hidden: /photos/Cats; dialog: true",
      ),
    ).toBeInTheDocument()
  })

  test("a second request while the dialog is up resolves to null at once", async () => {
    installControlledDeleteItems()

    const { onResult } = renderProvider()

    fireEvent.click(screen.getByText("Delete Cats"))
    fireEvent.click(screen.getByText("Delete Cats"))

    await waitFor(() => {
      expect(onResult).toHaveBeenCalledWith(null)
    })
    expect(screen.getByRole("dialog")).toBeInTheDocument()
  })

  test("a job that throws still ends in a report", async () => {
    window.api.deleteItems = {
      start: () => Promise.reject(new Error("IPC failed")),
      stop: () => {},
      summarize: () => new Promise(() => {}),
    }

    const { onResult } = renderProvider()

    fireEvent.click(screen.getByText("Delete Cats"))
    fireEvent.click(screen.getByText("Yes"))

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Could not delete “Cats”",
      }),
    )
    expect(
      await screen.findByText(
        "Could not delete: IPC failed.",
      ),
    ).toBeInTheDocument()
    expect(onResult).toHaveBeenCalledWith(
      expect.objectContaining({
        items: [
          expect.objectContaining({ outcome: "failed" }),
        ],
      }),
    )
  })
})
