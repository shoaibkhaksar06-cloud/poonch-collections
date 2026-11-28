import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../lib/firebase';
import type { MediaFolder } from '../types/store';

export interface CompressedProductImage {
  blob: Blob;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

export interface UploadedProductImageResult {
  imageUrl: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

export interface UploadedMediaAssetResult extends UploadedProductImageResult {
  storagePath: string;
  mimeType: string;
}

const MAX_DIMENSION_PX = 1200;
const TARGET_JPEG_QUALITY = 0.84;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          'Could not read this image format. On iPhone or Android, please choose a JPEG, PNG, or WebP photo.'
        )
      );
    };
    img.src = objectUrl;
  });
}

export async function compressProductImage(file: File): Promise<CompressedProductImage> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }

  let sourceWidth = 0;
  let sourceHeight = 0;
  let drawSource: CanvasImageSource;
  let cleanupBitmap: (() => void) | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanupBitmap = () => bitmap.close();
    } catch {
      const img = await loadImageElement(file);
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
    }
  } else {
    const img = await loadImageElement(file);
    sourceWidth = img.naturalWidth || img.width;
    sourceHeight = img.naturalHeight || img.height;
    drawSource = img;
  }

  try {
    const largest = Math.max(sourceWidth || 1, sourceHeight || 1);
    const scale = largest > MAX_DIMENSION_PX ? MAX_DIMENSION_PX / largest : 1;
    const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
    const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image optimization.');
    }

    // Fill crisp white background so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error('Image compression failed.'));
        },
        'image/jpeg',
        TARGET_JPEG_QUALITY
      );
    });

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      originalBytes: file.size,
      compressedBytes: blob.size,
    };
  } finally {
    cleanupBitmap?.();
  }
}

export async function uploadProductImage(
  file: File,
  productNameHint?: string
): Promise<UploadedProductImageResult> {
  const compressed = await compressProductImage(file);
  const slug = (productNameHint || file.name.replace(/\.[^.]+$/, '') || 'product')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'product';

  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `products/${slug}_${uniqueSuffix}.jpg`;
  const storageRef = ref(storage, storagePath);

  try {
    await uploadBytes(storageRef, compressed.blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000',
    });
    const imageUrl = await getDownloadURL(storageRef);

    return {
      imageUrl,
      width: compressed.width,
      height: compressed.height,
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('storage/unauthorized') || raw.includes('permission')) {
      throw new Error(
        'Firebase Storage upload permission denied. Verify you are signed in as the verified owner and Storage rules allow authenticated uploads to products/.'
      );
    }
    throw new Error(`Image upload failed: ${raw}`);
  }
}

export async function uploadCustomerMediaImage(
  file: File,
  folder: 'reviews' | 'complaints' | 'returns',
  nameHint?: string
): Promise<UploadedProductImageResult> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file size must be 10 MB or smaller.');
  }

  const compressed = await compressProductImage(file);
  const slug =
    (nameHint || file.name.replace(/\.[^.]+$/, '') || 'attachment')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'attachment';

  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `${folder}/${slug}_${uniqueSuffix}.jpg`;
  const storageRef = ref(storage, storagePath);

  await uploadBytes(storageRef, compressed.blob, {
    contentType: 'image/jpeg',
    cacheControl: 'public, max-age=31536000',
  });
  const imageUrl = await getDownloadURL(storageRef);

  return {
    imageUrl,
    width: compressed.width,
    height: compressed.height,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
  };
}

export async function uploadMediaAsset(
  file: File,
  folder: MediaFolder,
  nameHint?: string
): Promise<UploadedMediaAssetResult> {
  const compressed = await compressProductImage(file);
  const slug =
    (nameHint || file.name.replace(/\.[^.]+$/, '') || folder)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || folder;

  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const storagePath = `${folder}/${slug}_${uniqueSuffix}.jpg`;
  const storageRef = ref(storage, storagePath);

  try {
    await uploadBytes(storageRef, compressed.blob, {
      contentType: 'image/jpeg',
      cacheControl: 'public, max-age=31536000',
    });
    const imageUrl = await getDownloadURL(storageRef);

    return {
      imageUrl,
      storagePath,
      mimeType: 'image/jpeg',
      width: compressed.width,
      height: compressed.height,
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('storage/unauthorized') || raw.includes('permission')) {
      throw new Error(
        `Firebase Storage upload permission denied for ${folder}/. Verify you are signed in as the verified store owner.`
      );
    }
    throw new Error(`Media upload failed: ${raw}`);
  }
}

export async function deleteStorageObject(storagePath: string): Promise<void> {
  if (!storagePath || storagePath.startsWith('http')) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore already-deleted or external URL assets
  }
}

export function formatFileSizeKb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
