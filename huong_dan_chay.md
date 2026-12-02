# Chạy và trình diễn Chạm An Tâm

## Trình diễn tại chỗ

Chạy `npm.cmd ci` rồi `npm.cmd run dev` trong thư mục dự án. Mở `http://localhost:3000`.

1. Bấm **Làm mới phiên demo**. Màn hình Bố/Mẹ ở chế độ Nghiêm ngặt và máy người đồng hành đang chờ cảnh báo mới.
2. Bấm kịch bản **1** để thấy link mẫu bị chặn và banner mô phỏng xuất hiện. Bấm **Giữ chặn** để xem kết quả quay về máy Bố/Mẹ.
3. Bấm kịch bản **8** khi đang ở Nghiêm ngặt. Gửi nhờ người thân xem giúp, bấm **Xác nhận an toàn** bên người đồng hành rồi thử mở trang mẫu.
4. Chuyển sang **Cơ bản** và chạy lại kịch bản **8**. Bố/Mẹ có thể chọn **Đã đọc lưu ý, vẫn mở trang**. Kịch bản **4–5** minh họa hành vi tương tự với tìm kiếm.
5. Thử **6–7** để thấy nội dung mức thấp. Mở **Nhật ký cảnh báo** để xem các việc đã xử lý. Phiên demo mới đưa cả hai màn hình về trạng thái ban đầu.

Trên điện thoại, chuyển vai bằng hai tab ở đầu cụm màn hình. Có thể vuốt ngang trên dải kịch bản để thấy đủ tám lựa chọn.

## Thử nghiệm hai thiết bị thật

1. Mở dự án Supabase riêng cho demo, chạy [SQL khởi tạo](README.md#khởi-tạo-supabase-thử-nghiệm) và kiểm tra Realtime cho `alerts`, `family_settings`.
2. Trong Vercel, import repo dưới tài khoản của bạn và cấu hình các biến môi trường trong [README](README.md#cấu-hình-thử-nghiệm-hai-thiết-bị). Redeploy sau khi thêm biến. Dùng URL HTTPS bạn có thể mở trên cả hai thiết bị.
3. Mở `/companion` trên thiết bị thứ nhất và `/elder` trên thiết bị thứ hai. Cả hai mặc định dùng hồ sơ `demo-elder-device-01`. Có thể mở link từ phần **Ghép đôi** trên máy người đồng hành để đặt lại đúng hồ sơ demo trên máy Bố/Mẹ.
4. Sau khi thấy **Đã kết nối đồng bộ**, đổi Cơ bản hoặc Nghiêm ngặt trên `/companion` và kiểm tra nhãn chế độ trên `/elder`. Thử một URL báo chính thống như `https://vnexpress.net`, sau đó kiểm tra chuỗi mẫu `https://cap-nhat-vneid.example/VNeID_v2.apk` để xác nhận cảnh báo xuất hiện ở cả hai máy. Link tải giả dùng tên miền dành riêng cho ví dụ.
5. Thử từ khóa mẫu `app gửi tiền nhận lãi mỗi ngày uy tín`. Bấm gửi nhờ, duyệt ở `/companion` rồi mở **Xem kết quả đã duyệt** ở `/elder`.
6. Kiểm tra **Nghe hướng dẫn** và **Nghe lại** trên cả Chrome và điện thoại. Nếu trình duyệt cần tương tác trước khi phát âm thanh, bấm nút trực tiếp. Nếu không có tiếng, kiểm tra khóa ElevenLabs, giọng được chọn và hạn mức tài khoản.

Dùng `/` để gửi cho ban giám khảo khi họ chỉ cần thử bản trình diễn. Dùng `/elder` và `/companion` để quay luồng đồng bộ hai máy với dữ liệu giả.

## Cài PWA và chuyển sang APK

Trên Chrome Android, mở bản HTTPS tại `/elder` và chọn **Cài đặt ứng dụng** nếu trình duyệt cung cấp. Trong ứng dụng khác, chọn **Chia sẻ** rồi chọn Chạm An Tâm nếu thiết bị hiển thị ứng dụng trong danh sách. Khả năng nhận dữ liệu qua Share Target tùy trình duyệt và hệ điều hành.

APK đã có dự án native trong `android/`. Xem [hướng dẫn đóng gói và cài trên thiết bị](mobile/HUONG_DAN_DONG_GOI_APK.md).

## Dữ liệu từ phiên bản cũ

Đổi tên thương hiệu không cần chạy lệnh xóa toàn bộ `url_cache`. Mã đọc cache tự chuẩn hóa tên cũ. Để đánh giá bản ghi tìm kiếm cũ trong Supabase thử nghiệm, chạy lệnh kiểm kê sau:

```sql
SELECT count(*) AS legacy_search_rows FROM public.url_cache WHERE input_type = 'SEARCH';
```

Nếu cần dọn các bản ghi đó, xác nhận đúng dự án và sao lưu trước khi chạy `DELETE FROM public.url_cache WHERE input_type = 'SEARCH';` trong SQL Editor. Ứng dụng hiện chỉ lưu mới các đánh giá URL có rủi ro và không có tham số truy vấn.
