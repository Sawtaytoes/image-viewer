import { Menu } from "@charcuterie/ui"
import type {
  Dispatch,
  PointerEventHandler,
  RefObject,
  SetStateAction,
} from "react"
import {
  Fragment,
  memo,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react"

import FullScreenContext from "../convenience/FullScreenContext"
import FileSystemContext from "../fileBrowser/FileSystemContext"
import AddIcon from "../icons/AddIcon"
import ArrowBackIcon from "../icons/ArrowBackIcon"
import FullscreenExitIcon from "../icons/FullscreenExitIcon"
import NewWindowIcon from "../icons/NewWindowIcon"
import FolderTabStrip from "../workspace/FolderTabStrip"
import WorkspaceContext from "../workspace/WorkspaceContext"
import ImageViewerContext from "./ImageViewerContext"
import useDisplayMenuItems from "./useDisplayMenuItems"
import type { EdgeSwipePoint } from "./useEdgeSwipe"
import useEdgeSwipe from "./useEdgeSwipe"
import type { SpawnTapFeedback } from "./useTapFeedback"

const pathApi = window.api.path

const AUTO_HIDE_MS = 3000

// Thin top hit-strip that listens for the summon swipe even while the bar is
// hidden. Hovering it reveals the bar (the mouse has no implicit pointer
// capture, so the touch swipe alone leaves `+` unreachable with a mouse).
//
// `z-[1]` sits above plain column content but *below* a pane that's showing its
// gallery/menu (those elevate to `z-[2]`, see `Pane`), so the gallery's own top
// controls — the up-a-folder button especially — stay tappable instead of being
// swallowed by this strip's hover-to-reveal.
//
// In fullscreen the title bar auto-hides and the viewer fills from `top-0`
// (`ImageViewer`'s full-bleed classes), so the chrome must anchor to the very
// top too — otherwise it drew ~40px below where the viewer starts and its
// hitbox sat offset from where the controls appeared ("click them in a weird
// spot"). Windowed, it still sits below the fixed custom title bar. Tailwind
// cannot interpolate the `TITLE_BAR_HEIGHT` constant Emotion used, so the number
// lives in the custom property; `titleBarHeight.test.ts` fails if the two drift.
const TOP_ANCHOR_FULLSCREEN = "top-0"
const TOP_ANCHOR_WINDOWED = "top-(--title-bar-height)"

// It sits below the fixed custom title bar (windowed) so hover-to-reveal isn't
// swallowed by it; the top anchor is appended per-mode at render.
//
// `h-12` (48px) is a finger-sized target: the strip is also the touch tap zone
// (`onHitStripPointerUp`), and at 32px a tap on a tablet mostly landed below it.
const HIT_STRIP_CLASSES =
  "fixed left-0 z-[1] h-12 w-full touch-none"

// How far a finger may travel between press and release and still count as a
// tap on the hit strip. Anything longer is a drag, which `useEdgeSwipe` owns.
const TAP_SLOP_PX = 10

// Sits just under the fixed custom title bar rather than behind it (windowed);
// the top anchor is appended per-mode at render.
const CHROME_BAR_CLASSES =
  "fixed left-0 z-[3] flex w-full items-center gap-2 bg-surface-overlay px-2 py-1.5 touch-none transition-transform duration-[220ms] ease-[ease]"

const CHROME_BUTTON_CLASSES =
  "inline-flex flex-none cursor-pointer items-center gap-1 rounded-[5px] border-0 bg-transparent px-2.5 py-1.5 text-lg font-light text-content-primary hover:bg-intent-neutral-surface-hover"

interface RevealableChromeProps {
  // Chrome visibility lives in `ImageViewer` so the active column can outline
  // itself while the bar is up; this component owns every transition of it.
  isVisible: boolean
  setIsVisible: Dispatch<SetStateAction<boolean>>
  spawn: (request: SpawnTapFeedback) => void
  // The full-viewer element the drag-down-to-reveal gesture listens on, so the
  // swipe can start anywhere in the top portion of the screen, not just the
  // thin top strip.
  viewerRef: RefObject<HTMLDivElement | null>
}

const RevealableChrome = ({
  isVisible,
  setIsVisible,
  spawn,
  viewerRef,
}: RevealableChromeProps) => {
  const {
    addPane,
    addPaneAndFill,
    assignFolderPathToPane,
    clearPanes,
    isChromeRevealSuppressed,
    panes,
    suppressChromeReveal,
  } = useContext(WorkspaceContext)

  const { imageFilePath, leaveImageViewer } = useContext(
    ImageViewerContext,
  )

  // The legacy single-image view's folder + listing: that image lives at its
  // position in `imageFiles` of the current `filePath`, which is exactly what a
  // promoted column needs (see `onAddPane`).
  const { filePath, imageFiles } = useContext(
    FileSystemContext,
  )

  const { isFullScreen, toggleFullScreen } = useContext(
    FullScreenContext,
  )

  const [isDisplayMenuOpen, setIsDisplayMenuOpen] =
    useState(false)

  const autoHideTimerRef = useRef<number | undefined>(
    undefined,
  )
  const hitStripRef = useRef<HTMLDivElement>(null)

  const scheduleAutoHide = useCallback(() => {
    window.clearTimeout(autoHideTimerRef.current)

    autoHideTimerRef.current = window.setTimeout(() => {
      setIsVisible(false)
    }, AUTO_HIDE_MS)
  }, [setIsVisible])

  const reveal = useCallback(
    (point?: EdgeSwipePoint) => {
      setIsVisible(true)

      if (point) {
        spawn({ variant: "reveal", x: point.x, y: 16 })
      }

      scheduleAutoHide()
    },
    [scheduleAutoHide, setIsVisible, spawn],
  )

  const dismiss = useCallback(() => {
    window.clearTimeout(autoHideTimerRef.current)

    setIsVisible(false)
  }, [setIsVisible])

  // Mouse summon: actually moving the pointer over the top edge reveals the bar.
  // Closing a pane's gallery/menu unmounts it from above this strip, and Chromium
  // then fires boundary + `pointermove` events on the strip (now under a
  // stationary cursor) to refresh `:hover` — with no real motion, so movementX/Y
  // are 0. Those used to pop the chrome open on every gallery close and cover the
  // close button before a second click landed. Requiring genuine movement ignores
  // the synthetic refresh while a real hover (always moving) still summons. Touch
  // reveals via the edge swipe below, never here.
  const onHitStripPointerMove = useCallback<
    PointerEventHandler<HTMLDivElement>
  >(
    (event) => {
      if (event.pointerType !== "mouse") {
        return
      }

      // A pane's gallery/menu just closed: the browser fires a pointer event on
      // this strip (now exposed under the stationary cursor) that we must not
      // treat as a hover. See `suppressChromeReveal` in WorkspaceProvider.
      if (isChromeRevealSuppressed) {
        return
      }

      if (event.movementX === 0 && event.movementY === 0) {
        return
      }

      reveal()
    },
    [isChromeRevealSuppressed, reveal],
  )

  // Touch summon, part one: a tap on the top strip reveals the bar. The strip
  // sits over the image and is `touch-none`, so before this a tap on the top
  // edge was swallowed and did nothing at all. Only a touch or pen counts —
  // the mouse keeps its movement-gated hover above (2026-06-04 decision) — and
  // only a tap: a press that travelled is a drag, and a drag is the edge swipe's.
  const tapStartRef = useRef<{
    x: number
    y: number
  } | null>(null)

  const onHitStripPointerDown = useCallback<
    PointerEventHandler<HTMLDivElement>
  >((event) => {
    tapStartRef.current =
      event.pointerType === "mouse"
        ? null
        : { x: event.clientX, y: event.clientY }
  }, [])

  const onHitStripPointerUp = useCallback<
    PointerEventHandler<HTMLDivElement>
  >(
    (event) => {
      const tapStart = tapStartRef.current

      tapStartRef.current = null

      if (
        !tapStart ||
        event.pointerType === "mouse" ||
        isChromeRevealSuppressed ||
        Math.hypot(
          event.clientX - tapStart.x,
          event.clientY - tapStart.y,
        ) > TAP_SLOP_PX
      ) {
        return
      }

      reveal({ x: event.clientX })
    },
    [isChromeRevealSuppressed, reveal],
  )

  // Keep the bar up while the pointer is over it; reschedule the hide on leave.
  const cancelAutoHide = useCallback(() => {
    window.clearTimeout(autoHideTimerRef.current)

    setIsVisible(true)
  }, [setIsVisible])

  const onReveal = useCallback(
    (point: EdgeSwipePoint) => {
      reveal(point)
    },
    [reveal],
  )

  // Touch summon: a downward drag that starts anywhere in the top ~40% of the
  // viewer reveals the bar (an upward drag dismisses it). Listening on the whole
  // viewer — not just the thin top strip — makes the queue far easier to pull up
  // by touch. Gestures that start inside a pane's gallery/menu are ignored so
  // they don't fight that overlay's own scrolling/taps (see `useEdgeSwipe`).
  useEdgeSwipe({
    domElementRef: viewerRef,
    edgeRatio: 0.4,
    onDismiss: dismiss,
    onReveal,
  })

  // Show briefly on open so the controls are discoverable, then auto-hide.
  useEffect(() => {
    scheduleAutoHide()

    return () => {
      window.clearTimeout(autoHideTimerRef.current)
    }
  }, [scheduleAutoHide])

  const goToFolders = useCallback(() => {
    clearPanes()

    leaveImageViewer()
  }, [clearPanes, leaveImageViewer])

  const onAddPane = useCallback(() => {
    // Adding a column from the legacy single-image view would otherwise DROP
    // that image: `hasLegacyColumn` (in `ImageViewer`) is `panes.length === 0 &&
    // imageFilePath`, so the instant the first pane appears the single-image
    // column unmounts and the image "doesn't count". Promote it to a real column
    // first — queue its folder, positioned on the exact image — then add the
    // requested new column and clear the now-promoted legacy image.
    if (imageFilePath && panes.length === 0) {
      const legacyPane = addPane()

      const legacyIndex = imageFiles.findIndex(
        ({ path }) => path === imageFilePath,
      )

      assignFolderPathToPane(
        legacyPane.id,
        {
          name: pathApi.basename(filePath),
          path: filePath,
        },
        Math.max(0, legacyIndex),
        imageFilePath,
      )

      leaveImageViewer()
    }

    addPaneAndFill()

    reveal()
  }, [
    addPane,
    addPaneAndFill,
    assignFolderPathToPane,
    filePath,
    imageFilePath,
    imageFiles,
    leaveImageViewer,
    panes.length,
    reveal,
  ])

  const openDisplayMenu = useCallback(() => {
    // Keep the bar up while the menu is open (the fullscreen overlay sits above
    // it anyway) so it's still there when the menu closes.
    window.clearTimeout(autoHideTimerRef.current)

    setIsDisplayMenuOpen(true)
  }, [])

  const closeDisplayMenu = useCallback(() => {
    setIsDisplayMenuOpen(false)

    // Same hover-reveal suppression the pane menus use: closing the overlay from
    // under a stationary cursor would otherwise re-pop the bar.
    suppressChromeReveal()

    scheduleAutoHide()
  }, [scheduleAutoHide, suppressChromeReveal])

  // `Menu` dismisses itself when a row is chosen, but the chrome bar has to be
  // put away too — so spawning runs the same close path a dismiss does.
  const displayMenuItems = useDisplayMenuItems({
    onSpawn: closeDisplayMenu,
  })

  const topAnchorClass = isFullScreen
    ? TOP_ANCHOR_FULLSCREEN
    : TOP_ANCHOR_WINDOWED

  return (
    <Fragment>
      <div
        className={`${HIT_STRIP_CLASSES} ${topAnchorClass}`}
        onPointerDown={onHitStripPointerDown}
        onPointerMove={onHitStripPointerMove}
        onPointerUp={onHitStripPointerUp}
        ref={hitStripRef}
      >
        {!isVisible && (
          // Faint pill hinting the bar can be pulled/hovered down; only shown
          // while the bar is hidden so it doesn't sit on top of the revealed
          // chrome. Sized up so it's an obvious grab target for the
          // drag-down-to-reveal gesture
          // (`docs/decisions/2026-06-30-queue-is-summonable-by-touch.md`).
          <div className="absolute top-2 left-1/2 h-1.5 w-16 -translate-x-1/2 rounded-[3px] bg-border-strong" />
        )}
      </div>

      {/* The bar slides out of view rather than unmounting, and the transform is
          one of two static classes — a `translate-y-[${…}]` built at runtime is
          text Tailwind never scans, so the bar would simply never move. */}
      <div
        className={`${CHROME_BAR_CLASSES} ${topAnchorClass} ${
          isVisible ? "translate-y-0" : "-translate-y-full"
        }`}
        onPointerDown={scheduleAutoHide}
        onPointerEnter={cancelAutoHide}
        onPointerLeave={scheduleAutoHide}
      >
        <button
          className={CHROME_BUTTON_CLASSES}
          onClick={goToFolders}
          type="button"
        >
          <ArrowBackIcon />
          Folders
        </button>

        <div className="min-w-0 flex-auto">
          <FolderTabStrip />
        </div>

        <button
          aria-label="Add column"
          className={CHROME_BUTTON_CLASSES}
          onClick={onAddPane}
          type="button"
        >
          <AddIcon />
        </button>

        {/* This button had a `title` too, and it is the one place in the sweep
            where the tooltip did NOT survive — `Menu` and `Tooltip` cannot
            share a trigger in `@charcuterie/ui@0.2.0`.

            Both are slot components built on `useClonedChild`, which is a bare
            `cloneElement` with no ref merge and no prop merge. Nesting them
            either way round means the outer one clones the *inner component*,
            whose prop list is closed, so every reference prop and the ref are
            dropped — silently, with a green typecheck and a tip that simply
            never opens. Chaining them through a forwarding adapter does not
            help either: the second clone overwrites the first one's `ref`, and
            that ref is what floating-ui positions against.

            The menu wins because its name depends on this button.
            `useRole(context, { role: "menu" })` puts `aria-labelledby` on the
            panel pointing here, and `aria-labelledby` beats `aria-label` — so
            the button's name IS the menu's name. Losing the tip costs little:
            it was a native `title`, invisible on touch, and a menu that lists
            the displays by name explains itself better than a sentence about
            it did. Reported for M6f alongside the `Field`/`Tooltip` pair. */}
        <Menu
          isVisible={isDisplayMenuOpen}
          items={displayMenuItems}
          onDismiss={closeDisplayMenu}
          placement="bottom-end"
          trigger={
            <button
              aria-label="Spawn window on another display"
              className={CHROME_BUTTON_CLASSES}
              onClick={openDisplayMenu}
              type="button"
            >
              <NewWindowIcon />
            </button>
          }
        />

        {/* Fullscreen exit lives here only while fullscreen: the title bar —
            which normally owns this control — stands down when the viewer is
            open in fullscreen so a single bar summons (see `TitleBar`), so
            without this the only touch way out of fullscreen would be to leave
            the viewer first. Windowed, the title bar's own control is reachable,
            so this stays hidden to avoid a duplicate. */}
        {isFullScreen && (
          <button
            aria-label="Exit fullscreen"
            className={CHROME_BUTTON_CLASSES}
            onClick={toggleFullScreen}
            type="button"
          >
            <FullscreenExitIcon />
          </button>
        )}
      </div>
    </Fragment>
  )
}

const MemoizedRevealableChrome = memo(RevealableChrome)

export default MemoizedRevealableChrome
