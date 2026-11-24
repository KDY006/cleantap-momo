import { normalizeAIAnalysisResult } from '@/lib/gemini';
import {
  createServerSupabaseClient,
  DEFAULT_DEVICE_ID,
  SUPABASE_TABLES,
} from '@/lib/supabase';
import type {
  AIAnalysisResult,
  AlertInsert,
  AnalysisSource,
  InputType,
  ScamCategory,
  UrlCacheInsert,
  UrlCacheRow,
} from '@/types';

/**
 * Danh sách tên miền chính thức trong Whitelist Lớp 1 (<10ms).
 * Chỉ khớp tên miền chính xác hoặc tên miền con hợp lệ (`hostname === d || hostname.endsWith('.' + d)`).
 */
export const SAFE_DOMAIN_WHITELIST = [
  'vnexpress.net',
  'tuoitre.vn',
  'momo.vn',
  'vietcombank.com.vn',
  'dichvucong.gov.vn',
] as const;

/** Từ khóa nhận diện kịch bản giả mạo cơ quan nhà nước / VNeID trong link cài .apk */
const GOVERNMENT_APK_KEYWORDS = [
  'vneid',
  'dichvucong',
  'congan',
  'thue',
  'evn',
  'bhxh',
] as const;

const MAX_HTML_BYTES = 100 * 1024; // ~100KB
const MAX_EXTRACTED_CHARS = 3000;
const MAX_FETCH_TIMEOUT_MS = 3000;

export interface NormalizedUrlResult {
  normalizedUrl: string;
  parsedUrl: URL;
}

export interface Layer1Evaluation {
  result: AIAnalysisResult;
  source: Extract<AnalysisSource, 'RULE_LAYER_1' | 'WHITELIST'>;
}

/**
 * Chuẩn hóa đường link đầu vào:
 * - Cắt khoảng trắng đầu/cuối
 * - Từ chối các scheme nguy hiểm không phải http/https (javascript:, data:, file:, ...)
 * - Tự thêm `https://` nếu người dùng dán thiếu giao thức
 * - Chuyển hostname về chữ thường, kiểm tra định dạng hợp lệ
 */
export function normalizeUrl(rawInput: string): NormalizedUrlResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Đường link không được để trống.');
  }

  // Từ chối chuỗi chứa khoảng trắng bên trong
  if (/\s/.test(trimmed)) {
    throw new Error('Đường link chứa khoảng trắng không hợp lệ.');
  }

  // Nếu có scheme rõ ràng nhưng không phải http:// hoặc https:// thì từ chối
  const hasExplicitScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const hasHttpScheme = /^https?:\/\//i.test(trimmed);
  if (hasExplicitScheme && !hasHttpScheme) {
    throw new Error('Chỉ hỗ trợ kiểm tra đường link http hoặc https.');
  }

  const candidate = hasHttpScheme ? trimmed : `https://${trimmed}`;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    throw new Error('Định dạng đường link không hợp lệ.');
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ giao thức http hoặc https.');
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  if (
    !hostname ||
    hostname.startsWith('.') ||
    hostname.endsWith('.') ||
    hostname.includes('..') ||
    (hostname !== 'localhost' && !hostname.includes('.'))
  ) {
    throw new Error('Tên miền trong đường link không hợp lệ.');
  }

  // Chuẩn hóa hostname viết thường và bỏ dấu `/` dư ở root để cache đồng nhất
  const hostWithPort = parsedUrl.port
    ? `${hostname}:${parsedUrl.port}`
    : hostname;
  const normalizedUrl =
    parsedUrl.pathname === '/' && !parsedUrl.search
      ? `${parsedUrl.protocol}//${hostWithPort}`
      : `${parsedUrl.protocol}//${hostWithPort}${parsedUrl.pathname}${parsedUrl.search}`;

  return { normalizedUrl, parsedUrl };
}

/**
 * Kiểm tra tên miền có thuộc Whitelist chính thống không.
 * TUYỆT ĐỐI không khớp tên miền nhái kiểu `dichvucong-vneid-capnhat.xyz` hay `vcb-xacthuc-sinhtrachoc.com`.
 */
