import { lookup } from 'node:dns/promises';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { Readable } from 'node:stream';
import { normalizeAIAnalysisResult } from '@/lib/gemini';
import {
  createServerSupabaseClient,
  SUPABASE_TABLES,
} from '@/lib/supabase';
export { VISHING_SCENARIO_CONFIG } from '@/lib/vishing';
import type {
  AIAnalysisResult,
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

/**
 * Danh sách thương hiệu tài chính / công vụ được bảo vệ chống tên miền nhái (Brand Impersonation Lớp 1B).
 * `tokens`: khớp theo nhãn phân tách bởi dấu `.` hoặc `-` để tránh bắt nhầm từ tiếng Anh thông thường.
 */
const PROTECTED_VIETNAM_BRANDS: ReadonlyArray<{
  brandLabel: string;
  category: ScamCategory;
  tokens: readonly string[];
  officialDomains: readonly string[];
}> = [
    {
      brandLabel: 'Ngân hàng Vietcombank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['vietcombank', 'vcb'],
      officialDomains: ['vietcombank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng BIDV',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['bidv'],
      officialDomains: ['bidv.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng Techcombank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['techcombank', 'tcb'],
      officialDomains: ['techcombank.com', 'techcombank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng Agribank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['agribank'],
      officialDomains: ['agribank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng VietinBank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['vietinbank', 'icb'],
      officialDomains: ['vietinbank.vn'],
    },
    {
      brandLabel: 'Ngân hàng MB Bank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['mbbank'],
      officialDomains: ['mbbank.com.vn'],
    },
    {
      brandLabel: 'Ví điện tử MoMo',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['momo'],
      officialDomains: ['momo.vn', 'momoapp.vn'],
    },
    {
      brandLabel: 'ZaloPay',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['zalopay'],
      officialDomains: ['zalopay.vn'],
    },
    {
      brandLabel: 'VNPay',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['vnpay'],
      officialDomains: ['vnpay.vn'],
    },
    {
      brandLabel: 'Ngân hàng VPBank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['vpbank', 'vpb'],
      officialDomains: ['vpbank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng ACB',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['acb'],
      officialDomains: ['acb.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng Sacombank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['sacombank'],
      officialDomains: ['sacombank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng TPBank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['tpbank', 'tpb'],
      officialDomains: ['tpb.vn', 'tpbank.vn'],
    },
    {
      brandLabel: 'Ngân hàng HDBank',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['hdbank'],
      officialDomains: ['hdbank.com.vn'],
    },
    {
      brandLabel: 'Ngân hàng SHB',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['shb'],
      officialDomains: ['shb.com.vn'],
    },
    {
      brandLabel: 'Cổng Dịch vụ công / VNeID',
      category: 'FAKE_GOVERNMENT_APK',
      tokens: ['vneid', 'dichvucong', 'bocongan', 'cucthue', 'bhxh'],
      officialDomains: [
        'gov.vn',
        'dichvucong.gov.vn',
        'vneid.gov.vn',
        'baohiemxahoi.gov.vn',
        'gdt.gov.vn',
      ],
    },
    {
      brandLabel: 'Tập đoàn Điện lực EVN',
      category: 'FAKE_GOVERNMENT_APK',
      tokens: ['evn', 'dienluc'],
      officialDomains: ['evn.com.vn'],
    },
    {
      brandLabel: 'Zalo',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['zalo'],
      officialDomains: ['zalo.me', 'zalo.vn', 'chat.zalo.me', 'id.zalo.me'],
    },
    {
      brandLabel: 'Shopee',
      category: 'FAKE_PRIZE_SUBSIDY_SCAM',
      tokens: ['shopee'],
      officialDomains: ['shopee.vn'],
    },
    {
      brandLabel: 'TikTok',
      category: 'FAKE_JOB_TASK_SCAM',
      tokens: ['tiktok'],
      officialDomains: ['tiktok.com', 'vt.tiktok.com'],
    },
    {
      brandLabel: 'Viettel / Viettel Money',
      category: 'FAKE_BANK_PHISHING',
      tokens: ['viettel', 'viettelmoney', 'viettelpay'],
      officialDomains: ['viettel.vn', 'vietteltelecom.vn', 'viettelmoney.vn'],
    },
    {
      brandLabel: 'VNPT',
      category: 'FAKE_PRIZE_SUBSIDY_SCAM',
      tokens: ['vnpt'],
      officialDomains: ['vnpt.com.vn', 'vnpt.vn'],
    },
    {
      brandLabel: 'MobiFone',
      category: 'FAKE_PRIZE_SUBSIDY_SCAM',
      tokens: ['mobifone'],
      officialDomains: ['mobifone.vn'],
    },
  ];

const HIGH_ABUSE_TLDS = new Set([
  'xyz',
  'top',
  'vip',
  'click',
  'online',
  'site',
  'club',
  'icu',
  'buzz',
  'live',
  'work',
  'fun',
  'link',
  'shop',
  'pro',
  'info',
  'cfd',
  'sbs',
  'rest',
  'bar',
  'bond',
  'cyou',
  'monster',
  'ru',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
]);

const PHISHING_URL_ACTION_REGEX =
  /(xacthuc|xac-thuc|sinhtrac|sinh-trac|capnhat|cap-nhat|khoa|login|dangnhap|dang-nhap|otp|hoantien|hoan-tien|nhanqua|nhan-qua|kiemtra|thuhoi)/i;

const MAX_HTML_BYTES = 100 * 1024; // ~100KB
const MAX_EXTRACTED_CHARS = 3000;
const MAX_FETCH_TIMEOUT_MS = 3000;
const MAX_REDIRECT_HOPS = 4;
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

export interface NormalizedUrlResult {
  normalizedUrl: string;
  parsedUrl: URL;
}

export interface Layer1Evaluation {
  result: AIAnalysisResult;
  source: Extract<AnalysisSource, 'RULE_LAYER_1' | 'BRAND_IMPERSONATION' | 'WHITELIST'>;
}

export interface ResolvedUrlExtraction {
  finalUrl: string;
  redirectChain: string[];
  extractedText?: string;
  blockedPrivateRedirect?: boolean;
  isInstallerResponse?: boolean;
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
  if (trimmed.length > 4096) {
    throw new Error('Đường link dài quá 4.096 ký tự.');
  }

  if (/\s/.test(trimmed)) {
    throw new Error('Đường link chứa khoảng trắng không hợp lệ.');
  }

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
  if (parsedUrl.username || parsedUrl.password || parsedUrl.port) {
    throw new Error('Đường link có thông tin đăng nhập hoặc cổng kết nối không được hỗ trợ.');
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

  if (/[=&/][^=&/]+\.(apk|exe)(?:$|&)/i.test(lowerSearch)) {
    return true;
  }

  return false;
}

function normalizeLeetspeakLabel(label: string): string {
  return label
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's');
}

/**
 * Phát hiện tên miền giả mạo thương hiệu Ngân hàng / Ví điện tử / Cơ quan nhà nước (Lớp 1B <5ms):
 * - Bắt cả biến thể thay chữ bằng số (leetspeak: `vietc0mbank`, `m0m0`, `vn3id`) và nhãn ghép (`momo247`, `vneidcapnhat`).
 * - Nếu chứa nhãn thương hiệu nhạy cảm trên TLD rác hoặc đi kèm từ khóa dụ đăng nhập/xác thực -> chặn tức thì.
 * - Nếu chỉ chứa nhãn thương hiệu trên TLD phổ thông -> trả về cảnh báo ngữ cảnh cho Gemini kiểm tra kỹ.
 */
export function inspectBrandImpersonation(
  parsedUrl: URL,
  normalizedUrl: string
): { immediateBlock?: Layer1Evaluation; promptWarning?: string } {
  const hostname = parsedUrl.hostname.toLowerCase();
  const hostTokens = hostname.split(/[.-]+/).filter(Boolean);
  const normalizedHostTokens = hostTokens.map(normalizeLeetspeakLabel);
  const hostLabels = hostname.split('.').filter(Boolean);
  const tld = hostLabels.at(-1) || '';
  const hasHighAbuseTld = HIGH_ABUSE_TLDS.has(tld);
  const hasPhishingAction = PHISHING_URL_ACTION_REGEX.test(normalizedUrl);
  const hasPunycode = hostLabels.some((label) => label.startsWith('xn--'));

  for (const rule of PROTECTED_VIETNAM_BRANDS) {
    const isOfficial = rule.officialDomains.some(
      (official) => hostname === official || hostname.endsWith(`.${official}`)
    );
    if (isOfficial) {
      continue;
    }

    const matchedToken = rule.tokens.find((tok) =>
      hostTokens.some((rawLabel, idx) => {
        const normLabel = normalizedHostTokens[idx];
        if (rawLabel === tok || normLabel === tok) {
          return true;
        }
        if (tok.length === 3) {
          const shortDigitPrefix = new RegExp(`^${tok}\\d+$`);
          if (shortDigitPrefix.test(rawLabel) || shortDigitPrefix.test(normLabel)) {
            return true;
          }
        }
        if (tok.length >= 4) {
          return (
            rawLabel.startsWith(tok) ||
            rawLabel.endsWith(tok) ||
            normLabel.startsWith(tok) ||
            normLabel.endsWith(tok)
          );
        }
        return false;
      })
    );
    if (!matchedToken) {
      continue;
    }

    if (hasHighAbuseTld || hasPhishingAction || hasPunycode) {
      const isGov = rule.category === 'FAKE_GOVERNMENT_APK';
      return {
        immediateBlock: {
          source: 'BRAND_IMPERSONATION',
          result: {
            risk_score: 95,
            risk_level: 'HIGH',
            category: rule.category,
            is_apk_or_malware: false,
            action: 'BLOCK_AND_NOTIFY_COMPANION',
            friendly_explanation_elder: isGov
              ? `Tên miền này không phải cổng chính thức của ${rule.brandLabel} và có dấu hiệu giả mạo rất cao. Chạm An Tâm đã chặn ngay để bảo vệ bác.`
              : `Trang web này mạo danh ${rule.brandLabel} để yêu cầu xác thực hoặc đăng nhập, tiềm ẩn rủi ro mất tiền rất cao. Chạm An Tâm đã chặn ngay để bảo vệ tài khoản của bác.`,
            companion_alert_title: `Đã chặn trang web mạo danh ${rule.brandLabel}`,
            companion_empathy_tip: isGov
              ? `Bác vừa bấm vào đường link mạo danh ${rule.brandLabel}. Bạn hãy gọi hỏi thăm nhẹ nhàng, trấn an rằng Chạm An Tâm đã chặn kịp thời và nhắc bác không cung cấp mã OTP nhé.`
              : `Bác có thể vừa nhận tin nhắn giả mạo ${rule.brandLabel} báo khóa tài khoản hoặc cập nhật sinh trắc học. Bạn hãy gọi hỏi thăm khéo léo và cùng bác kiểm tra trên ứng dụng chính thức nhé.`,
          },
        },
      };
    }

    return {
      promptWarning: `CẢNH BÁO TÊN MIỀN NHÁI: Tên miền "${hostname}" chứa từ khóa "${matchedToken}" giống ${rule.brandLabel} nhưng KHÔNG thuộc tên miền chính thức (${rule.officialDomains.join(', ')}). Hãy kiểm tra cực kỳ nghiêm ngặt dấu hiệu giả mạo.`,
    };
  }

  if (hasPunycode) {
    if (hasHighAbuseTld || hasPhishingAction) {
      return {
        immediateBlock: {
          source: 'BRAND_IMPERSONATION',
          result: {
            risk_score: 92,
            risk_level: 'HIGH',
            category: 'TYPOSQUATTING_OR_SHORTLINK',
            is_apk_or_malware: false,
            action: 'BLOCK_AND_NOTIFY_COMPANION',
            friendly_explanation_elder:
              'Đường link này dùng ký tự tên miền biến dạng giống trang thật để đánh lừa người xem. Chạm An Tâm đã chặn lại để bảo vệ bác.',
            companion_alert_title: 'Đã chặn đường link dùng tên miền biến dạng giả mạo',
            companion_empathy_tip:
              'Đường link có ký tự giả dạng tên miền quen thuộc. Bạn hãy hỏi thăm nhẹ nhàng xem ai vừa gửi link này cho bác nhé.',
          },
        },
      };
    }

    return {
      promptWarning: `CẢNH BÁO PUNYCODE HOMOGRAPH: Tên miền "${hostname}" có nhãn mã hóa ký tự đặc biệt (xn--), có thể dùng chữ gần giống thương hiệu Việt Nam để đánh lừa. Hãy đánh giá rất thận trọng.`,
    };
  }

  return {};
}

/**
 * Lớp 1 tức thì (<10ms):
 * 1) Chặn tuyệt đối link tải trực tiếp `.apk` / `.exe` ngoài `play.google.com`
 * 2) Cho phép tức thì các tên miền nằm trong Whitelist chính thống
 * 3) Chặn tức thì tên miền nhái Ngân hàng / Dịch vụ công rõ ràng (Lớp 1B)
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
          'Trang web này có dấu hiệu giả mạo cơ quan nhà nước để tải phần mềm lạ vào điện thoại của bác. Chạm An Tâm đã chặn ngay lại để bảo vệ an toàn tài chính cho bác.',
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
          'Đường link này dẫn đến tệp cài đặt lạ ngoài kho ứng dụng chính thức, có dấu hiệu rủi ro tài chính cao. Chạm An Tâm đã chặn lại ngay để bảo vệ điện thoại của bác.',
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

  const brandCheck = inspectBrandImpersonation(parsedUrl, normalizedUrl);
  if (brandCheck.immediateBlock) {
    return brandCheck.immediateBlock;
  }

  return null;
}

/**
 * Nhận diện đoạn tin nhắn văn bản lừa đảo không kèm link (kể cả tin ngắn thúc đóng phí, cấp cứu, OTP, giả danh Công an/Ngân hàng).
 */
export function isLikelyScamMessageText(rawText: string): boolean {
  const cleaned = rawText.trim();
  if (!cleaned) return false;

  const hasUrgentScamKeywords =
    /(mã\s*otp|đọc\s*otp|cung\s*cấp\s*otp|chuyển\s*khoản\s*gấp|chuyển\s*gấp|đang\s*cấp\s*cứu|công\s*an\s*triệu\s*tập|viện\s*kiểm\s*sát|tòa\s*án\s*nhân\s*dân|lệnh\s*bắt|tài\s*khoản\s*(?:bị\s*)?phong\s*tỏa|tài\s*khoản\s*tạm\s*giữ|định\s*danh\s*mức\s*2.*khóa|xác\s*minh\s*sinh\s*trắc|(?:nộp|đóng|chuyển).{0,24}(?:phí|tiền|cọc).{0,28}(?:nhận\s*thưởng|nhận\s*quà|trúng\s*thưởng|khóa\s*tài\s*khoản|cắt\s*điện))/i.test(
      cleaned
    );

  if (hasUrgentScamKeywords) {
    return true;
  }

  const wordCount = cleaned.split(/\s+/).length;
  return (
    wordCount >= 10 &&
    /(chuyển\s*tiền|số\s*tài\s*khoản|stk\b|mật\s*khẩu|cccd|căn\s*cước|công\s*an|ngân\s*hàng|trúng\s*thưởng|nhận\s*quà|cắt\s*điện|cục\s*thuế)/i.test(
      cleaned
    )
  );
}

/**
 * Nhận diện đầu vào có chứa số điện thoại lạ hoặc số tài khoản ngân hàng (kể cả đứng một mình hoặc kèm lời nhắn).
 */
export function detectPhoneOrAccountLookup(rawText: string): {
  kind: 'PHONE' | 'BANK_ACCOUNT';
  value: string;
} | null {
  const cleaned = rawText.trim();
  if (!cleaned) return null;
  const compact = cleaned.replace(/[\s.-]+/g, '');
  const phoneMatch = /(?:\+?84|0)(?:3|5|7|8|9)\d{8}/.exec(compact);
  if (phoneMatch) {
    return { kind: 'PHONE', value: phoneMatch[0] };
  }
  const accountContext = /(?:\bstk\b|\bsố\s*tài\s*khoản\b|\btài\s*khoản\b|\bchuyển\s*(?:vào|tiền|khoản)\b).{0,24}(\d{8,16})/i.exec(
    cleaned.replace(/[\s-]+/g, ' ')
  );
  if (accountContext) {
    return { kind: 'BANK_ACCOUNT', value: accountContext[1] };
  }
  if (/^\d{8,16}$/.test(compact)) {
    return { kind: 'BANK_ACCOUNT', value: compact };
  }
  return null;
}

/**
 * Kiểm tra hostname có phải địa chỉ nội bộ / private network (IPv4 & IPv6) để chống SSRF và Redirect-SSRF.
 */
export function isPrivateOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !lower ||
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower.endsWith('.localhost')
  ) {
    return true;
  }

  if (lower.includes(':')) {
    const [first, second] = lower.split(':').map((part) => parseInt(part || '0', 16));
    return !/^[23][0-9a-f]{3}:/.test(lower) || first === 0x2002 ||
      (first === 0x2001 && (second < 0x0200 || second === 0x0db8));
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    const c = Number(ipv4Match[3]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 192 && ((b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }

  return false;
}

function isBlockedFetchTarget(url: URL): boolean {
  return (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    Boolean(url.port || url.username || url.password) ||
    isPrivateOrLocalHost(url.hostname);
}

async function requestPublicPage(url: URL, signal: AbortSignal): Promise<Response | null> {
  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = await lookup(hostname, { all: true });
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateOrLocalHost(address))) {
    return null;
  }

  const address = addresses.find((entry) => entry.family === 4) ?? addresses[0];
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  const incoming = await new Promise<IncomingMessage>((resolve, reject) => {
    // Bind the request to the address checked above and keep the original TLS hostname.
    const outgoing = request(url, {
      agent: false,
      family: address.family,
      lookup: (_hostname, _options, callback) => callback(null, address.address, address.family),
      signal,
      headers: {
        'User-Agent': 'ChamAnTam/1.0',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.1',
        'Accept-Language': 'vi-VN,vi;q=0.9,en;q=0.5',
      },
    }, resolve);
    outgoing.once('error', reject);
    outgoing.end();
  });

  const status = incoming.statusCode ?? 502;
  const emptyBody = status === 204 || status === 205 || status === 304;
  if (emptyBody) incoming.resume();
  const headers = new Headers();
  for (const name of ['location', 'content-type', 'content-length']) {
    const value = incoming.headers[name];
    if (typeof value === 'string') headers.set(name, value);
  }
  return new Response(emptyBody ? null : Readable.toWeb(incoming) as ReadableStream<Uint8Array>, { headers, status });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/g, "'")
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
    .replace(/<([a-z0-9]+)\b[^>]*\bhidden\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(
      /<([a-z0-9]+)\b[^>]*\bstyle=["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0+)?(?:\s*;|$)|font-size\s*:\s*0(?:px|em|rem)?)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      ' '
    )
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');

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

function unwrapSocialRedirectUrl(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (
    (host === 'l.facebook.com' ||
      host === 'lm.facebook.com' ||
      host === 'l.messenger.com' ||
      host === 'l.instagram.com') &&
    parsed.pathname === '/l.php'
  ) {
    const dest = parsed.searchParams.get('u');
    if (dest && /^https?:\/\//i.test(dest.trim())) {
      return dest.trim();
    }
  }
  return null;
}

function extractMetaRefreshTarget(html: string, baseUrl: string): string | null {
  const metaMatch =
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["'][^"']*url\s*=\s*([^"'\s>]+)[^"']*["'][^>]*>/i.exec(
      html
    ) ??
    /<meta[^>]+content=["'][^"']*url\s*=\s*([^"'\s>]+)[^"']*["'][^>]+http-equiv=["']?refresh["']?[^>]*>/i.exec(
      html
    );
  if (!metaMatch?.[1]) return null;
  try {
    return new URL(decodeHtmlEntities(metaMatch[1].trim()), baseUrl).toString();
  } catch {
    return null;
  }
}

/**
 * Giải mã chuỗi chuyển hướng (Link rút gọn bit.ly, wrapper MXH, <meta refresh>...) an toàn qua tối đa 4 bước nhảy:
 * - Kiểm tra `isPrivateOrLocalHost` ở TỪNG bước nhảy để chặn triệt để lỗ hổng Redirect-SSRF.
 * - Trích xuất văn bản an toàn từ trang đích cuối cùng (timeout tổng <= 3000ms, tối đa 100KB).
 */
export async function resolveAndExtractSafeUrl(
  initialUrl: string,
  timeoutMs = MAX_FETCH_TIMEOUT_MS
): Promise<ResolvedUrlExtraction> {
  const redirectChain: string[] = [initialUrl];
  let currentUrl = initialUrl;

  try {
    const initialParsed = new URL(initialUrl);
    if (isBlockedFetchTarget(initialParsed)) {
      return {
        finalUrl: initialUrl,
        redirectChain,
        blockedPrivateRedirect: true,
      };
    }

    const effectiveTimeout = Math.max(
      500,
      Math.min(timeoutMs, MAX_FETCH_TIMEOUT_MS)
    );
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), effectiveTimeout);

    try {
      let rawHtml = '';
      let hops = 0;

      while (hops <= MAX_REDIRECT_HOPS) {
        const currentParsed = new URL(currentUrl);
        if (isBlockedFetchTarget(currentParsed)) {
          return {
            finalUrl: currentUrl,
            redirectChain,
            blockedPrivateRedirect: true,
          };
        }

        const unwrapped = unwrapSocialRedirectUrl(currentParsed);
        if (unwrapped) {
          const nextParsed = new URL(unwrapped);
          if (isBlockedFetchTarget(nextParsed)) {
            return { finalUrl: currentUrl, redirectChain, blockedPrivateRedirect: true };
          }
          if (hops === MAX_REDIRECT_HOPS) {
            return { finalUrl: currentUrl, redirectChain };
          }
          currentUrl = nextParsed.toString();
          redirectChain.push(currentUrl);
          hops += 1;
          continue;
        }

        const response = await requestPublicPage(currentParsed, controller.signal);
        if (!response) return { finalUrl: currentUrl, redirectChain, blockedPrivateRedirect: true };

        const isRedirect =
          response.status >= 300 &&
          response.status < 400 &&
          Boolean(response.headers.get('location'));

        if (isRedirect) {
          const locationHeader = response.headers.get('location')!;
          await response.body?.cancel().catch(() => undefined);

          if (hops === MAX_REDIRECT_HOPS) {
            return { finalUrl: currentUrl, redirectChain };
          }

          const nextParsed = new URL(locationHeader, currentUrl);
          if (isBlockedFetchTarget(nextParsed)) {
            return {
              finalUrl: currentUrl,
              redirectChain,
              blockedPrivateRedirect: true,
            };
          }

          currentUrl = nextParsed.toString();
          redirectChain.push(currentUrl);
          hops += 1;
          continue;
        }

        const contentType = (
          response.headers.get('content-type') || ''
        ).toLowerCase();

        if (contentType.includes('application/vnd.android.package-archive')) {
          await response.body?.cancel().catch(() => undefined);
          return {
            finalUrl: currentUrl,
            redirectChain,
            isInstallerResponse: true,
          };
        }

        if (!response.ok) {
          await response.body?.cancel().catch(() => undefined);
          return { finalUrl: currentUrl, redirectChain };
        }

        const isReadableText =
          !contentType ||
          contentType.includes('text/html') ||
          contentType.includes('application/xhtml+xml') ||
          contentType.includes('text/plain');

        if (!isReadableText) {
          await response.body?.cancel().catch(() => undefined);
          return { finalUrl: currentUrl, redirectChain };
        }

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

        const metaNext = rawHtml ? extractMetaRefreshTarget(rawHtml, currentUrl) : null;
        if (metaNext && metaNext !== currentUrl && hops < MAX_REDIRECT_HOPS) {
          const metaParsed = new URL(metaNext);
          if (isBlockedFetchTarget(metaParsed)) {
            return {
              finalUrl: currentUrl,
              redirectChain,
              blockedPrivateRedirect: true,
            };
          }
          currentUrl = metaParsed.toString();
          redirectChain.push(currentUrl);
          hops += 1;
          rawHtml = '';
          continue;
        }
        break;
      }

      if (!rawHtml.trim()) {
        return { finalUrl: currentUrl, redirectChain };
      }

      const extracted = extractReadableTextFromHtml(rawHtml);
      return {
        finalUrl: currentUrl,
        redirectChain,
        extractedText: extracted.length > 0 ? extracted : undefined,
      };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return { finalUrl: currentUrl, redirectChain };
  }
}

/**
 * Giữ hàm wrapper tương thích ngược.
 */
export async function extractSafeHtmlText(
  url: string,
  timeoutMs = MAX_FETCH_TIMEOUT_MS
): Promise<string | undefined> {
  const resolved = await resolveAndExtractSafeUrl(url, timeoutMs);
  return resolved.extractedText;
}

export function cacheRowToAnalysisResult(row: UrlCacheRow): AIAnalysisResult {
  const currentBrand = (text: string) => text.replaceAll('Chạm Sạch (CleanTap)', 'Chạm An Tâm').replaceAll('Chạm Sạch', 'Chạm An Tâm');
  return normalizeAIAnalysisResult({
    risk_score: row.risk_score,
    risk_level: row.risk_level,
    category: row.category,
    is_apk_or_malware: row.is_apk_or_malware,
    action: row.action,
    friendly_explanation_elder: currentBrand(row.friendly_explanation_elder),
    companion_alert_title: row.companion_alert_title ? currentBrand(row.companion_alert_title) : undefined,
    companion_empathy_tip: row.companion_empathy_tip ? currentBrand(row.companion_empathy_tip) : undefined,
  });
}

/**
 * Bộ đánh giá dự phòng theo quy tắc ngữ nghĩa tiếng Việt khi toàn bộ chuỗi model Gemini gặp sự cố.
 */
export function buildHeuristicFallbackAnalysis(
  inputType: InputType,
  target: string,
  extractedText?: string
): AIAnalysisResult {
  const combined = `${target} ${extractedText ?? ''}`.toLowerCase();

  // 0. Tin nhắn giả danh yêu cầu đọc OTP / chuyển khoản cấp cứu khẩn cấp
  if (
    /(mã\s*otp|đọc\s*otp|cung\s*cấp\s*otp|chuyển\s*khoản\s*gấp|đang\s*cấp\s*cứu.*chuyển|lệnh\s*bắt|phong\s*tỏa\s*tài\s*khoản)/i.test(
      combined
    )
  ) {
    return normalizeAIAnalysisResult({
      risk_score: 94,
      category: 'FAKE_BANK_PHISHING',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        'Tin nhắn yêu cầu đọc mã OTP hoặc chuyển tiền khẩn cấp có dấu hiệu lừa đảo rất cao. Bác tuyệt đối không làm theo và hãy gọi điện kiểm tra cùng người thân nhé.',
      companion_alert_title:
        'Đã chặn nội dung có dấu hiệu thúc ép đọc OTP hoặc chuyển tiền khẩn cấp',
      companion_empathy_tip:
        'Bác vừa kiểm tra một tin nhắn thúc giục cung cấp mã OTP hoặc chuyển khoản gấp. Bạn hãy gọi ngay để trấn an bác và kiểm tra lại sự việc thật bình tĩnh nhé.',
    });
  }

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
        'Nội dung này có dấu hiệu giả mạo cơ quan nhà nước và tiềm ẩn rủi ro tài chính cao. Chạm An Tâm đã chặn lại để bảo vệ bác.',
      companion_alert_title:
        'Đã chặn nội dung có dấu hiệu giả mạo cơ quan nhà nước',
      companion_empathy_tip:
        'Bác có thể đang nhận cuộc gọi hoặc tin nhắn lạ mạo danh cơ quan nhà nước. Bạn hãy gọi hỏi thăm nhẹ nhàng để hỗ trợ bác nhé.',
    });
  }

  // 2. Giả mạo ngân hàng / ví điện tử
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
        'Trang web này có dấu hiệu giả mạo ngân hàng để yêu cầu xác thực tài khoản, tiềm ẩn rủi ro tài chính cao. Chạm An Tâm đã chặn lại để bảo vệ tiền của bác.',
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
        'Nội dung hứa hẹn thu hồi tiền bị lừa có dấu hiệu rủi ro tài chính cao và thường yêu cầu chuyển thêm phí. Chạm An Tâm đã chặn lại để bảo vệ bác.',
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

  const phoneOrAccount = detectPhoneOrAccountLookup(target);
  if (phoneOrAccount) {
    return normalizeAIAnalysisResult({
      risk_score: 58,
      category: 'ACCOUNT_TRANSFER_SCAM',
      is_apk_or_malware: false,
      friendly_explanation_elder:
        phoneOrAccount.kind === 'PHONE'
          ? 'Với số điện thoại lạ gọi yêu cầu làm theo hướng dẫn hoặc chuyển tiền, bác không làm theo ngay mà hãy nhờ người thân kiểm chứng giúp nhé.'
          : 'Bác tuyệt đối không chuyển tiền vào số tài khoản lạ theo lời gọi điện hay tin nhắn khi chưa xác minh trực tiếp cùng người thân.',
      companion_alert_title:
        phoneOrAccount.kind === 'PHONE'
          ? 'Bố/Mẹ vừa kiểm tra một số điện thoại lạ'
          : 'Bố/Mẹ vừa kiểm tra một số tài khoản chuyển tiền',
      companion_empathy_tip:
        'Bác có thể đang nhận cuộc gọi hoặc tin nhắn nhờ chuyển tiền vào số tài khoản lạ. Bạn hãy gọi hỏi thăm nhẹ nhàng và xác minh cùng bác nhé.',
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

export function buildImageFallbackAnalysis(qrText?: string): AIAnalysisResult {
  if (qrText && isLikelyScamMessageText(qrText)) {
    return buildHeuristicFallbackAnalysis('SEARCH', qrText);
  }
  return normalizeAIAnalysisResult({
    risk_score: 55,
    category: 'SUSPICIOUS_IMAGE_OR_QR',
    is_apk_or_malware: false,
    friendly_explanation_elder:
      'Chạm An Tâm chưa thể đọc hết nội dung ảnh lúc này. Nếu ảnh yêu cầu chuyển tiền, quét mã hay tải ứng dụng, bác hãy nhờ người thân xem giúp nhé.',
    companion_alert_title: 'Bố/Mẹ nhờ xem một ảnh chụp hoặc mã QR',
    companion_empathy_tip:
      'Bạn hãy gọi hỏi thăm và nhờ bác kể ngắn gọn ai vừa gửi ảnh này trước khi bác làm theo nhé.',
  });
}

/**
 * Tra cứu cache trong bảng `url_cache` của Supabase (có kiểm tra TTL 7 ngày).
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

    if (error || !data) {
      if (error) {
        console.warn('[CleanTap] url_cache lookup warning:', error.message);
      }
      return null;
    }

    const createdMs = Date.parse(data.created_at);
    if (Number.isFinite(createdMs) && Date.now() - createdMs > CACHE_TTL_MS) {
      return null;
    }
    if (/^Trang web này đã được người đồng hành|^Người đồng hành trong gia đình đã xác nhận/i.test(data.friendly_explanation_elder)) {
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
 * Lưu đánh giá rủi ro URL dùng chung. URL có tham số và lượt tra cứu thông thường không được ghi mới.
 */
export async function upsertUrlCache(
  inputValue: string,
  inputType: InputType,
  analysis: AIAnalysisResult
): Promise<void> {
  try {
    if (inputType !== 'URL' || analysis.risk_level === 'LOW' || new URL(inputValue).search) return;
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
      created_at: new Date().toISOString(),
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
