# Kịch bản Quay Video Demo trên Web & Hồ sơ Nộp bài — Chạm An Tâm

> **Nhóm thực hiện:** **CleanTap** (Mã đội: `TD26-75UNSS`) — Nguyễn Văn Duy (Nhóm trưởng, chủ sở hữu GitHub `KDY006`), Nguyễn Thành Đạt, Nguyễn Phan Nhân.
> Thời lượng mục tiêu: **~2 phút 45 giây** (`<= 03:00`) • Độ phân giải: **1080p (MP4)** • URL chính thức: `https://cleantap-momo.vercel.app/`

---

## 1. Chuẩn bị Trước Khi Bấm Quay (1 phút)

1. **Phần mềm quay màn hình:** Dùng **OBS Studio** (hoặc Clipchamp / Xbox Game Bar `Win + Alt + R`), chọn độ phân giải **1080p**, bật ghi cả **Âm thanh hệ thống (Desktop Audio)** để thu rõ giọng đọc tiếng Việt của ứng dụng và **Micro** để thu giọng thuyết minh.
2. **Bố trí 2 cửa sổ trình duyệt:**
   - **Cửa sổ 1 (Chrome / Edge thường):**
     - Tab 1: `https://cleantap-momo.vercel.app/` (Bản trình diễn 2 màn hình + 12 kịch bản mẫu).
     - Tab 2: `https://cleantap-momo.vercel.app/elder` (Bản dùng thật Máy Bố/Mẹ).
   - **Cửa sổ 2 (Cửa sổ Ẩn danh `Ctrl + Shift + N`):** Mở sẵn để dán link mời `/companion#invite=...`.
   - Từ Cảnh 2 trở đi, kéo **Cửa sổ 1 (Tab `/elder`)** sang nửa trái màn hình (~420px) và **Cửa sổ 2 (Ẩn danh)** sang nửa phải màn hình để thể hiện đồng bộ hai thiết bị cạnh nhau.
3. **Chuẩn bị sẵn ảnh mẫu & cụm từ copy nhanh:**
   - Thư mục chứa 2 ảnh mẫu trong [`public/demo-qr/`](../public/demo-qr):
     - `congangiamao.png` (ảnh thông báo giả danh Công an)
     - `vnexpress.png` (mã QR sạch dẫn tới `https://vnexpress.net`)
   - Từ khóa test mức nghi vấn (`MEDIUM`): `app gửi tiền nhận lãi mỗi ngày uy tín`

---

## 2. Kịch bản Phân cảnh Chi tiết (`00:00 → 02:45`)