export function isWhitelistedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return SAFE_DOMAIN_WHITELIST.some(
    (domain) => lower === domain || lower.endsWith(`.${domain}`)
  );
}

/**
 * Kiểm tra đường link có dẫn trực tiếp đến tệp cài đặt `.apk` hoặc `.exe`
 * ngoài kho ứng dụng chính thức Google Play (`play.google.com`) hay không.
 */
export function isDirectInstallerUrl(parsedUrl: URL): boolean {
  const hostname = parsedUrl.hostname.toLowerCase();
  if (hostname === 'play.google.com') {
    return false;
  }

  const lowerPath = parsedUrl.pathname.toLowerCase();
  const lowerSearch = parsedUrl.search.toLowerCase();

  if (/\.(apk|exe)$/i.test(lowerPath)) {
    return true;
  }

  // Bắt cả link tải dạng ?file=VNeID.apk hoặc ?download=/app.exe
  if (/[=&/][^=&/]+\.(apk|exe)(?:$|&)/i.test(lowerSearch)) {
    return true;
  }

  return false;
}

/**
 * Lớp 1 tức thì (<10ms):
 * 1) Chặn tuyệt đối link tải trực tiếp `.apk` / `.exe` ngoài `play.google.com`
 * 2) Cho phép tức thì các tên miền nằm trong Whitelist chính thống
 */
export function evaluateLayer1Url(
  parsedUrl: URL,
  normalizedUrl: string
): Layer1Evaluation | null {
  if (isDirectInstallerUrl(parsedUrl)) {
    const lowerFullUrl = normalizedUrl.toLowerCase();
    const isFakeGovernment = GOVERNMENT_APK_KEYWORDS.some((kw) =>
      lowerFullUrl.includes(kw)
    );
    const category: ScamCategory = isFakeGovernment
      ? 'FAKE_GOVERNMENT_APK'
      : 'MALWARE_APK_DOWNLOAD';

    const result: AIAnalysisResult = isFakeGovernment
      ? {
          risk_score: 98,
          risk_level: 'HIGH',
          category,
          is_apk_or_malware: true,
          action: 'BLOCK_AND_NOTIFY_COMPANION',
          friendly_explanation_elder:
            'Trang web này có dấu hiệu giả mạo cơ quan nhà nước để tải phần mềm lạ vào điện thoại của bác. CleanTap đã chặn ngay lại để bảo vệ an toàn tài chính cho bác.',
          companion_alert_title:
            'Đã chặn đường link giả mạo cơ quan nhà nước tải ứng dụng lạ',
          companion_empathy_tip:
            'Bác có thể vừa nhận cuộc gọi hoặc tin nhắn lạ yêu cầu cài ứng dụng định danh, dịch vụ công. Bạn hãy gọi hỏi thăm nhẹ nhàng, tránh trách mắng để bác yên tâm chia sẻ nhé.',
        }
      : {
          risk_score: 98,
          risk_level: 'HIGH',
          category,
          is_apk_or_malware: true,
          action: 'BLOCK_AND_NOTIFY_COMPANION',
          friendly_explanation_elder:
            'Đường link này dẫn đến tệp cài đặt lạ ngoài kho ứng dụng chính thức, có dấu hiệu rủi ro tài chính cao. CleanTap đã chặn lại ngay để bảo vệ điện thoại của bác.',
          companion_alert_title:
            'Đã chặn đường link tải tệp cài đặt lạ có rủi ro cao',
          companion_empathy_tip:
            'Bác vừa bấm vào một đường link tự động tải tệp cài đặt không rõ nguồn gốc. Bạn hãy gọi hỏi thăm nhẹ nhàng xem có ai vừa gửi link nhờ bác bấm vào không nhé.',
        };

    return {
      result,
      source: 'RULE_LAYER_1',
    };
  }

  if (isWhitelistedHostname(parsedUrl.hostname)) {
    return {
      result: {
        risk_score: 5,
        risk_level: 'LOW',
        category: 'SAFE',
        is_apk_or_malware: false,
        action: 'ALLOW',
        friendly_explanation_elder:
          'Trang web này thuộc danh sách nguồn tin cậy chính thức, bác có thể yên tâm xem tiếp nhé.',
        companion_alert_title: 'Trang web chính thống an toàn',
        companion_empathy_tip:
          'Không cần hành động gì, bác đang truy cập nguồn thông tin an toàn.',
      },
      source: 'WHITELIST',
    };
  }

  return null;
}

