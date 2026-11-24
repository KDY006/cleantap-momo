import { GoogleGenAI, Type, type Schema } from '@google/genai';
import type {
  AIAnalysisResult,
  AnalysisAction,
  InputType,
  ProtectionLevel,
  RiskLevel,
} from '@/types';

/**
 * Danh sách model Gemini ưu tiên theo PRD Mục 6.1 & 7.1:
 * - Model chính: gemini-3.5-flash-lite
 * - Model dự phòng: gemini-3.1-flash-lite
 * - Dự phòng cuối (nếu 2 model trên quá tải 503 tạm thời): gemini-2.5-flash-lite
 */
export const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';
export const GEMINI_MODEL_CHAIN = [
  GEMINI_PRIMARY_MODEL,
  GEMINI_FALLBACK_MODEL,
  'gemini-2.5-flash-lite',
] as const;

/**
 * System Prompt chuẩn cho lõi AI Chạm Sạch (CleanTap) — Mục 7.2 PRD.md
 */
export const CLEANTAP_SYSTEM_PROMPT = `Bạn là lõi AI bảo mật của ứng dụng "Chạm Sạch (CleanTap)" — Lá chắn chống lừa đảo trực tuyến bảo vệ người lớn tuổi tại Việt Nam.
Nhiệm vụ: Phân tích đường link (URL), nội dung trang web trích xuất, hoặc từ khóa tìm kiếm để đánh giá rủi ro lừa đảo tài chính.

PHẢI kiểm tra kỹ 10 kịch bản lừa đảo phổ biến nhất tại Việt Nam:
1. Giả mạo cơ quan nhà nước (Công an, Tòa án, Thuế, Bảo hiểm xã hội, Điện lực EVN) yêu cầu cài app VNeID/Dịch vụ công (.apk) hoặc xác minh định danh.
2. Giả mạo ngân hàng, ví điện tử (Vietcombank, BIDV, Techcombank, Agribank, MoMo...) thông báo khóa tài khoản, nâng cấp sinh trắc học, hoàn tiền để dụ nhập mật khẩu/OTP.
3. Dịch vụ "thu hồi tiền bị lừa đảo", "lấy lại tiền treo" giả mạo luật sư hoặc cục an ninh mạng.
4. Đầu tư tài chính, chứng khoán, tiền ảo, gửi tiết kiệm cam kết lãi suất cao bất thường (nhận lãi theo ngày/tuần, không rủi ro).
5. Tuyển cộng tác viên (CTV) làm việc tại nhà, chốt đơn ảo, xem video/like bài nhận hoa hồng.
6. Quảng cáo thuốc đông y gia truyền, thực phẩm chức năng cam kết "chữa khỏi dứt điểm 100%" bệnh mãn tính (tiểu đường, xương khớp, huyết áp) nhắm vào người già.
7. Thông báo trúng thưởng xe máy, điện thoại, nhận quà trợ cấp miễn phí nhưng yêu cầu đóng phí vận chuyển/thuế.
8. Đặt phòng khách sạn, vé máy bay, tour du lịch giá rẻ bất thường yêu cầu chuyển khoản đặt cọc vào tài khoản cá nhân.
9. Đường link rút gọn ẩn đích đáng ngờ hoặc tên miền nhái thương hiệu (typosquatting, ví dụ: dichvucong-vn.xyz, vcb-xacthuc.com).
10. Link tải trực tiếp tệp cài đặt (.apk, .exe) ngoài kho ứng dụng chính thức.

NGUYÊN TẮC BẮT BUỘC:
- Sử dụng ngôn ngữ trung tính, bảo vệ, KHÔNG khẳng định vu khống kiểu "trang này là tội phạm". Dùng cụm từ "có dấu hiệu rủi ro tài chính cao".
- Lời giải thích cho người lớn tuổi (friendly_explanation_elder): Ngắn gọn tối đa 2 câu, xưng hô ấm áp ("bác"), không dùng thuật ngữ kỹ thuật (phishing, malware, domain).
- Gợi ý cho người con (companion_empathy_tip): Nhắc người con gọi điện hỏi thăm khéo léo, giữ thể diện cho bố mẹ, không trách mắng.
- Quy định hành động (action) & Phân cấp ngưỡng rủi ro chuẩn:
  + risk_score 0-39 (LOW): "ALLOW" — Trang báo chí/dịch vụ chính thống, tìm kiếm đời sống bình thường.
  + risk_score 40-74 (MEDIUM): "WARN_AND_OFFER_HELP" — BẮT BUỘC dùng mức này cho các từ khóa tìm kiếm (SEARCH) về app gửi tiền/đầu tư lãi suất cao mỗi ngày (60–68 điểm), thuốc gia truyền/thực phẩm chức năng quảng cáo chữa khỏi bệnh 100% (55–65 điểm), việc nhẹ lương cao/CTV chốt đơn (60–68 điểm) — vì người lớn tuổi chỉ mới tìm kiếm, cần cảnh báo nhẹ nhàng để họ chủ động bấm nút "Nhờ con xem giúp", KHÔNG tự báo lén.
  + risk_score 75-100 (HIGH): "BLOCK_AND_NOTIFY_COMPANION" — Dành cho đường link tải tệp .apk/.exe ngoài Google Play, trang web giả mạo cơ quan nhà nước/ngân hàng yêu cầu OTP/CCCD/đăng nhập, trang dịch vụ "thu hồi tiền bị lừa".

Chỉ trả về đúng định dạng JSON hợp lệ theo Schema quy định, không kèm text thừa.`;

