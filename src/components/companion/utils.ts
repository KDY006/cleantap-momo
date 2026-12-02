import type { AlertRow } from '@/types';

const CATEGORY_LABELS_VI: Record<string, string> = {
  SAFE: 'Nội dung an toàn',
  FAKE_GOVERNMENT_APK: 'Giả mạo cơ quan nhà nước / VNeID (.apk)',
  FAKE_BANK_PHISHING: 'Giả mạo ngân hàng / Ví điện tử',
  SCAM_RECOVERY_FRAUD: 'Giả mạo dịch vụ thu hồi tiền treo',
  HIGH_YIELD_INVESTMENT_SCAM: 'Đầu tư lãi suất cao bất thường',
  FAKE_JOB_TASK_SCAM: 'Tuyển CTV / Chốt đơn ảo',
  MIRACLE_MEDICINE_SCAM: 'Quảng cáo thuốc thổi phồng công dụng',
  FAKE_PRIZE_SUBSIDY_SCAM: 'Giả mạo trúng thưởng / Trợ cấp',
  CHEAP_TRAVEL_DEPOSIT_SCAM: 'Du lịch / Đặt phòng giá rẻ bất thường',
  TYPOSQUATTING_OR_SHORTLINK: 'Tên miền nhái thương hiệu / Link ẩn đích',
  MALWARE_APK_DOWNLOAD: 'Tệp cài đặt lạ (.apk / .exe)',
  VISHING_CALL_SCAM: 'Cuộc gọi nghi giả danh / Ép chuyển tiền',
  SUSPICIOUS_IMAGE_OR_QR: 'Ảnh chụp / Mã QR đáng ngờ',
  ACCOUNT_TRANSFER_SCAM: 'Yêu cầu chuyển khoản / SĐT nghi vấn',
  OTHER_SUSPICIOUS: 'Dấu hiệu rủi ro tài chính',
};

/**
 * Chuyển mã danh mục rủi ro từ AI thành nhãn tiếng Việt trung tính, dễ hiểu.
 */
export function getCategoryLabelVi(category: string): string {
  if (!category) return 'Dấu hiệu cần kiểm tra';
  const normalized = category.trim().toUpperCase();
  return CATEGORY_LABELS_VI[normalized] ?? 'Dấu hiệu rủi ro tài chính';
}

/**
 * Định dạng thời gian tương đối bằng tiếng Việt ("Vừa xong", "2 phút trước"...).
 */
export function formatRelativeTimeVi(isoTimestamp: string, nowMs: number): string {
  if (!nowMs || nowMs <= 0) {
    return 'Vừa xong';
  }

  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) {
    return 'Vừa xong';
  }

  const diffSeconds = Math.max(0, Math.floor((nowMs - parsed) / 1000));

  if (diffSeconds < 45) {
    return 'Vừa xong';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} phút trước`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} giờ trước`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'Hôm qua';
  }
  if (diffDays < 7) {
    return `${diffDays} ngày trước`;
  }

  const date = new Date(parsed);
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Định dạng giờ chi tiết (HH:mm dd/MM) dùng cho tooltip.
 */
export function formatExactTimeVi(isoTimestamp: string): string {
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return '';
  return new Date(parsed).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

export interface SanitizedTargetPreview {
  display: string;
  isUrl: boolean;
  label: string;
}

/**
 * Làm sạch và rút gọn target_value để hiển thị an toàn (không tạo liên kết bấm trực tiếp).
 * Đảm bảo ẩn query string nhạy cảm nếu có và giữ gọn giao diện.
 */
export function formatTargetSnippet(targetValue: string): SanitizedTargetPreview {
  const cleaned = targetValue
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return {
      display: 'Nội dung đã được tạm ẩn để bảo vệ',
      isUrl: false,
      label: 'Nội dung kiểm tra',
    };
  }

  const looksLikeUrl =
    /^https?:\/\//i.test(cleaned) ||
    /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(cleaned);

  if (looksLikeUrl) {
    try {
      const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      const parsed = new URL(candidate);
      const safePath = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
      const combined = `${parsed.hostname}${safePath}`;
      const truncated = combined.length > 64 ? `${combined.slice(0, 61)}...` : combined;
      return {
        display: truncated,
        isUrl: true,
        label: 'Địa chỉ đã được chặn/kiểm tra',
      };
    } catch {
      const truncated = cleaned.length > 64 ? `${cleaned.slice(0, 61)}...` : cleaned;
      return {
        display: truncated,
        isUrl: true,
        label: 'Địa chỉ đã được chặn/kiểm tra',
      };
    }
  }

  const truncated = cleaned.length > 72 ? `${cleaned.slice(0, 69)}...` : cleaned;
  return {
    display: `“${truncated}”`,
    isUrl: false,
    label: 'Chủ đề cần hỗ trợ',
  };
}

/**
 * Trả về AI Empathy Script từ alert, kèm kịch bản mẫu ấm áp nếu trường empathy_tip trống.
 */
export function getEmpathyScript(alert: AlertRow, elderName: string): string {
  if (alert.empathy_tip && alert.empathy_tip.trim().length > 0) {
    return alert.empathy_tip.trim();
  }

  if (alert.alert_type === 'ELDER_HELP_REQUEST') {
    return `${elderName} đã rất cẩn thận khi chủ động gửi nhờ bạn xem giúp. Hãy gọi điện khen ${elderName} làm đúng cách và cùng ${elderName} kiểm tra nhẹ nhàng nhé.`;
  }

  return `${elderName} có thể vừa nhận được tin nhắn hoặc cuộc gọi lạ gây lo lắng. Hãy gọi hỏi thăm bình tĩnh, trấn an rằng Chạm An Tâm đã chặn giúp an toàn và tuyệt đối không trách mắng nhé.`;
}

/**
 * Định dạng bộ đếm thời gian cuộc gọi dạng MM:SS (00:01, 00:02...).
 */
export function formatCallDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
