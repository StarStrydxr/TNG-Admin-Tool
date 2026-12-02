/**
 * Zoom for the relations map, as buttons — the wheel works too, but not everyone has one or
 * wants to use it, and the level should be visible. The percentage resets to 100%.
 */

interface ZoomControlsProps {
  readonly zoom: number;
  readonly onZoomIn: () => void;
  readonly onZoomOut: () => void;
  readonly onReset: () => void;
  readonly onFit: () => void;
  readonly min: number;
  readonly max: number;
}

const BUTTON =
  'grid h-8 min-w-8 place-items-center px-2 text-sm text-ash-300 transition-colors hover:bg-void-800 hover:text-ash-100 disabled:cursor-not-allowed disabled:opacity-40';

export function ZoomControls({ zoom, onZoomIn, onZoomOut, onReset, onFit, min, max }: ZoomControlsProps) {
  return (
    <div className="absolute right-3 top-3 flex items-stretch divide-x divide-void-700 rounded-md border border-void-700 bg-void-900">
      <button type="button" className={BUTTON} onClick={onZoomOut} disabled={zoom <= min + 1e-6} aria-label="Zoom out" title="Zoom out (−)">
        −
      </button>
      <button type="button" className={`${BUTTON} w-14 tabular-nums`} onClick={onReset} title="Back to 100% (0)" aria-label={`Zoom ${Math.round(zoom * 100)} percent. Reset to 100 percent`}>
        {Math.round(zoom * 100)}%
      </button>
      <button type="button" className={BUTTON} onClick={onZoomIn} disabled={zoom >= max - 1e-6} aria-label="Zoom in" title="Zoom in (+)">
        +
      </button>
      <button type="button" className={BUTTON} onClick={onFit} title="Fit everything in view (F)">
        Fit
      </button>
    </div>
  );
}
