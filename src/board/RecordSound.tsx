import type { SoundStatus } from './useSoundCapture'

/** Turns on recording rekordbox's sound into each take, through Chrome's screen share. */
export function RecordSound({
  status,
  recording,
  onShare,
  onStop,
}: {
  status: SoundStatus
  recording: boolean
  onShare: () => void
  onStop: () => void
}) {
  return (
    <section className="take-panel watch-panel" aria-label="Take sound">
      {status.kind === 'on' ? (
        <div className="take-controls">
          <span className="take-recording">
            <span className="status-dot" />{' '}
            {recording ? 'Recording the sound' : 'Hearing your computer'}
          </span>
          <button type="button" className="button-secondary" onClick={onStop} disabled={recording}>
            Stop sound
          </button>
          <span className="take-hint">Takes you record now keep what rekordbox played.</span>
        </div>
      ) : (
        <>
          <div className="take-controls">
            <button
              type="button"
              className="button-secondary"
              onClick={onShare}
              disabled={status.kind === 'asking' || recording}
            >
              {status.kind === 'asking' ? 'Choose Entire Screen…' : 'Record the sound too'}
            </button>
            <span className="take-hint">
              So you can hear a take back. When Chrome asks, pick Entire Screen and turn on “Also
              share system audio”.
            </span>
          </div>
          {status.kind === 'problem' && (
            <p className="notice notice-error" role="alert">
              {status.message}
            </p>
          )}
        </>
      )}
    </section>
  )
}
