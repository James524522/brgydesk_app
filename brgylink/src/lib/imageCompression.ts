import { FIELD_LIMITS } from '../types/barangay';

export interface CompressedIdResult {
  dataUrl: string;
  byteLength: number;
  width: number;
  height: number;
}

/**
 * Compresses a smartphone photo or scanned ID file on-device using an HTML5 canvas
 * so it stays well within Firestore's document size limits while remaining legible for staff review.
 */
export async function compressIdImage(file: File): Promise<CompressedIdResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pumili ti balido a retrato (JPG, PNG, wenno WEBP).');
  }

  const imageBitmap = await loadImageFromFile(file);
  const maxEdge = 960;
  let targetWidth = imageBitmap.width;
  let targetHeight = imageBitmap.height;

  if (targetWidth > maxEdge || targetHeight > maxEdge) {
    const ratio = Math.min(maxEdge / targetWidth, maxEdge / targetHeight);
    targetWidth = Math.round(targetWidth * ratio);
    targetHeight = Math.round(targetHeight * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Saan a mabalin ti panagproseso ti retrato iti daytoy a browser.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);

  let quality = 0.76;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > FIELD_LIMITS.idImageDataUrlMax - 40000 && quality > 0.32) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > FIELD_LIMITS.idImageDataUrlMax) {
    throw new Error(
      'Dakkel unay pay laeng ti retrato. Padasen ti mangala ti nasaysayaat ken as-asideg a retrato ti ID.'
    );
  }

  return {
    dataUrl,
    byteLength: Math.round((dataUrl.length * 3) / 4),
    width: targetWidth,
    height: targetHeight,
  };
}

/**
 * Compresses Developer-uploaded background banners or barangay seals to fit
 * comfortably within Firestore's 350KB string limit while keeping sharp display quality.
 */
export async function compressMediaImage(
  file: File,
  maxEdge = 1280,
  maxChars = 330000
): Promise<CompressedIdResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pumili ti balido a retrato (JPG, PNG, wenno WEBP).');
  }

  const imageBitmap = await loadImageFromFile(file);
  let targetWidth = imageBitmap.width;
  let targetHeight = imageBitmap.height;

  if (targetWidth > maxEdge || targetHeight > maxEdge) {
    const ratio = Math.min(maxEdge / targetWidth, maxEdge / targetHeight);
    targetWidth = Math.round(targetWidth * ratio);
    targetHeight = Math.round(targetHeight * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Saan a mabalin ti panagproseso ti retrato iti daytoy a browser.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(imageBitmap, 0, 0, targetWidth, targetHeight);

  let quality = 0.82;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > maxChars && quality > 0.34) {
    quality -= 0.08;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > maxChars) {
    // Downscale dimensions once more for very large photos
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.round(targetWidth * 0.7);
    smallerCanvas.height = Math.round(targetHeight * 0.7);
    const smallCtx = smallerCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#ffffff';
      smallCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
      smallCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.65);
      targetWidth = smallerCanvas.width;
      targetHeight = smallerCanvas.height;
    }
  }

  if (dataUrl.length > 348000) {
    throw new Error(
      'Dakkel unay ti retrato para iti database. Pumili ti basbassit a file (< 3 MB) wenno agusar ti image URL.'
    );
  }

  return {
    dataUrl,
    byteLength: Math.round((dataUrl.length * 3) / 4),
    width: targetWidth,
    height: targetHeight,
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Saan a mabasa ti napili a retrato.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Saan a suportado a pormat ti retrato.'));
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
