/** The words of a heading, each with whether it's a grey word (written with a leading ~). */
export function headlineWords(text: string): { word: string; muted: boolean }[] {
  return text
    .split(' ')
    .filter(Boolean)
    .map((word) =>
      word.startsWith('~') ? { word: word.slice(1), muted: true } : { word, muted: false },
    )
}
