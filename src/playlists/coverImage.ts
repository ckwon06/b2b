/** Turning a picture from the user's device into a small square cover that fits in localStorage. */

const COVER_SIZE = 400 // pixels on each side

/** The picture cropped to its center square and shrunk, as a JPEG data: URL. */
export async function shrinkToCover(file: Blob): Promise<string> {
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    throw new Error("That picture couldn't be opened. Try a JPEG or PNG.")
  }
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = COVER_SIZE
  canvas.height = COVER_SIZE
  canvas
    .getContext('2d')
    ?.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      COVER_SIZE,
      COVER_SIZE,
    )
  image.close()
  return canvas.toDataURL('image/jpeg', 0.85)
}
