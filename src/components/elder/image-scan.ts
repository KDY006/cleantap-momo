'use client';

import jsQR from 'jsqr';
import type { ImageMimeType } from '@/types';

interface BarcodeResultLike {
  rawValue?: string;
}

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<BarcodeResultLike[]>;
}

interface WindowWithBarcodeDetector extends Window {
  BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
}

export interface PreparedImageScan {
  imageBase64: string;
  mimeType: ImageMimeType;
  qrText?: string;
  previewUrl: string;
}

/**
 * Giải mã QR trên canvas đã vẽ nền trắng; thử `jsQR` (có quiet-zone) trước rồi dự phòng `BarcodeDetector`.
 */
async function detectQrFromCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D
): Promise<string | undefined> {
  try {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const decoded = jsQR(imageData.data, canvas.width, canvas.height, {
      inversionAttempts: 'attemptBoth',
    });
    const decodedText = decoded?.data?.trim();
    if (decodedText) return decodedText.slice(0, 1200);
  } catch {
    // Bỏ qua nếu ảnh không phải mã QR
  }

  const win = window as WindowWithBarcodeDetector;
  if (win.BarcodeDetector) {
    try {
      const detector = new win.BarcodeDetector({ formats: ['qr_code'] });
      const codes = await detector.detect(canvas);
      const firstValue = codes.find((item) => item.rawValue?.trim())?.rawValue?.trim();
      if (firstValue) return firstValue.slice(0, 1200);
    } catch {
      // Bỏ qua nếu thiết bị không giải mã được QR cục bộ
    }
  }
  return undefined;
}

/**
 * Nén ảnh chụp màn hình hoặc ảnh mã QR về chuẩn <= 1280px (JPEG nền trắng) trên trình duyệt
 * và giải mã QR nội bộ (kèm viền trắng quiet-zone) bằng jsQR + BarcodeDetector.
 */
export async function prepareImageForScan(file: File): Promise<PreparedImageScan> {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Bác vui lòng chọn tệp hình ảnh hợp lệ.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc hình ảnh đã chọn.'));
      el.src = objectUrl;
    });

    const naturalW = img.naturalWidth || 640;
    const naturalH = img.naturalHeight || 480;
    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(naturalW, naturalH, 1));
    const width = Math.max(1, Math.round(naturalW * scale));
    const height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = naturalW > maxEdge || naturalH > maxEdge;
    ctx.drawImage(img, 0, 0, width, height);

    // Tạo bản đệm viền trắng (quiet zone) để giải mã chắc chắn cả ảnh QR cắt sát mép
    const quietPad = 32;
    const paddedCanvas = document.createElement('canvas');
    paddedCanvas.width = width + quietPad * 2;
    paddedCanvas.height = height + quietPad * 2;
    const paddedCtx = paddedCanvas.getContext('2d');
    let qrText: string | undefined;
    if (paddedCtx) {
      paddedCtx.fillStyle = '#ffffff';
      paddedCtx.fillRect(0, 0, paddedCanvas.width, paddedCanvas.height);
      paddedCtx.imageSmoothingEnabled = false;
      paddedCtx.drawImage(canvas, quietPad, quietPad);
      qrText = await detectQrFromCanvas(paddedCanvas, paddedCtx);
    }

    if (!qrText) {
      qrText = await detectQrFromCanvas(canvas, ctx);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    const base64 = dataUrl.split(',')[1] || '';
    if (!base64) {
      throw new Error('Không thể nén ảnh để kiểm tra.');
    }

    const previewUrl = URL.createObjectURL(
      await (await fetch(dataUrl)).blob()
    );

    return {
      imageBase64: base64,
      mimeType: 'image/jpeg',
      qrText,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
