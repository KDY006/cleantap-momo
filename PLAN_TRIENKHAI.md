# Chạm An Tâm — APK Android dự thi, Mini App MoMo cho người đồng hành

## Chốt hướng sản phẩm

**Bản chính là APK Android cho Bố/Mẹ.** Người đồng hành dùng web trên thiết bị thứ hai và là vai trò sẽ chuyển lên Mini App MoMo. Ban giám khảo mở `/elder` để tự dùng chức năng kiểm tra link và tin nhắn qua AI. Trang `/` giữ tám kịch bản mẫu để giới thiệu nhanh. Đề thi yêu cầu sản phẩm dùng được trực tuyến ngay và AI tham gia vào chức năng cốt lõi. [Đề thi MoMo Tech Contest](https://techday.momo.vn/topic.html)

Rà soát dự án cho thấy đã có giao diện hai vai, API phân tích và mã Android nhận link chia sẻ. Ba việc cần ưu tiên là **kiểm chứng APK với máy chủ thật, cô lập dữ liệu giữa các phiên dùng thử và đưa luồng AI thật thành điểm vào cho giám khảo**. APK hiện có dùng tên miền mẫu. Luồng hai thiết bị hiện dựa vào `device_id` và hồ sơ dùng chung. [Cấu hình Android](F:/VibeCode/CleanTap_MOMO/capacitor.config.ts) · [README dự án](F:/VibeCode/CleanTap_MOMO/README.md)

## Triển khai bản dự thi

- **Android.** Giữ Capacitor và mã gói `vn.cleantap.elder`. Kết nối APK với bản HTTPS đã chốt. Màn đầu ưu tiên **Dán link hoặc tin nhắn** và hướng dẫn **Chia sẻ vào Chạm An Tâm**. Đặt ứng dụng làm trình duyệt mặc định là tùy chọn. Khi mất mạng, hiển thị trang báo lỗi đi kèm APK với nút thử lại và yêu cầu chia sẻ lại nội dung nếu cần. Chỉ chuyển trang sang trình duyệt khác khi chính sách bảo vệ cho phép. [Tài liệu Capacitor](https://capacitorjs.com/docs/v8/config) · [Cơ chế mở link trên Android](https://developer.android.com/training/app-links/create-deeplinks)
- **Phiên dùng thử hai thiết bị.** Thêm nút **Bắt đầu dùng thử** ở `/elder`. Máy chủ tạo hồ sơ riêng, cấp cookie phiên `HttpOnly` trong 24 giờ và tạo link mời Người đồng hành dùng một lần, hết hạn sau 10 phút. Bố/Mẹ có thể tạo lại link khi hết hạn. Máy chủ xác định hồ sơ và vai trò từ cookie, rồi kiểm tra quyền trên API đọc cảnh báo, đổi chế độ và duyệt yêu cầu. Supabase phục vụ qua máy chủ. Hai màn hình cập nhật mỗi 3 giây khi đang mở và tải lại ngay khi người dùng quay lại ứng dụng.
- **Luồng AI thật.** Thử một tin nhắn mẫu qua Gemini và xác nhận API trả nguồn `GEMINI_AI`. Nêu rõ trên giao diện khi hệ thống chuyển sang quy tắc dự phòng. Giữ hành vi cốt lõi: mức cao bị chặn ở cả hai chế độ, nội dung nghi vấn ở Nghiêm ngặt chỉ mở sau khi người đồng hành duyệt, và người đồng hành chỉ thấy cảnh báo hoặc nội dung được chủ động gửi nhờ. Khi gửi thất bại, màn hình Bố/Mẹ hiển thị đúng trạng thái.

## Kiểm thử và bàn giao

- **Điều kiện chốt bản.** Trên Android thật, thử chia sẻ khi app đang đóng và đang mở, kiểm tra link lành tính, link cài đặt mẫu bị chặn và trạng thái mất mạng. Trên hai thiết bị, thử đổi chế độ và duyệt nội dung nghi vấn. Dùng một hồ sơ thứ hai để xác nhận cảnh báo và quyền duyệt được cô lập. Cuối cùng, mở URL sản phẩm từ mạng khác bằng trình duyệt chưa đăng nhập.
- **Phần đội thao tác.** Tạo deployment HTTPS và dự án Supabase thử nghiệm, đặt khóa Gemini ở máy chủ, ký APK bằng khóa do đội quản lý, rồi cài bản đã ký lên Android thật. Quay video từ chính APK và trang Người đồng hành đang hoạt động. Bộ nộp gồm PDF hướng dẫn tối đa **1 trang A4** có URL dùng ngay và link APK để cài thêm, ZIP mã nguồn kèm README khai báo tài sản, thư viện và công cụ AI, slide PDF tối đa **10 trang**, và MP4 tối đa **3 phút**. [Yêu cầu bài nộp](https://techday.momo.vn/topic.html)
- **Mốc nộp.** Chốt cùng một phiên bản cho APK, web, slide và video trước **23:59:59 ngày 03/12/2026, giờ Việt Nam**. Giữ URL hoạt động đến hết Techday và đóng băng phiên bản đã nộp sau hạn. Phần nộp áp dụng cho đội đã đăng ký hợp lệ. Thể lệ yêu cầu thành viên từ đủ 18 đến 23 tuổi tính tại ngày đăng ký. Nếu chưa đủ điều kiện, bộ APK, web và video vẫn dùng được làm hồ sơ dự án cá nhân. [Thể lệ MoMo Tech Contest](https://techday.momo.vn/assets/docs/the-le-cuoc-thi.pdf)

## Lộ trình Mini App để trình bày với giám khảo

**Bố/Mẹ dùng Chạm An Tâm khi nhận link lạ. Người thân xử lý cảnh báo ngay trong MoMo.** Minh họa ba thao tác của Người đồng hành: nhận cảnh báo, đọc lý do và xác nhận cách xử lý. Sau cuộc thi, dùng `/companion` làm điểm thử đầu tiên trong **MoMo Mini App WebView** khi được cấp quyền. Tiếp theo là xác thực thành viên gia đình, ghép đôi có sự đồng ý và thử nghiệm thông báo qua các khả năng MoMo cấp. APK Android tiếp tục đảm nhiệm việc tiếp nhận link do hệ điều hành chuyển sang. [Quy trình phát triển Mini App MoMo](https://developers.momo.vn/v3/vi/docs/app-center/development-guideline/introduction/development-overview/)