/**
 * Kiểm tra hostname có phải địa chỉ nội bộ / private network để tránh SSRF khi trích xuất HTML.
 */
function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // IPv4 private / loopback / link-local ranges
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }

  return false;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : ' ';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : ' ';
    });
}

function extractReadableTextFromHtml(html: string): string {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch
    ? decodeHtmlEntities(titleMatch[1]).replace(/\s+/g, ' ').trim()
    : '';

  const descMatch =
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i.exec(
      html
    ) ??
    /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i.exec(
      html
    );
  const description = descMatch
    ? decodeHtmlEntities(descMatch[1]).replace(/\s+/g, ' ').trim()
    : '';

  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  const bodyText = decodeHtmlEntities(stripped).replace(/\s+/g, ' ').trim();

  const parts: string[] = [];
  if (title) {
    parts.push(`Tiêu đề trang: ${title}`);
  }
  if (description) {
    parts.push(`Mô tả: ${description}`);
  }
  if (bodyText) {
    parts.push(`Nội dung: ${bodyText}`);
  }

  return parts.join('\n').slice(0, MAX_EXTRACTED_CHARS).trim();
}

/**
 * Trích xuất văn bản an toàn từ URL đích với timeout cứng <= 3000ms và giới hạn ~100KB.
 * Nếu trang lỗi DNS, hết thời gian hoặc chặn kết nối, trả về `undefined` để Gemini vẫn phân tích theo URL.
 */
export async function extractSafeHtmlText(
  url: string,
  timeoutMs = MAX_FETCH_TIMEOUT_MS
): Promise<string | undefined> {
  try {
    const parsed = new URL(url);
    if (isPrivateOrLocalHost(parsed.hostname)) {
      return undefined;
    }

    const effectiveTimeout = Math.max(
      500,
      Math.min(timeoutMs, MAX_FETCH_TIMEOUT_MS)
    );
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), effectiveTimeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        redirect: 'follow',
        cache: 'no-store',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; CleanTapShield/1.0; +https://cleantap.vn)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
          'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.5',
        },
      });

      const contentType = (
        response.headers.get('content-type') || ''
      ).toLowerCase();

      if (contentType.includes('application/vnd.android.package-archive')) {
        await response.body?.cancel().catch(() => undefined);
        return 'Trang web trả về trực tiếp tệp cài đặt ứng dụng Android (.apk) ngoài kho ứng dụng chính thức.';
      }

      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        return undefined;
      }

      const isReadableText =
        !contentType ||
        contentType.includes('text/html') ||
        contentType.includes('application/xhtml+xml') ||
        contentType.includes('text/plain');

      if (!isReadableText) {
        await response.body?.cancel().catch(() => undefined);
        return undefined;
      }

      let rawHtml = '';
      if (response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let totalBytes = 0;

        try {
          while (totalBytes < MAX_HTML_BYTES) {
            const { done, value } = await reader.read();
            if (done || !value) {
              break;
            }
            const remaining = MAX_HTML_BYTES - totalBytes;
            if (value.byteLength > remaining) {
              chunks.push(value.subarray(0, remaining));
              totalBytes += remaining;
              break;
            }
            chunks.push(value);
            totalBytes += value.byteLength;
          }
        } finally {
          await reader.cancel().catch(() => undefined);
        }

        const merged = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        rawHtml = new TextDecoder('utf-8', { fatal: false }).decode(merged);
      } else {
        rawHtml = (await response.text()).slice(0, MAX_HTML_BYTES);
      }

      if (!rawHtml.trim()) {
        return undefined;
      }

      const extracted = extractReadableTextFromHtml(rawHtml);
      return extracted.length > 0 ? extracted : undefined;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return undefined;
  }
}

/**
 * Chuyển đổi dòng dữ liệu từ bảng `url_cache` thành `AIAnalysisResult` chuẩn.
 */
