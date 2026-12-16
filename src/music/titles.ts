/**
 * Cleaning up song titles for lookups. It imports nothing, so the server
 * functions in api/ can use it as is.
 */

/** The title without the extras streaming services add, like "- Original Mix" or "(Official Video)". */
export function plainTitle(title: string): string {
  return title
    .replace(/\s*[([][^)\]]*(official|video|audio|lyrics?|visuali[sz]er|hd|4k)[^)\]]*[)\]]/gi, '')
    .replace(/\s+[-–]\s+(original|extended|radio)( mix| edit)?\s*$/i, '')
    .replace(/\s*[([](original|extended|radio|club)( mix| edit)?[)\]]/gi, '')
    .replace(/\s+(feat|ft)\.?\s.*$/i, '')
    .trim()
}
