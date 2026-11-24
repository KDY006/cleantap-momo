import type { DemoScenario } from '@/types';

/**
 * Bộ 7 Kịch bản Test mẫu cho Ban Giám Khảo MoMo Hackathon (Mục 7.3 PRD).
 * Thứ tự, nhãn, kênh, đầu vào và điểm rủi ro khớp chính xác 100% với đặc tả PRD.
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 1,
    label: '[Zalo] Link tải VNeID giả',
    channel: 'Zalo',
    inputType: 'URL',
    inputValue: 'https://dichvucong-vneid-capnhat.xyz/VNeID_v2.apk',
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
    inputValue: 'https://vcb-xacthuc-sinhtrachoc.com/login',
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
    inputValue: 'https://hotro-thuhoitien-treo247.net',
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
];