export function cacheRowToAnalysisResult(row: UrlCacheRow): AIAnalysisResult {
  return normalizeAIAnalysisResult({
    risk_score: row.risk_score,
    risk_level: row.risk_level,
    category: row.category,
    is_apk_or_malware: row.is_apk_or_malware,
    action: row.action,
    friendly_explanation_elder: row.friendly_explanation_elder,
    companion_alert_title: row.companion_alert_title ?? undefined,
    companion_empathy_tip: row.companion_empathy_tip ?? undefined,
  });
}

/**
 * Bộ đánh giá dự phòng theo quy tắc ngữ nghĩa tiếng Việt khi toàn bộ chuỗi model Gemini gặp sự cố.
 * Không lưu kết quả dự phòng vào `url_cache` để lượt gọi sau khi Gemini phục hồi vẫn dùng AI thật.
 */
export function buildHeuristicFallbackAnalysis(
  inputType: InputType,
  target: string,
  extractedText?: string
): AIAnalysisResult {
  const combined = `${target} ${extractedText ?? ''}`.toLowerCase();

  // 1. Giả mạo cơ quan nhà nước / VNeID / EVN / Thuế
  if (
    /(vneid|dichvucong|cong\s*an|bo\s*cong\s*an|cuc\s*thue|evn|bhxh|dinh\s*danh)/i.test(
      combined
    ) &&
    !combined.includes('.gov.vn')
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 92,
      category: 'FAKE_GOVERNMENT_APK',
      is_apk_or_malware: combined.includes('.apk'),
      friendly_explanation_elder:
        'Nội dung này có dấu hiệu giả mạo cơ quan nhà nước và tiềm ẩn rủi ro tài chính cao. CleanTap đã chặn lại để bảo vệ bác.',
      companion_alert_title:
        'Đã chặn nội dung có dấu hiệu giả mạo cơ quan nhà nước',
      companion_empathy_tip:
        'Bác có thể đang nhận cuộc gọi hoặc tin nhắn lạ mạo danh cơ quan nhà nước. Bạn hãy gọi hỏi thăm nhẹ nhàng để hỗ trợ bác nhé.',
    });
  }

  // 2. Giả mạo ngân hàng / ví điện tử (OTP, sinh trắc học, khóa tài khoản)
  if (
    /(vcb|vietcombank|bidv|agribank|techcombank|vietinbank|mb\s*bank|momo)/i.test(
      combined
    ) &&
    /(xacthuc|xác\s*thực|sinhtrac|sinh\s*trắc|khoa|khóa|otp|login|dangnhap|hoan\s*tien)/i.test(
      combined
    )
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 95,
      category: 'FAKE_BANK_PHISHING',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Trang web này có dấu hiệu giả mạo ngân hàng để yêu cầu xác thực tài khoản, tiềm ẩn rủi ro tài chính cao. CleanTap đã chặn lại để bảo vệ tiền của bác.',
      companion_alert_title: 'Đã chặn đường link có dấu hiệu giả mạo ngân hàng',
      companion_empathy_tip:
        'Bác có thể vừa nhận tin nhắn báo khóa tài khoản hoặc yêu cầu cập nhật sinh trắc học. Bạn hãy gọi điện hỏi thăm khéo léo và cùng bác kiểm tra trên ứng dụng ngân hàng chính thức nhé.',
    });
  }

  // 3. Lừa đảo thu hồi tiền bị lừa / tiền treo
  if (/(thuhoitien|thu\s*hồi\s*tiền|tiền\s*treo|lấy\s*lại\s*tiền)/i.test(combined)) {
    return normalizeAIAnalysisResult({
      risk_score: 88,
      category: 'SCAM_RECOVERY_FRAUD',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Nội dung hứa hẹn thu hồi tiền bị lừa có dấu hiệu rủi ro tài chính cao và thường yêu cầu chuyển thêm phí. CleanTap đã chặn lại để bảo vệ bác.',
      companion_alert_title:
        'Đã chặn nội dung có dấu hiệu dịch vụ thu hồi tiền rủi ro cao',
      companion_empathy_tip:
        'Bác có thể đang lo lắng về một khoản tiền trước đây nên tìm cách lấy lại. Bạn hãy gọi tâm sự nhẹ nhàng, lắng nghe và động viên bác đừng tự xử lý một mình nhé.',
    });
  }

  // 4. App đầu tư / gửi tiền lãi suất cao mỗi ngày
  if (
    /(lãi\s*mỗi\s*ngày|lãi\s*ngày|lãi\s*suất\s*cao|gửi\s*tiền\s*nhận\s*lãi|đầu\s*tư\s*không\s*rủi\s*ro)/i.test(
      combined
    )
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 65,
      category: 'HIGH_YIELD_INVESTMENT_SCAM',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Các lời mời gửi tiền nhận lãi mỗi ngày thường có dấu hiệu rủi ro tài chính cao và dễ mất vốn. Bác nên trao đổi cùng người thân trước khi tìm hiểu thêm nhé.',
      companion_alert_title:
        'Phát hiện tìm kiếm liên quan đến mời gọi đầu tư lãi suất bất thường',
      companion_empathy_tip:
        'Bác đang quan tâm tìm hiểu cách gửi tiền sinh lời. Bạn hãy gọi trò chuyện vui vẻ và gợi ý cùng bác xem các kênh tiết kiệm ngân hàng an toàn nhé.',
    });
  }

  // 5. Quảng cáo thuốc chữa khỏi 100% bệnh mãn tính
  if (
    /(thuốc\s*gia\s*truyền|chữa\s*khỏi.*100%|dứt\s*điểm.*100%|thần\s*dược)/i.test(
      combined
    )
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 60,
      category: 'MIRACLE_MEDICINE_SCAM',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Thông tin quảng cáo thuốc chữa khỏi dứt điểm 100% có dấu hiệu thổi phồng công dụng và tiềm ẩn rủi ro cho sức khỏe cũng như tài chính. Bác nên hỏi ý kiến bác sĩ hoặc nhờ con kiểm tra cùng nhé.',
      companion_alert_title:
        'Phát hiện nội dung quảng cáo thuốc có dấu hiệu thổi phồng công dụng',
      companion_empathy_tip:
        'Bác đang quan tâm chăm sóc sức khỏe và tìm thông tin chữa bệnh. Bạn hãy gọi hỏi thăm sức khỏe của bác và đề nghị đưa bác đi khám hoặc kiểm tra sản phẩm cùng bác nhé.',
    });
  }

  // 6. CTV chốt đơn / việc nhẹ lương cao / trúng thưởng đóng phí
  if (
    /(chốt\s*đơn|cộng\s*tác\s*viên\s*tại\s*nhà|xem\s*video\s*kiếm\s*tiền|trúng\s*thưởng.*phí)/i.test(
      combined
    )
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 68,
      category: 'FAKE_JOB_TASK_SCAM',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Nội dung này có dấu hiệu rủi ro tài chính cao thường gặp trong các lời mời việc nhẹ lương cao hoặc nhận quà đóng phí. Bác nên tạm dừng và nhờ người thân kiểm tra giúp nhé.',
      companion_alert_title:
        'Phát hiện nội dung có dấu hiệu rủi ro từ lời mời việc làm hoặc trúng thưởng',
      companion_empathy_tip:
        'Bạn hãy gọi hỏi thăm nhẹ nhàng xem bác có vừa nhận tin nhắn mời làm thêm hoặc báo trúng thưởng không, cùng bác kiểm tra cho yên tâm nhé.',
    });
  }

  // Mặc định cho URL không rõ nguồn gốc khi AI tạm gián đoạn: cảnh báo nhẹ MEDIUM; với SEARCH thông thường: LOW
  if (inputType === 'URL') {
    return normalizeAIAnalysisResult({
      risk_score: 52,
      category: 'OTHER_SUSPICIOUS',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Hệ thống AI đang tạm bận nên chưa thể xác minh đầy đủ độ an toàn của trang web này. Bác nên nhờ người thân kiểm tra giúp trước khi mở tiếp nhé.',
      companion_alert_title:
        'Trang web lạ cần người đồng hành kiểm tra thêm',
      companion_empathy_tip:
        'Bác vừa kiểm tra một đường link lạ khi hệ thống AI tạm bận. Bạn hãy gọi hỏi thăm và xem giúp bác cho yên tâm nhé.',
    });
  }

  return normalizeAIAnalysisResult({
    risk_score: 12,
    category: 'SAFE',
    is_apk_or_malware: false,
    friendly_explanation_elder:
      'Nội dung tìm kiếm này có vẻ bình thường và an toàn, bác có thể xem các kết quả gợi ý bên dưới nhé.',
    companion_alert_title: 'Tìm kiếm thông thường an toàn',
    companion_empathy_tip:
      'Không cần hành động gì, đây là nội dung tìm kiếm thông thường.',
  });
}

