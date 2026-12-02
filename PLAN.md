# Nâng cấp Chạm An Tâm trên web trước khi đóng APK

## 1. Mục tiêu

Hoàn thiện giao diện mobile và luồng gia đình từ **kiểm tra link → nhờ người thân → nhận phản hồi**. Giữ logo, bảng màu và tên Chạm An Tâm. `/elder` và `/companion` là hai giao diện dùng thử với backend thật. Trang `/` giữ tám kịch bản mẫu để trình bày. Bản Android đóng gói `/elder` sau khi hai vai đã qua kiểm thử web.

## 2. Làm lại bố cục mobile

- **Bố/Mẹ.** Màn đầu tập trung vào một hành động chính **Kiểm tra link hoặc tin nhắn**. Giữ **Nghe hướng dẫn** và đặt **Mời người thân** ở vị trí dễ tìm. Người dùng có thể kiểm tra ngay rồi ghép đôi sau. Khi nhận nội dung chia sẻ, hiện đúng nội dung cần kiểm tra và trạng thái đang xử lý.
- **Màn kết quả.** Mỗi mức rủi ro hiển thị kết luận, lý do bằng tiếng Việt dễ hiểu và hành động tiếp theo. Mức thấp có nút mở trang. Mức nghi vấn có nút nhờ người thân. Mức cao ghi rõ đã chặn và cho biết cảnh báo đã đến người thân hay cần gửi lại. Gom nút nghe và các thao tác liên quan vào cùng cụm để dễ tìm.
- **Người đồng hành.** Đưa việc **Cần xử lý** lên đầu và chuyển lịch sử vào mục **Đã xử lý**. Mỗi thẻ cho biết cảnh báo do hệ thống tự chặn hay do Bố/Mẹ chủ động gửi nhờ. Bố trí đổi chế độ và quản lý kết nối ở mục riêng. Các nút xử lý có trạng thái đang gửi, thành công và thử lại.

## 3. Hoàn thiện luồng gia đình

- **Ghép đôi riêng cho từng phiên.** Tạo phiên khi Bố/Mẹ kiểm tra lần đầu hoặc mời người thân. Phiên dùng thử có thời hạn 24 giờ. Link mời dùng một lần, hết hạn sau 10 phút, có thể tạo lại hoặc thu hồi. Người đồng hành mở link và xác nhận trước khi nhận cảnh báo. Bố/Mẹ có thể ngắt kết nối.
- **Đổi cách kiểm tra quyền.** Thêm API tạo phiên, tạo và nhận lời mời, ngắt ghép đôi và đọc trạng thái của một cảnh báo. Các API phân tích, cài đặt và giải quyết cảnh báo lấy hồ sơ và vai trò từ cookie `HttpOnly`, thay cho `device_id` do giao diện gửi lên. Quyền duyệt chỉ áp dụng cho đúng yêu cầu mức nghi vấn trong cùng hồ sơ. Hai màn hình cập nhật mỗi 3 giây khi đang mở và tải lại ngay khi quay về ứng dụng.
- **Giữ đúng hành vi bảo vệ.** Nghiêm ngặt là mặc định. Cơ bản cho phép chủ động xem tiếp sau khi đọc cảnh báo mức nghi vấn. Nghiêm ngặt chờ người thân xác nhận. Mức cao luôn giữ chặn. Khi chưa ghép đôi, cảnh báo chỉ hiện trên máy Bố/Mẹ. Nếu gửi lỗi, nút thử lại dùng cùng mã yêu cầu để tránh tạo cảnh báo trùng. Giọng đọc là tùy chọn, nên nội dung và thao tác vẫn đầy đủ khi âm thanh hoặc Gemini gặp lỗi.

## 4. Nghiệm thu web rồi chuyển sang Android

- Kiểm tra ở chiều rộng **320 px và 390 px**, với bàn phím và cỡ chữ tăng. Màn cảnh báo ở cỡ chữ mặc định phải thấy lý do và nút quay về trong khung **390 × 844**.
- Chạy trọn luồng trên **hai thiết bị qua cùng máy chủ thử nghiệm**. Kiểm tra mời mới, link hết hạn hoặc đã dùng, gửi nhờ, duyệt, giữ chặn và ngắt kết nối. Dùng thêm một hồ sơ để xác nhận hai gia đình chỉ thấy cảnh báo của mình.
- Chạy tám kịch bản mẫu, kiểm chứng ít nhất một lượt Gemini thật và thử riêng lỗi mạng, lỗi giọng đọc, gửi lại và tải lại trang. Chốt khi ESLint, TypeScript, bản build web và các luồng trên đều đạt.
- Sau khi nghiệm thu web, dùng đúng phiên bản đó để tạo APK cho Bố/Mẹ và thử nhận link trên Android thật. `/companion` tiếp tục là giao diện để trình bày hướng phát triển lên Mini App MoMo.