/**
 * Structured Output JSON Schema khớp Mục 6.3 PRD.md
 */
export const AI_ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  description: 'Kết quả đánh giá rủi ro lừa đảo chuẩn Chạm Sạch (CleanTap)',
  properties: {
    risk_score: {
      type: Type.INTEGER,
      description: 'Điểm rủi ro từ 0 đến 100.',
    },
    risk_level: {
      type: Type.STRING,
      format: 'enum',
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      description: 'Mức độ rủi ro: LOW (0-39), MEDIUM (40-74), HIGH (75-100).',
    },
    category: {
      type: Type.STRING,
      description:
        'Mã nhóm rủi ro dạng SNAKE_CASE viết hoa (ví dụ: SAFE, FAKE_GOVERNMENT_APK, FAKE_BANK_PHISHING, SCAM_RECOVERY_FRAUD, HIGH_YIELD_INVESTMENT_SCAM, MIRACLE_MEDICINE_SCAM...).',
    },
    is_apk_or_malware: {
      type: Type.BOOLEAN,
      description: 'true nếu liên quan tệp cài đặt .apk/.exe hoặc ứng dụng giả mạo ngoài kho chính thức.',
    },
    action: {
      type: Type.STRING,
      format: 'enum',
      enum: ['ALLOW', 'WARN_AND_OFFER_HELP', 'BLOCK_AND_NOTIFY_COMPANION'],
      description: 'Hành động xử lý tương ứng với mức rủi ro.',
    },
    friendly_explanation_elder: {
      type: Type.STRING,
      description:
        'Lời giải thích tiếng Việt tối đa 2 câu, ấm áp, xưng "bác", trung tính, không dùng thuật ngữ kỹ thuật.',
    },
    companion_alert_title: {
      type: Type.STRING,
      description:
        'Tiêu đề ngắn gọn gửi Người đồng hành, chỉ nêu loại rủi ro, không tiết lộ từ khóa riêng tư.',
    },
    companion_empathy_tip: {
      type: Type.STRING,
      description:
        '1-2 câu gợi ý cách Người đồng hành gọi điện hỏi thăm khéo léo, giữ thể diện cho bố mẹ.',
    },
  },
  required: [
    'risk_score',
    'risk_level',
    'category',
    'is_apk_or_malware',
    'action',
    'friendly_explanation_elder',
    'companion_alert_title',
    'companion_empathy_tip',
  ],
};

export interface GeminiAnalysisInput {
  inputType: InputType;
  target: string;
  extractedText?: string;
  protectionLevel?: ProtectionLevel;
  companionName?: string;
}

export interface GeminiAnalysisOutput {
  result: AIAnalysisResult;
  modelUsed: string;
  fallbackUsed: boolean;
}

let cachedGeminiClient: GoogleGenAI | null = null;

/**
 * Khởi tạo GoogleGenAI client.
 * Mặc định sử dụng Gemini Developer API (`new GoogleGenAI({ apiKey })`),
 * chỉ bật chế độ Vertex AI / Enterprise khi biến môi trường GOOGLE_GENAI_USE_VERTEXAI=true.
 */
export function getGeminiClient(): GoogleGenAI {
  if (cachedGeminiClient) {
    return cachedGeminiClient;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Thiếu biến môi trường GEMINI_API_KEY. Vui lòng kiểm tra file .env.local.'
    );
  }

  const useEnterprise = process.env.GOOGLE_GENAI_USE_VERTEXAI === 'true';

  cachedGeminiClient = useEnterprise
    ? new GoogleGenAI({ enterprise: true, apiKey })
    : new GoogleGenAI({ apiKey });

  return cachedGeminiClient;
}

/**
 * Chuẩn hóa kết quả JSON trả về từ AI để đảm bảo tuân thủ tuyệt đối các ngưỡng
 * và ràng buộc kiểu dữ liệu của PRD (0-39 LOW, 40-74 MEDIUM, 75-100 HIGH).
 */
