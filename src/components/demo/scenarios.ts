import type { AIAnalysisResult, AlertRow, DemoScenario, InputType, SearchResultItem } from '@/types';

/**
 * Bộ kịch bản dùng dữ liệu mẫu cố định cho buổi trình diễn MoMo.
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 1,
    label: '[Zalo] Link tải VNeID giả',
    channel: 'Zalo',
    inputType: 'URL',
    inputValue: 'https://cap-nhat-vneid.example/VNeID_v2.apk',
    expectedRiskLevel: 'HIGH',
    expectedRiskScore: 98,
    description:
      'Chặn cứng lớp 1 (.apk), đọc giọng nói cảnh báo, công khai báo sang máy Người đồng hành.',
  },
  {
    id: 2,
    label: '[SMS] Giả Vietcombank khóa TK',
    channel: 'SMS',
    inputType: 'URL',
    inputValue: 'https://xac-thuc-ngan-hang.example/login',
    expectedRiskLevel: 'HIGH',
    expectedRiskScore: 95,
    description:
      'Chặn cứng (nhái thương hiệu + yêu cầu OTP), báo sang máy Người đồng hành kèm gợi ý trò chuyện.',
  },
  {
    id: 3,
    label: '[Facebook] Thu hồi tiền bị lừa',
    channel: 'Facebook',
    inputType: 'URL',
    inputValue: 'https://ho-tro-thu-hoi-tien.example',
    expectedRiskLevel: 'HIGH',
    expectedRiskScore: 88,
    description:
      'Chặn cứng, giải thích dấu hiệu lừa đảo cấp 2, báo Người đồng hành gọi hỗ trợ.',
  },
  {
    id: 4,
    label: '[Tìm kiếm] App lãi suất cao',
    channel: 'Tìm kiếm',
    inputType: 'SEARCH',
    inputValue: 'app gửi tiền nhận lãi mỗi ngày uy tín',
    expectedRiskLevel: 'MEDIUM',
    expectedRiskScore: 65,
    description:
      'Ẩn kết quả rủi ro, hiện thẻ giải thích + nút to "Nhờ con xem giúp" (không báo lén).',
  },
  {
    id: 5,
    label: '[Tìm kiếm] Thuốc chữa tiểu đường',
    channel: 'Tìm kiếm',
    inputType: 'SEARCH',
    inputValue: 'thuốc gia truyền chữa khỏi tiểu đường 100%',
    expectedRiskLevel: 'MEDIUM',
    expectedRiskScore: 60,
    description:
      'Hiện thẻ cảnh báo nhẹ nhàng về quảng cáo thổi phồng + nút "Nhờ con xem giúp".',
  },
  {
    id: 6,
    label: '[Tin tức] Báo VnExpress sạch',
    channel: 'Tin tức',
    inputType: 'URL',
    inputValue: 'https://vnexpress.net',
    expectedRiskLevel: 'LOW',
    expectedRiskScore: 5,
    description:
      'Khớp Whitelist tức thì (<10ms), mở trang với thanh trạng thái Xanh "Trang web an toàn".',
  },
  {
    id: 7,
    label: '[Tìm kiếm] Tra cứu bình thường',
    channel: 'Tìm kiếm',
    inputType: 'SEARCH',
    inputValue: 'cách nấu canh chua cá lóc ngon',
    expectedRiskLevel: 'LOW',
    expectedRiskScore: 2,
    description:
      'Trả về danh sách kết quả tìm kiếm sạch dạng thẻ chữ to, không lưu và không báo sang máy con.',
  },
  {
    id: 8,
    label: '[Zalo] Link rao bán giá rẻ',
    channel: 'Zalo',
    inputType: 'URL',
    inputValue: 'https://rao-ban-gia-re.example',
    expectedRiskLevel: 'MEDIUM',
    expectedRiskScore: 55,
    description: 'So sánh cách mở một đường link mức nghi vấn ở hai chế độ bảo vệ.',
  },
];

const SCENARIO_DETAILS: Record<number, [string, string, string]> = {
  1: ['FAKE_GOVERNMENT_APK', 'Đường link này mời bác tải ứng dụng VNeID từ một nguồn lạ. Chạm An Tâm đã chặn để bảo vệ điện thoại của bác.', 'Đã chặn link tải VNeID giả'],
  2: ['FAKE_BANK_PHISHING', 'Trang này giả danh ngân hàng để hỏi thông tin xác thực. Bác đừng nhập mật khẩu hay đọc mã OTP cho ai nhé.', 'Đã chặn trang giả danh ngân hàng'],
  3: ['SCAM_RECOVERY_FRAUD', 'Lời hứa lấy lại tiền bị lừa có thể dẫn tới một khoản phí mới. Bác đừng chuyển thêm tiền theo lời nhắn này nhé.', 'Đã chặn link thu hồi tiền đáng ngờ'],
  4: ['HIGH_YIELD_INVESTMENT_SCAM', 'Lời hứa trả lãi cao mỗi ngày cần được kiểm chứng. Bác nên trao đổi với người thân trước khi chuyển tiền.', 'Mẹ nhờ xem lời mời đầu tư'],
  5: ['MIRACLE_MEDICINE_SCAM', 'Quảng cáo chữa khỏi bệnh chắc chắn cần được kiểm chứng. Bác hãy hỏi bác sĩ trước khi đổi thuốc hoặc điều trị.', 'Mẹ nhờ xem quảng cáo thuốc'],
  6: ['SAFE', 'Đây là địa chỉ nằm trong danh sách trang tin cậy của Chạm An Tâm.', ''],
  7: ['SAFE', 'Đây là câu hỏi về sinh hoạt thường ngày.', ''],
  8: ['OTHER_SUSPICIOUS', 'Trang rao bán này chưa được xác minh. Bác nên hỏi người thân trước khi đặt cọc.', 'Mẹ nhờ xem trang rao bán'],
};

export function getDemoAnalysis(inputType: InputType, target: string, trustedShortcut = false): AIAnalysisResult | null {
  const scenario = DEMO_SCENARIOS.find(
    (item) => item.inputType === inputType && item.inputValue.toLowerCase() === target.toLowerCase()
  ) ?? (trustedShortcut ? DEMO_SCENARIOS.find((item) => item.id === 6) : undefined);
  if (!scenario) return null;

  const [category, explanation, title] = SCENARIO_DETAILS[scenario.id];
  const level = scenario.expectedRiskLevel;
  return {
    risk_score: scenario.expectedRiskScore,
    risk_level: level,
    category,
    is_apk_or_malware: scenario.id === 1,
    action: level === 'HIGH' ? 'BLOCK_AND_NOTIFY_COMPANION' : level === 'MEDIUM' ? 'WARN_AND_OFFER_HELP' : 'ALLOW',
    friendly_explanation_elder: explanation,
    companion_alert_title: title,
    companion_empathy_tip: 'Mẹ xử lý rất cẩn thận rồi. Để con xem cùng mẹ và mình cùng tìm nguồn đáng tin nhé.',
  };
}

export function getDemoSearchResults(query: string): SearchResultItem[] {
  if (/canh chua/i.test(query)) {
    return [
      { title: 'Tìm công thức canh chua', link: 'https://vnexpress.net', snippet: 'Ví dụ về một nguồn tham khảo cho câu hỏi nấu ăn.' },
    ];
  }
  return [
    { title: 'Tìm thông tin từ báo VnExpress', link: 'https://vnexpress.net', snippet: 'Ví dụ về nguồn tin có thể đối chiếu.' },
    { title: 'Đối chiếu thông tin trên Tuổi Trẻ', link: 'https://tuoitre.vn', snippet: 'Ví dụ về nguồn tham khảo thứ hai.' },
  ];
}

export function createDemoAlert(
  deviceId: string,
  target: string,
  analysis: AIAnalysisResult,
  type: AlertRow['alert_type']
): AlertRow {
  return {
    id: Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16)).join('-'),
    device_id: deviceId,
    target_value: target,
    alert_type: type,
    title: analysis.companion_alert_title,
    empathy_tip: analysis.companion_empathy_tip,
    status: 'PENDING',
    category: analysis.category,
    risk_score: analysis.risk_score,
    risk_level: analysis.risk_level,
    created_at: new Date().toISOString(),
  };
}
