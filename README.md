# Chạm An Tâm

Chạm An Tâm giúp bố mẹ kiểm tra link và tin nhắn lạ. Hai vai có thể kết nối tạm thời để người thân nhận cảnh báo hoặc xem nội dung được chủ động gửi nhờ.

| Đường dẫn | Trải nghiệm |
| --- | --- |
| `/` | Tám kịch bản mẫu, hai màn hình và dữ liệu cục bộ trong phiên trình duyệt. |
| `/elder` | Bản web dành cho Bố/Mẹ và là giao diện sẽ đóng gói Android. |
| `/companion` | Bản web Người đồng hành. Mở bằng link mời từ máy Bố/Mẹ để vào đúng hồ sơ. |

## Chạy cục bộ

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở [http://localhost:3000](http://localhost:3000). Trang `/` chạy kịch bản mẫu ngay. Để dùng phân tích và ghép đôi thật, cấu hình dịch vụ bên dưới.

## Cấu hình dịch vụ cho bản web thử nghiệm

1. Chọn một dự án Supabase dùng riêng cho dữ liệu mẫu. Trong SQL Editor, chạy [bootstrap.sql](supabase/bootstrap.sql) nếu cần khởi tạo bảng, rồi chạy [migration phiên gia đình](supabase/migrations/202612020001_family_trials.sql). Migration bật RLS và chuyển quyền truy cập ba bảng sang máy chủ. Nó giữ các bản ghi hiện có. Hồ sơ demo đời trước cần tạo lại phiên bằng giao diện mới.
2. Sao chép [.env.example](.env.example) thành `.env.local` hoặc đặt các biến tương ứng trong môi trường hosting. `SUPABASE_URL` và `SUPABASE_SECRET_KEY` dùng trên server. Có thể dùng `SUPABASE_SERVICE_ROLE_KEY` nếu dự án thử nghiệm đang dùng khóa service role cũ. Khóa publishable dùng cho bản cũ không thay được khóa máy chủ.
3. Đặt `GEMINI_API_KEY` để thử AI thật. `SERPER_API_KEY` và `ELEVENLABS_API_KEY` bổ sung tìm kiếm và giọng đọc. Khi bật giọng đọc, `ELEVENLABS_VOICE_ID` là tùy chọn. Khởi động lại dev server hoặc triển khai lại để áp dụng biến.
4. Với hai điện thoại, mở bản HTTPS trên cả hai. Với một máy tính, dùng hai hồ sơ trình duyệt hoặc một cửa sổ thường và một cửa sổ riêng để có hai phiên độc lập. Chỉ nhập dữ liệu mẫu trong quá trình kiểm thử.

## Cách hoạt động

- Phiên thử hết hạn sau 24 giờ. Link mời dùng một lần trong tối đa 10 phút. Bố/Mẹ có thể thu hồi link hoặc ngắt kết nối. Lần ghép đôi mới có danh sách cảnh báo riêng.
- Nghiêm ngặt là mặc định. Cơ bản cho phép xem tiếp nội dung nghi vấn sau khi đọc cảnh báo. Mức nguy hiểm cao luôn bị chặn. Người đồng hành chỉ có thể xác nhận an toàn cho đúng yêu cầu mức nghi vấn.
- Kết quả mức thấp không được gửi cho người đồng hành. Cảnh báo URL chỉ hiển thị tên miền. Khi Bố/Mẹ chủ động gửi nhờ kiểm tra văn bản, người đồng hành thấy một đoạn trích ngắn. Dịch vụ phân tích và giọng đọc dùng đầu vào của thao tác được yêu cầu.

## Kiểm thử và mốc đóng gói

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

Để kiểm thử API, trỏ `FAMILY_TEST_URL` vào bản web chạy với cơ sở dữ liệu thử nghiệm rồi chạy `node tests/family-session-smoke.mjs`. Bài kiểm thử tạo hai hồ sơ mẫu với các vai và cảnh báo riêng.

Xem [hướng dẫn nghiệm thu web](huong_dan_chay.md) để thử trên hai thiết bị. Sau khi luồng này đạt, dùng phiên bản web đã chốt để [đóng gói Android](mobile/HUONG_DAN_DONG_GOI_APK.md).