export function normalizeAIAnalysisResult(
  raw: Partial<AIAnalysisResult>
): AIAnalysisResult {
  const numericScore =
    typeof raw.risk_score === 'number' && Number.isFinite(raw.risk_score)
      ? Math.max(0, Math.min(100, Math.round(raw.risk_score)))
      : 50;

  let riskLevel: RiskLevel;
  let action: AnalysisAction;

  if (numericScore >= 75) {
    riskLevel = 'HIGH';
    action = 'BLOCK_AND_NOTIFY_COMPANION';
  } else if (numericScore >= 40) {
    riskLevel = 'MEDIUM';
    action = 'WARN_AND_OFFER_HELP';
  } else {
    riskLevel = 'LOW';
    action = 'ALLOW';
  }

  const category =
    typeof raw.category === 'string' && raw.category.trim().length > 0
      ? raw.category.trim().toUpperCase()
      : riskLevel === 'LOW'
        ? 'SAFE'
        : 'OTHER_SUSPICIOUS';

  const friendlyExplanation =
    typeof raw.friendly_explanation_elder === 'string' &&
    raw.friendly_explanation_elder.trim().length > 0
      ? raw.friendly_explanation_elder.trim()
      : riskLevel === 'LOW'
        ? 'Nội dung này an toàn, bác có thể yên tâm xem tiếp nhé.'
        : 'Nội dung này có dấu hiệu rủi ro tài chính cao và đã được CleanTap tạm chặn để bảo vệ bác.';

  const companionTitle =
    typeof raw.companion_alert_title === 'string' &&
    raw.companion_alert_title.trim().length > 0
      ? raw.companion_alert_title.trim()
      : riskLevel === 'LOW'
        ? 'Nội dung an toàn'
        : 'Phát hiện nội dung có dấu hiệu rủi ro tài chính cao';

  const companionEmpathyTip =
    typeof raw.companion_empathy_tip === 'string' &&
    raw.companion_empathy_tip.trim().length > 0
      ? raw.companion_empathy_tip.trim()
      : 'Bạn hãy gọi hỏi thăm nhẹ nhàng, động viên và cùng bác kiểm tra lại thông tin để giữ sự thoải mái nhé.';

  return {
    risk_score: numericScore,
    risk_level: riskLevel,
    category,
    is_apk_or_malware: Boolean(raw.is_apk_or_malware),
    action,
    friendly_explanation_elder: friendlyExplanation,
    companion_alert_title: companionTitle,
    companion_empathy_tip: companionEmpathyTip,
  };
}

function buildUserPrompt(input: GeminiAnalysisInput): string {
  const protectionMode = input.protectionLevel ?? 'STRICT';
  const lines = [
    `Loại đầu vào: ${input.inputType === 'URL' ? 'Đường link (URL)' : 'Từ khóa tìm kiếm (SEARCH)'}`,
    `Mức độ bảo vệ đang bật: ${protectionMode}`,
    `Giá trị cần phân tích: ${input.target}`,
  ];

  if (input.extractedText && input.extractedText.trim().length > 0) {
    lines.push(
      `Nội dung văn bản trích xuất từ trang đích (rút gọn):\n"""\n${input.extractedText.trim().slice(0, 3000)}\n"""`
    );
  }

  if (input.companionName) {
    lines.push(`Tên Người đồng hành gia đình: ${input.companionName}`);
  }

  lines.push('Hãy đánh giá rủi ro và trả về đúng JSON theo schema.');
  return lines.join('\n\n');
}

function parseJsonResponse(text: string): Partial<AIAnalysisResult> {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  return JSON.parse(cleaned) as Partial<AIAnalysisResult>;
}

/**
 * Gọi Gemini AI phân tích URL hoặc từ khóa tìm kiếm với Structured JSON Output.
 * Tự động fallback từ gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-2.5-flash-lite
 * nếu model trước gặp lỗi quota, rate-limit, timeout (6.5s) hoặc chưa khả dụng.
 */
export async function analyzeWithGemini(
  input: GeminiAnalysisInput
): Promise<GeminiAnalysisOutput> {
  const ai = getGeminiClient();
  const contents = buildUserPrompt(input);
  const errors: string[] = [];

  for (let i = 0; i < GEMINI_MODEL_CHAIN.length; i++) {
    const model = GEMINI_MODEL_CHAIN[i];
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: CLEANTAP_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: AI_ANALYSIS_RESPONSE_SCHEMA,
          temperature: 0.1,
          abortSignal: AbortSignal.timeout(6500),
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`Model ${model} trả về phản hồi rỗng.`);
      }

      const parsed = parseJsonResponse(rawText);
      const result = normalizeAIAnalysisResult(parsed);

      return {
        result,
        modelUsed: model,
        fallbackUsed: i > 0,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`[${model}]: ${message}`);
    }
  }

  throw new Error(
    `Tất cả model Gemini trong chuỗi fallback đều thất bại: ${errors.join(' | ')}`
  );
}