/**
 * Tra cứu cache trong bảng `url_cache` của Supabase.
 */
export async function lookupUrlCache(
  inputValue: string,
  inputType: InputType
): Promise<UrlCacheRow | null> {
  try {
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from(SUPABASE_TABLES.URL_CACHE)
      .select('*')
      .eq('input_value', inputValue)
      .eq('input_type', inputType)
      .maybeSingle();

    if (error) {
      console.warn('[CleanTap] url_cache lookup warning:', error.message);
      return null;
    }

    return data;
  } catch (err) {
    console.warn(
      '[CleanTap] url_cache lookup exception:',
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}

/**
 * Lưu / cập nhật kết quả AI vào bảng `url_cache` (`onConflict: 'input_value'`).
 */
export async function upsertUrlCache(
  inputValue: string,
  inputType: InputType,
  analysis: AIAnalysisResult
): Promise<void> {
  try {
    const supabase = createServerSupabaseClient();
    const payload: UrlCacheInsert = {
      input_value: inputValue,
      input_type: inputType,
      risk_score: analysis.risk_score,
      risk_level: analysis.risk_level,
      category: analysis.category,
      is_apk_or_malware: analysis.is_apk_or_malware,
      action: analysis.action,
      friendly_explanation_elder: analysis.friendly_explanation_elder,
      companion_alert_title: analysis.companion_alert_title,
      companion_empathy_tip: analysis.companion_empathy_tip,
    };

    const { error } = await supabase
      .from(SUPABASE_TABLES.URL_CACHE)
      .upsert(payload, { onConflict: 'input_value' });

    if (error) {
      console.warn('[CleanTap] url_cache upsert warning:', error.message);
    }
  } catch (err) {
    console.warn(
      '[CleanTap] url_cache upsert exception:',
      err instanceof Error ? err.message : String(err)
    );
  }
}

/**
 * Ghi bản ghi cảnh báo `HIGH_RISK_BLOCKED` vào bảng `alerts` để Supabase Realtime đẩy sang Companion Dashboard ngay lập tức.
 */
export async function insertHighRiskAlert(params: {
  deviceId: string;
  targetValue: string;
  analysis: AIAnalysisResult;
}): Promise<{ alertCreated: boolean; alertId?: string }> {
  try {
    const supabase = createServerSupabaseClient();
    const payload: AlertInsert = {
      device_id: params.deviceId || DEFAULT_DEVICE_ID,
      alert_type: 'HIGH_RISK_BLOCKED',
      target_value: params.targetValue,
      risk_score: params.analysis.risk_score,
      risk_level: params.analysis.risk_level,
      category: params.analysis.category,
      title: params.analysis.companion_alert_title,
      empathy_tip: params.analysis.companion_empathy_tip,
      status: 'PENDING',
    };

    const { data, error } = await supabase
      .from(SUPABASE_TABLES.ALERTS)
      .insert(payload)
      .select('id')
      .single();

    if (error || !data) {
      console.error(
        '[CleanTap] Failed to insert HIGH_RISK_BLOCKED alert:',
        error?.message
      );
      return { alertCreated: false };
    }

    return {
      alertCreated: true,
      alertId: data.id,
    };
  } catch (err) {
    console.error(
      '[CleanTap] Exception inserting HIGH_RISK_BLOCKED alert:',
      err instanceof Error ? err.message : String(err)
    );
    return { alertCreated: false };
  }
}