| Mốc thời gian | Thao tác thực tế trên màn hình | Lời thuyết minh gợi ý |
| :--- | :--- | :--- |
| **00:00 – 00:30**<br>*Mở bài & Demo 2 màn hình trên `/` (`12 kịch bản`)* | 1. Mở `https://cleantap-momo.vercel.app/` toàn màn hình.<br>2. Bấm **Nghe hướng dẫn** để thu đoạn âm thanh chào.<br>3. Bấm kịch bản **1. Link tải VNeID giả** (chỉ tranh bà cụ khuyên bình tĩnh bên trái và hộp gợi ý trò chuyện bên phải).<br>4. Bấm kịch bản **10. Mã QR VnExpress sạch** (báo an toàn + đọc trấn an). | *"Người lớn tuổi tại Việt Nam rất dễ bấm nhầm link giả mạo từ Zalo, tin nhắn nhưng lại ngại dùng phần mềm phức tạp hay sợ bị con kiểm soát. Đây là **Chạm An Tâm** — cổng kiểm soát mở link an toàn. Khi gặp link tải VNeID giả, app lập tức chặn lại, dùng tranh vẽ và giọng nói ấm áp giúp bác bình tĩnh, đồng thời gửi cảnh báo kèm gợi ý trò chuyện giữ thể diện sang máy người con."* |
| **00:30 – 01:05**<br>*Ghép đôi thật 1 chạm không mật khẩu* | 1. Chuyển sang bố cục 2 cửa sổ cạnh nhau: **Trái `/elder`** — **Phải (Ẩn danh)**.<br>2. Bên `/elder`, bấm **Mời người thân → Tạo link mời** → copy link.<br>3. Dán link vào cửa sổ Ẩn danh bên phải → bấm **Đồng ý kết nối**. | *"Chuyển sang bản chạy thật với AI và database đám mây. Chạm An Tâm bỏ hoàn toàn bước tạo tài khoản hay nhớ mật khẩu. Bố mẹ chỉ cần tạo một link mời dùng một lần, hết hạn sau 10 phút, con bấm Đồng ý kết nối là hai máy tự đồng bộ qua cookie bảo mật."* |
| **01:05 – 02:05**<br>*AI đa phương thức & Luồng duyệt 2 chiều* | Trên cửa sổ `/elder` bên trái:<br>1. Bấm **Ảnh / Mã QR** → chọn `congangiamao.png` → Gemini AI đọc chữ, chặn `HIGH`, phát tiếng và cảnh báo nhảy sang `/companion` bên phải.<br>2. Bấm **Ảnh / Mã QR** → chọn `vnexpress.png` → giải mã QR nội bộ, báo an toàn `LOW` và đọc trấn an.<br>3. Bấm **Đang nghe cuộc gọi lạ?** → chọn mục đầu → phát giọng dặn dò và báo khẩn sang bên phải.<br>4. Dán `app gửi tiền nhận lãi mỗi ngày uy tín` → bấm kiểm tra (mức nghi vấn) → bấm **Gửi nhờ Người thân xem giúp** → qua bên phải bấm **Xác nhận an toàn** → bên trái hiện thẻ xanh **Phản hồi từ Người thân** và bấm **Xem kết quả đã duyệt**. | *"Lõi AI xử lý đa phương thức từ link, tin nhắn, ảnh chụp công văn giả, mã QR cho tới hỗ trợ khi đang nghe cuộc gọi lạ. Đặc biệt với các tìm kiếm mức nghi vấn, hệ thống tôn trọng quyền tự chủ: chỉ gửi sang máy con khi Bố/Mẹ chủ động bấm nhờ xem giúp, và sau khi con xác nhận an toàn thì bác mở xem được ngay."* |
| **02:05 – 02:45**<br>*Quyền riêng tư, Chế độ & Tầm nhìn APK/MoMo* | 1. Trên `/elder`, bấm ô **VnExpress** trong **Vùng Xanh tin cậy** → tự mở tab báo sạch; chỉ sang `/companion` cho thấy **không lưu lịch sử này**.<br>2. Bên `/companion`, gạt nhanh **Cơ bản ↔ Nghiêm ngặt** và chỉ nút **Gọi**.<br>3. Quay lại tab `/` có logo **Chạm An Tâm** để chốt hình. | *"Với các trang báo sạch, Chạm An Tâm không gửi dữ liệu về máy con để bảo vệ quyền riêng tư tuyệt đối. Ngoài web demo trực tiếp này, chúng tôi đã đóng gói sẵn file Android APK làm trình duyệt mặc định chặn link trực tiếp từ Zalo, tin nhắn, và giao diện người đồng hành chính là tiền đề để tích hợp thành MoMo Mini App."* |

---

## 3. Lưu ý Nhỏ Lúc Quay Để Video Mượt & Nét
- **Giữ khoảng nghỉ 1 giây** sau mỗi lần bấm để giọng đọc tiếng Việt của app phát trọn câu, không bị tiếng nói thuyết minh đè lên.
- Nếu muốn mở phần kết ấn tượng hơn: có thể chèn 10 giây ảnh chụp hoặc clip ngắn điện thoại Android cài `app-debug.apk` đang chặn link `.apk` từ Zalo thật ở đoạn `02:25`.

---

## 4. Checklist Bộ Hồ sơ Nộp bài
1. **Link sản phẩm trực tuyến (Web 2 màn hình trực quan):** `https://cleantap-momo.vercel.app/`
2. **Link bản thử nghiệm AI thật & 2 thiết bị:** `https://cleantap-momo.vercel.app/elder`
3. **File cài đặt Android APK (`vn.cleantap.elder`):** [`android/app/build/outputs/apk/debug/app-debug.apk`](../android/app/build/outputs/apk/debug/app-debug.apk) (upload lên Google Drive hoặc GitHub Releases để lấy link tải).
4. **Video Demo (MP4 1080p, dưới 3 phút):** Quay theo kịch bản Mục 2 ở trên.
5. **Mã nguồn & Tài liệu:** Đóng gói file `.zip` từ repo `https://github.com/KDY006/cleantap-momo` *(giữ Private trong thời gian thi theo Điều 28.6, mở Public sau `11/12/2026`)* — nén bỏ `node_modules/`, `.next/`, `.env.local`, `build/`, `android/.gradle/`, `android/app/build/`, `.agents/`, `.codex/`, `.impeccable/` và giữ nguyên [`README.md`](../README.md) cùng thư mục `docs/` gồm [`docs/Slide_Cham_An_Tam.pdf`](Slide_Cham_An_Tam.pdf), [`docs/CleanTap.pdf`](CleanTap.pdf), [`docs/Huong_dan_su_dung_Cham_An_Tam.pdf`](Huong_dan_su_dung_Cham_An_Tam.pdf), [`docs/tai_lieu_ky_thuat.md`](tai_lieu_ky_thuat.md), [`docs/huong_dan_chay.md`](huong_dan_chay.md), [`docs/HUONG_DAN_DONG_GOI_APK.md`](HUONG_DAN_DONG_GOI_APK.md).
