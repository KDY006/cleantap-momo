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
 * Nén ảnh chụp màn hình hoặc ảnh mã QR về chuẩn <= 1280px (JPEG) trên trình duyệt
 * và thử giải mã QR nội bộ qua BarcodeDetector API nếu thiết bị hỗ trợ.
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

    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 640) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 480) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    let qrText: string | undefined;
    const win = window as WindowWithBarcodeDetector;
    if (win.BarcodeDetector) {
      try {
        const detector = new win.BarcodeDetector({ formats: ['qr_code'] });
        const codes = await detector.detect(canvas);
        const firstValue = codes.find((item) => item.rawValue?.trim())?.rawValue?.trim();
        if (firstValue) qrText = firstValue.slice(0, 1200);
      } catch {
        // Bỏ qua nếu thiết bị không giải mã được QR cục bộ; Gemini Multimodal vẫn đọc được ảnh
      }
    }

    if (!qrText) {
      try {
        const imageData = ctx.getImageData(0, 0, width, height);
        const decoded = jsQR(imageData.data, width, height, { inversionAttempts: 'attemptBoth' });
        const decodedText = decoded?.data?.trim();
        if (decodedText) qrText = decodedText.slice(0, 1200);
      } catch {
        // Bỏ qua nếu ảnh không chứa mã QR hợp lệ
      }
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
