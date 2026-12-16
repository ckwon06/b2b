import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '../auth/useAccount'
import { supabase } from '../auth/supabase'
import { loadSound } from '../board/takeSound'
import type { KeptTake } from '../board/takes'
import { CheckIcon, ShareIcon } from '../layout/Icons'
import type { Playlist, Song } from '../playlists/playlists'
import { Modal } from '../playlists/Transitions'
import { ShareError, shareLink, shareTransition } from './shares'

type ShareState =
  | { kind: 'idle' }
  | { kind: 'signIn' }
  | { kind: 'sharing' }
  | { kind: 'shared'; link: string; copied: boolean; open: boolean }
  | { kind: 'problem'; message: string }

/** How long the share icon shows its check mark after copying the link. */
const COPIED_MS = 2000

/**
 * A share icon for a transition: one tap copies a link to it, and the icon turns into a check
 * mark, like sharing a song on Spotify. A popup shows the link only when the browser won't let
 * b2b copy it. Sharing needs an account, so strangers can't fill b2b's database.
 */
export function useShareButton({
  playlist,
  take,
  from,
  to,
}: {
  playlist: Playlist
  take: KeptTake
  from: Song
  to: Song
}) {
  const { status, account } = useAccount()
  const [state, setState] = useState<ShareState>({ kind: 'idle' })

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link)
      setState({ kind: 'shared', link, copied: true, open: false })
    } catch {
      setState({ kind: 'shared', link, copied: false, open: true }) // show the link to copy by hand
    }
  }

  const copied = state.kind === 'shared' && state.copied
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(
      () =>
        setState((current) =>
          current.kind === 'shared' ? { ...current, copied: false } : current,
        ),
      COPIED_MS,
    )
    return () => clearTimeout(timer)
  }, [copied])

  const share = async () => {
    if (state.kind === 'shared') return copy(state.link) // shared already: copy the same link again
    if (!supabase || status !== 'signedIn' || !account) {
      setState({ kind: 'signIn' })
      return
    }
    setState({ kind: 'sharing' })
    try {
      const sound = take.sound ? await loadSound(take.sound.id).catch(() => null) : null
      const id = await shareTransition(supabase, {
        ownerId: account.id,
        sharedBy: account.djName ?? account.firstName,
        playlist,
        take,
        from,
        to,
        sound,
      })
      await copy(shareLink(window.location.origin, id))
    } catch (error) {
      setState({
        kind: 'problem',
        message:
          error instanceof ShareError
            ? error.message
            : "The transition couldn't be shared. Try again.",
      })
    }
  }

  const close = () =>
    setState((current) =>
      current.kind === 'shared' ? { ...current, open: false } : { kind: 'idle' },
    )

  const label = state.kind === 'sharing' ? 'Sharing…' : copied ? 'Link copied' : 'Share'
  const shareButton = (
    <button
      type="button"
      className={copied ? 'share-icon-button share-icon-copied' : 'share-icon-button'}
      onClick={() => void share()}
      disabled={state.kind === 'sharing'}
      aria-label={label}
      title={label}
    >
      {copied ? <CheckIcon size={18} /> : <ShareIcon size={18} />}
      <span className="share-status" role="status">
        {copied ? 'Link copied' : ''}
      </span>
    </button>
  )

  const popup =
    state.kind === 'shared' && state.open ? (
      <Modal label="Share transition" onClose={close} small>
        <h2 className="transition-title">Copy this link</h2>
        <p className="take-hint">
          This browser didn't let b2b copy it. Anyone with the link sees this playlist with “
          {take.name}” ready to play.
        </p>
        <div className="share-link-row">
          <input
            className="share-link"
            value={state.link}
            readOnly
            aria-label="Link to this transition"
            onFocus={(event) => event.target.select()}
          />
          <button type="button" className="button-primary" onClick={() => void copy(state.link)}>
            {state.copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </Modal>
    ) : state.kind === 'signIn' ? (
      <Modal label="Sign in to share" onClose={close} small>
        <h2 className="transition-title">Sign in to share</h2>
        <p className="take-hint">Sharing puts the transition online, so it needs a b2b account.</p>
        <Link to="/login" className="button-primary">
          Sign in
        </Link>
      </Modal>
    ) : state.kind === 'problem' ? (
      <Modal label="Couldn't share" onClose={close} small>
        <h2 className="transition-title">Couldn't share</h2>
        <p className="notice notice-error" role="alert">
          {state.message}
        </p>
        <button type="button" className="button-primary" onClick={() => void share()}>
          Try again
        </button>
      </Modal>
    ) : null

  return { shareButton, sharePopup: popup }
}
