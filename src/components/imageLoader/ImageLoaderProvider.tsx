import {
  memo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
} from "react"
import {
  createStateObservable,
  dispatchReduxAction,
  getState,
  reduxObservable$,
} from "./createdReduxObservable"
import createReferenceCounter from "./createReferenceCounter"
import ImageLoaderContext, {
  type ImageLoaderContextValue,
} from "./ImageLoaderContext"
import {
  addFilePath,
  removeFilePath,
  type VisibilityPayload,
} from "./imageLoaderActions"

// Lives beside the store it evicts from, for as long as the window does.
const referenceCounter = createReferenceCounter({
  getIsLoaderHolding: (filePath) =>
    Object.values(getState()).some(
      (slice) => filePath in slice,
    ),
  onLastRelease: ({ filePath }) => {
    dispatchReduxAction(removeFilePath({ filePath }))
  },
})

interface ImageLoaderProviderProps {
  children: ReactNode
}

const ImageLoaderProvider = ({
  children,
}: ImageLoaderProviderProps) => {
  useEffect(() => {
    const subscriber = reduxObservable$.subscribe()

    return () => {
      subscriber.unsubscribe()
    }
  }, [])

  const updateImageVisibility = useCallback(
    ({ filePath, isVisible }: VisibilityPayload) => {
      dispatchReduxAction(
        addFilePath({
          filePath,
          isVisible,
        }),
      )
    },
    [],
  )

  const imageLoaderProviderValue: ImageLoaderContextValue =
    useMemo(
      () => ({
        createStateObservable,
        // A holder (an open folder pane, the full-screen viewer) retains a path
        // while it needs the cached blob alive and releases it when done. The
        // blob is evicted once the last holder releases. This is orthogonal to
        // `updateImageVisibility`, which drives lazy loading and queue order.
        releaseImage: referenceCounter.release,
        retainImage: referenceCounter.retain,
        updateImageVisibility,
      }),
      [updateImageVisibility],
    )

  return (
    <ImageLoaderContext.Provider
      value={imageLoaderProviderValue}
    >
      {children}
    </ImageLoaderContext.Provider>
  )
}

const MemoizedImageViewerProvider = memo(
  ImageLoaderProvider,
)

export default MemoizedImageViewerProvider
