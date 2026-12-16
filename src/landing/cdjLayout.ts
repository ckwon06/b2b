/** Where the parts of the drawn CDJ (Cdj.tsx) sit in its 600 × 860 box, for the landing page. */

export const CDJ_SIZE = { width: 600, height: 860 }
/** Where the jog wheel's centre sits in the box, and the centre label's diameter, in px. */
export const CDJ_JOG = { x: 300, y: 600, labelDiameter: 108 }
/** The middle of the display, where the hot-cue cards fly out from. */
export const CDJ_DISPLAY_CENTRE = { x: 300, y: 160 }

/** The eight hot cues: their letters and colours, as on the real pads. */
export const HOT_CUES = [
  { letter: 'A', colour: '#ff3b5c' },
  { letter: 'B', colour: '#22c3e6' },
  { letter: 'C', colour: '#4ade52' },
  { letter: 'D', colour: '#f0a6ff' },
  { letter: 'E', colour: '#36d07a' },
  { letter: 'F', colour: '#ffb02e' },
  { letter: 'G', colour: '#3b6bff' },
  { letter: 'H', colour: '#e8e23a' },
]
