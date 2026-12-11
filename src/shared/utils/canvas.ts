/**
 * Frees a canvas's pixels now instead of whenever the garbage collector
 * gets to it. iOS Safari caps the memory of all canvases together and
 * refuses new ones past it, and one canvas of a full-size export takes
 * ~34 MB (8.5 MP × 4 bytes); an export makes two or three of them.
 * The canvas is unusable afterwards.
 */
export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}
