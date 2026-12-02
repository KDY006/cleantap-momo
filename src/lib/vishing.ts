import type { VishingScenarioKey } from '@/types';

export interface VishingScenarioDefinition {
  key: VishingScenarioKey;
  label: string;
  targetSummary: string;
  alertTitle: string;
  elderMessage: string;
  empathyTip: string;
  audioPath: string;
}

export const VISHING_SCENARIO_CONFIG: Record<VishingScenarioKey, VishingScenarioDefinition> = {
  AUTHORITY_THREAT: {
    key: 'AUTHORITY_THREAT',
    label: 'Tự xưng Công an / Tòa án / Thuế / Điện lực dọa khóa máy hoặc cài app',
    targetSummary: 'Cuộc gọi tự xưng cơ quan nhà nước dọa khóa máy / cài app',
    alertTitle: 'CẢNH BÁO KHẨN: Bố/Mẹ đang nghe cuộc gọi tự xưng cơ quan nhà nước',
    elderMessage:
      'Bác bình tĩnh cúp máy ngay nhé. Công an, Tòa án, Thuế và Điện lực không bao giờ yêu cầu cài ứng dụng lạ hay làm việc qua điện thoại.',
    empathyTip:
      'Bác vừa báo đang nghe cuộc gọi nghi tự xưng Công an hoặc cơ quan nhà nước gây hoang mang. Bạn hãy gọi ngay cho bác bằng số quen để trấn an tinh thần, nhắc bác không tải app hay chuyển tiền nhé.',
    audioPath: '/audio/vishing-authority.mp3',
  },
  BANK_OTP_TRAP: {
    key: 'BANK_OTP_TRAP',
    label: 'Tự xưng Ngân hàng / Ví MoMo đòi mã OTP hoặc mật khẩu',
    targetSummary: 'Cuộc gọi tự xưng ngân hàng / ví điện tử hỏi OTP',
    alertTitle: 'CẢNH BÁO KHẨN: Cuộc gọi nghi đòi mã OTP ngân hàng / Ví MoMo',
    elderMessage:
      'Bác cúp máy ngay và tuyệt đối không đọc mật khẩu hay mã OTP cho bất kỳ ai. Nhân viên ngân hàng và MoMo thật không bao giờ hỏi các mã này.',
    empathyTip:
      'Bác vừa báo có người gọi hỏi mã OTP hoặc mật khẩu tài khoản. Bạn hãy gọi ngay hỗ trợ bác kiểm tra ví/tài khoản trên ứng dụng chính thức nhé.',
    audioPath: '/audio/vishing-bank.mp3',
  },
  SAFE_ACCOUNT_TRANSFER: {
    key: 'SAFE_ACCOUNT_TRANSFER',
    label: 'Bảo chuyển tiền vào "tài khoản an toàn / tạm giữ" hoặc đóng phí nhận quà',
    targetSummary: 'Cuộc gọi yêu cầu chuyển tiền vào tài khoản tạm giữ / đóng phí',
    alertTitle: 'CẢNH BÁO KHẨN: Cuộc gọi yêu cầu chuyển tiền tạm giữ hoặc đóng phí',
    elderMessage:
      'Không có tài khoản an toàn hay tạm giữ nào của cơ quan nhà nước cả. Bác cúp máy ngay và không chuyển bất kỳ khoản tiền nào nhé.',
    empathyTip:
      'Bác vừa gặp cuộc gọi thúc giục chuyển tiền tạm giữ hoặc đóng phí nhận quà. Bạn hãy gọi điện trò chuyện nhẹ nhàng ngay để ngăn chuyển khoản kịp thời nhé.',
    audioPath: '/audio/vishing-transfer.mp3',
  },
  IMPERSONATED_RELATIVE: {
    key: 'IMPERSONATED_RELATIVE',
    label: 'Giọng giống người thân gọi từ số lạ vay tiền hoặc báo cấp cứu gấp',
    targetSummary: 'Cuộc gọi số lạ mạo danh người thân vay tiền / báo cấp cứu',
    alertTitle: 'CẢNH BÁO KHẨN: Cuộc gọi số lạ nghi giả giọng người thân',
    elderMessage:
      'Kẻ gian có thể giả giọng nói qua điện thoại. Bác hãy cúp máy và gọi trực tiếp vào số điện thoại quen của người thân để kiểm chứng trước nhé.',
    empathyTip:
      'Bác vừa nhận cuộc gọi số lạ nói giọng giống người thân nhờ chuyển tiền gấp. Bạn hãy gọi lại ngay bằng số thường liên lạc để bác nghe giọng thật và yên tâm nhé.',
    audioPath: '/audio/vishing-relative.mp3',
  },
};
