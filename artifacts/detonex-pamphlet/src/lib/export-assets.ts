/** Client-side helpers for turning a Vite-resolved asset URL into embeddable image data
 *  for the PPTX/DOCX exporters (both need raw bytes, not just a URL). */

export interface LoadedImage {
  /** data: URI, ready for pptxgenjs `addImage({ data })`. */
  dataUri: string;
  /** Raw bytes, ready for docx `ImageRun({ data })`. */
  uint8Array: Uint8Array;
  /** Natural pixel dimensions, used to preserve aspect ratio when scaling into a fixed box. */
  width: number;
  height: number;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...Array.from(bytes.subarray(i, i + chunkSize)));
  }
  return btoa(binary);
}

function getImageDimensions(dataUri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error(`Failed to read dimensions for image`));
    img.src = dataUri;
  });
}

export async function loadImageAsset(url: string): Promise<LoadedImage> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch image asset ${url}: ${res.status}`);
  }
  const blob = await res.blob();
  const arrayBuffer = await blob.arrayBuffer();
  const uint8Array = new Uint8Array(arrayBuffer);
  const mime = blob.type || 'image/png';
  const dataUri = `data:${mime};base64,${arrayBufferToBase64(arrayBuffer)}`;
  const { width, height } = await getImageDimensions(dataUri);
  return { dataUri, uint8Array, width, height };
}

/** Fit `natural` (px) inside a `maxW`x`maxH` box (same units), preserving aspect ratio. */
export function fitWithin(
  natural: { width: number; height: number },
  maxW: number,
  maxH: number,
): { w: number; h: number } {
  const ratio = Math.min(maxW / natural.width, maxH / natural.height);
  return { w: natural.width * ratio, h: natural.height * ratio };
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
