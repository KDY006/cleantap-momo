# Nghiệm thu web Chạm An Tâm

## 1. Chuẩn bị

- Tạo dự án Supabase dùng riêng cho thử nghiệm. Chạy bootstrap và migration theo [README](README.md#cấu-hình-dịch-vụ-cho-bản-web-thử-nghiệm).
- Cấu hình `SUPABASE_URL`, `SUPABASE_SECRET_KEY` và `GEMINI_API_KEY` trong môi trường máy chủ. Bổ sung khóa ElevenLabs nếu cần thử giọng đọc và Serper nếu cần kết quả tìm kiếm trực tuyến.
- Dùng `npm.cmd run dev` để thử trên máy tính. Với hai thiết bị thật, triển khai lên một URL HTTPS có thể truy cập từ cả hai máy.

## 2. Thử luồng Bố/Mẹ và Người đồng hành

1. Mở `/elder` trên thiết bị thứ nhất. Nhập `https://cap-nhat-vneid.example/VNeID_v2.apk` và kiểm tra. URL mẫu phải bị chặn, kèm trạng thái chưa có người đồng hành nhận cảnh báo.
2. Chọn **Mời người thân → Tạo link mời**. Mở link trên thiết bị thứ hai và bấm **Đồng ý kết nối**. Kiểm tra máy Bố/Mẹ chuyển sang đã kết nối. Mở lại link từ cửa sổ khác để xác nhận link dùng một lần.
3. Kiểm tra lại URL mẫu trên máy Bố/Mẹ. Người đồng hành thấy cảnh báo mức cao trong **Cần xử lý** và có thể chọn **Giữ chặn**. Cảnh báo chuyển sang **Đã xử lý**.
4. Kiểm tra từ khóa mẫu `app gửi tiền nhận lãi mỗi ngày uy tín` ở Nghiêm ngặt. Chọn **Gửi nhờ người thân xem giúp**, xác nhận an toàn từ máy Người đồng hành, rồi thử **Xem kết quả đã duyệt** trên máy Bố/Mẹ. Tải lại trang Người đồng hành để kiểm tra lịch sử của phiên.
5. Mở **Cài đặt** bên Người đồng hành và chuyển sang **Cơ bản**. Kiểm tra nhãn chế độ bên Bố/Mẹ thay đổi. Thử lại từ khóa mẫu để thấy hành động xem tiếp sau cảnh báo.
6. Trên máy Bố/Mẹ, mở **Kết nối gia đình → Ngắt kết nối**. Máy Người đồng hành phải quay về màn chờ lời mời trong vài giây. Ghép đôi lại bằng link mới và kiểm tra danh sách của lần ghép đôi mới. Dùng một hồ sơ thứ hai để xác nhận cảnh báo của hai gia đình được cô lập.

## 3. Thử lỗi và xác nhận AI

- Chặn mạng, lỗi phản hồi và giọng đọc. Màn cảnh báo vẫn có lời giải thích bằng chữ. Thử gửi lại sau lỗi để thấy một thẻ cảnh báo cho cùng thao tác.
- Thử một tin nhắn mẫu qua Gemini. Trong Network của trình duyệt, phản hồi phân tích phải có `source: "GEMINI_AI"`. Nếu hiện `FALLBACK_SAFE`, kiểm tra khóa và cấu hình model trên máy chủ.
- Kiểm tra tám tình huống mẫu ở `/`. Nút **Làm mới phiên demo** chỉ đặt lại dữ liệu trong trình duyệt.
- Khi giao diện web và luồng hai thiết bị đạt, mới dùng [hướng dẫn đóng gói Android](mobile/HUONG_DAN_DONG_GOI_APK.md) với URL HTTPS đã kiểm tra.
