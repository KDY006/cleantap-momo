# Kiến trúc kỹ thuật Chạm An Tâm

## Giao diện và nền tảng

| Đường dẫn | Vai trò | Dữ liệu |
| --- | --- | --- |
| `/` | Hai giao diện minh họa với tám kịch bản và bốn mẫu Ảnh/QR | Danh sách cảnh báo và chế độ nằm trong phiên trình duyệt. |
| `/elder` | Kiểm tra link, đọc cảnh báo và mời người thân | Phiên Bố/Mẹ dùng cookie riêng. Link hoặc tin nhắn chia sẻ được đọc từ fragment rồi bỏ khỏi thanh địa chỉ. |
| `/companion` | Xem việc cần xử lý, phản hồi và đổi chế độ bảo vệ | Phiên Người đồng hành dùng cookie riêng được tạo khi chấp nhận lời mời. |

Mã dùng Next.js App Router, React, Supabase PostgreSQL và Capacitor Android. Gemini đánh giá những trường hợp cần phân tích. Serper cung cấp tìm kiếm và ElevenLabs phát giọng đọc khi có cấu hình. Khi Gemini hoặc TTS lỗi, các quy tắc và lời giải thích bằng chữ tiếp tục phục vụ người dùng.

```mermaid
sequenceDiagram
    participant E as Máy Bố/Mẹ
    participant A as Next.js API
    participant D as Supabase
    participant C as Người đồng hành
    E->>A: Bắt đầu phiên riêng
    A->>D: Tạo hồ sơ và băm khóa phiên
    E->>A: Tạo lời mời
    E-->>C: Chia sẻ link có fragment
    C->>A: Đồng ý và dùng mã mời một lần
    A->>D: Nhận lời mời và tạo mã ghép đôi mới
    E->>A: Phân tích link hoặc tin nhắn
    A-->>E: Mức rủi ro và lý do
    E->>A: Gửi nhờ xem một kết quả nghi vấn
    A->>D: Ghi một cảnh báo theo mã yêu cầu
    C->>A: Tải cảnh báo của lần ghép đôi
    C->>A: Phản hồi cảnh báo
    E->>A: Tải trạng thái của cảnh báo
    A-->>E: Hiển thị phản hồi
```

## Phiên và dữ liệu

- Cookie phiên chứa chuỗi ngẫu nhiên. Bảng `family_settings` lưu giá trị băm của từng vai và thời điểm hết hạn. Một hồ sơ có tối đa một người đồng hành tại một thời điểm. Mỗi lần ghép đôi có `connection_id` riêng để cách ly với cảnh báo của lần ghép đôi cũ.
- Lời mời hết hạn sau tối đa 10 phút. Lệnh cập nhật nhận lời mời kiểm tra thời hạn và mã mời ngay trong cùng thao tác ghi. Ngắt kết nối thu hồi cả quyền truy cập của thiết bị kia và lời mời đang còn hiệu lực, đồng thời đặt lại chế độ Nghiêm ngặt.
- Các API phân tích và cảnh báo lấy danh tính từ cookie trên máy chủ. Tài khoản PostgREST công khai bị thu quyền truy cập `family_settings`, `alerts` và `url_cache`. Theo thời hạn của phiên thử, ứng dụng cho phép tạo hồ sơ mới nếu phiên cũ đã hết hạn.
- Bảng `alerts` ghi kết quả mức cao khi đã ghép đôi hoặc kết quả nghi vấn được Bố/Mẹ chủ động gửi. Lượt kiểm tra mức thấp không tạo cảnh báo gia đình. Bản ghi URL hiển thị origin, văn bản nguy hiểm cao dùng mô tả chung, và lời nhờ kiểm tra văn bản chỉ lưu đoạn trích ngắn.
- Dữ liệu dùng thử đã hết hạn có thể được dọn định kỳ trong Supabase thử nghiệm theo chính sách của đội. Việc hết hạn tài khoản phiên thu hồi quyền đọc qua API.

## API mới và thay đổi chính

| Phương thức và đường dẫn | Hành vi |
| --- | --- |
| `POST /api/v1/family-session` | Tạo hoặc nối lại phiên Bố/Mẹ. |
| `POST /api/v1/family-session/invite` | Tạo và thay thế link mời chưa dùng. |
| `DELETE /api/v1/family-session/invite` | Thu hồi lời mời hoặc ngắt ghép đôi. |
| `POST /api/v1/family-session/join` | Xác nhận lời mời và tạo phiên Người đồng hành. |
| `GET /api/v1/settings` | Trả trạng thái, vai trò và chế độ hiện tại. |
| `PATCH /api/v1/settings` | Người đồng hành cập nhật chế độ hoặc tên hiển thị. |
| `POST /api/v1/analyze-url`, `POST /api/v1/analyze-search` | Phân tích link (hỗ trợ Punycode, wrapper MXH, `<meta refresh>`, ngữ cảnh tin nhắn đi kèm & lọc HTML ẩn chống Prompt Injection), tin nhắn hoặc SĐT/STK theo phiên và chế độ lưu trên máy chủ. |
| `POST /api/v1/analyze-image` | Giải mã QR cục bộ kết hợp Gemini Multimodal phân tích ảnh chụp màn hình/công văn/mã QR trong RAM, không lưu ảnh gốc. |
| `POST /api/v1/alerts/vishing` | Ghi nhận cảnh báo cuộc gọi nghi lừa đảo một lần theo `request_id` sang Người đồng hành. |
| `GET /api/v1/alerts`, `GET /api/v1/alerts/{id}` | Bố/Mẹ tải phản hồi gần đây và trạng thái cảnh báo trong lần ghép đôi hiện tại. |
| `POST /api/v1/companion/request-help` | Xác minh kết quả phân tích đã ký và ghi cảnh báo một lần theo mã yêu cầu. |
| `GET /api/v1/companion/alerts`, `POST /api/v1/companion/resolve` | Người đồng hành đọc và xử lý cảnh báo của lần ghép đôi đang hoạt động. |

Các màn hình cập nhật mỗi ba giây khi đang hiển thị hoặc khi cửa sổ được đưa trở lại. Các câu hướng dẫn và cảnh báo cố định ưu tiên phát tệp âm thanh tĩnh trong `public/audio/` trước khi gọi `/api/v1/tts`. Nguồn `GEMINI_AI` xác nhận đã gọi AI. Nguồn `FALLBACK_SAFE` báo ứng dụng đang dùng quy tắc dự phòng.

## Triển khai

Cài và thử web theo [README](README.md) và [hướng dẫn nghiệm thu](huong_dan_chay.md). Sau khi luồng hai thiết bị đạt, dùng cùng bản web HTTPS để tạo APK cho Bố/Mẹ (`capacitor.config.ts` đặt `appStartPath: "/elder"` và `errorPath: "offline.html"` dùng trang ngoại tuyến có SVG nội tuyến cùng `CleanTapNative.retryLoad()` giữ nguyên link/tin nhắn vừa chia sẻ khi có mạng trở lại). Người đồng hành dùng web làm cơ sở cho thử nghiệm MoMo Mini App WebView khi có quyền truy cập nền tảng. [Hướng dẫn Android](mobile/HUONG_DAN_DONG_GOI_APK.md)
