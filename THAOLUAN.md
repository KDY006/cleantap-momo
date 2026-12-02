# Bối cảnh Thảo luận & Đặc tả Nâng cấp Dự án CleanTap (Chạm Sạch)

> Bản triển khai hiện tại chọn phương án hai điện thoại (3A) và tên Chạm An Tâm (2A). Phiên trình diễn ở `/` dùng dữ liệu mẫu, còn `/elder` và `/companion` dành cho thử nghiệm hai thiết bị. Xem [hướng dẫn chạy và kiểm tra](huong_dan_chay.md).

> **Mục đích tài liệu:** Cung cấp đầy đủ ngữ cảnh sản phẩm, kiến trúc, quyết định kỹ thuật (TTS, Database, Privacy) và yêu cầu thiết kế UI/UX đã thống nhất để AI Agent (Antigravity) đọc và thực thi đồng bộ trên toàn bộ mã nguồn.

---

## 1. Định vị Sản phẩm & Luồng hoạt động Cốt lõi

### 1.1. Chuyển dịch hướng tiếp cận: "Lá chắn mở link an toàn" (Safe Gatekeeper)
* **Bài toán thực tế:** Người lớn tuổi (60+) tại Việt Nam rất ít khi chủ động mở trình duyệt để gõ tìm kiếm; rủi ro chủ yếu đến từ việc lướt Facebook, đọc tin nhắn Zalo/SMS rồi **bấm vào các đường link lừa đảo** (giả mạo công an, VNeID, ngân hàng, nhận quà, đầu tư...).
* **Định vị mới:** CleanTap là **Cổng kiểm soát mở link mặc định (Safe Link Interceptor / Safe Gatekeeper)**, không phải một trình duyệt tìm kiếm chuyên sâu. Tính năng tìm kiếm vẫn giữ lại nhưng đóng vai trò **phụ trợ gọn nhẹ**.

### 1.2. Luồng hoạt động mục tiêu
1. **Đón chặn link (Intercept):** Ứng dụng Android CleanTap (đóng gói từ route `/elder`) được cài làm **Trình duyệt mặc định (Default Browser)** trên máy Bố/Mẹ. Mọi đường link bấm từ Zalo, SMS, Messenger, Facebook sẽ tự động mở qua CleanTap.
2. **Kiểm tra nhanh (Check):** CleanTap quét đường link qua `url_cache` và AI phân tích rủi ro.
3. **Phân luồng kết quả:**
   * **Nếu AN TOÀN (`LOW`):** Hiển thị xác nhận tích xanh nhanh (kiểu FaceID) kèm thông báo *"Trang này an toàn, đang mở..."*, sau đó **tự động chuyển tiếp sang trình duyệt khác (Chrome / tab mới)** để bố/mẹ đọc nội dung bình thường. Cách này giúp CleanTap cực nhẹ, không phải tự dựng lõi trình duyệt nặng nề.
   * **Nếu NGUY HIỂM / NGHI NGỜ (`MEDIUM` / `HIGH`):** Giữ lại không cho mở trang, phát giọng đọc nữ tiếng Việt giải thích dễ hiểu, đồng thời đẩy cảnh báo Realtime sang máy Con (Người đồng hành).

### 1.3. Ghi chú kỹ thuật về link bấm bên trong Chrome
* Cơ chế Default Browser của Android không bắt được link bấm *nội bộ bên trong* Chrome (do Chrome tự điều hướng nội bộ, không bắn Intent ra ngoài).
* **Phương án xử lý & Lộ trình:**
  * *Bản hiện tại (UX):* Đặt widget/nút Tìm kiếm bằng giọng nói của CleanTap ngoài màn hình chính để tạo thói quen dùng thay Google Search.
  * *Giai đoạn Production:* Dùng **Android Accessibility Service** (đọc URL trên Chrome và bật lớp phủ cảnh báo Overlay) hoặc **Local VPN / Private DNS** để lọc tên miền độc hại ở tầng mạng cho mọi ứng dụng.

---

## 2. Kiến trúc 2 Giao diện, Phân vai & Quyền riêng tư

### 2.1. Phân biệt 2 Route trong mã nguồn
| Route | Vai trò | Mục đích sử dụng |
| :--- | :--- | :--- |
| **`/elder`** | **Sản phẩm Mobile App thật** (Máy Bố/Mẹ) | Giao diện tràn màn hình (full-screen, không khung điện thoại giả, không thanh test). Dùng để đóng gói thành file Android `.apk` (qua Capacitor). |
| **`/`** | **Bản Demo tương tác (Split-View)** | Đặt Máy Bố/Mẹ (cột trái) cạnh Bảng điều khiển Người đồng hành (cột phải) giúp Ban Giám Khảo bấm thử 1 link là thấy ngay cảnh báo Realtime nhảy sang máy Con. Ngoài đời, máy Con sẽ chạy dưới dạng Mini App trên Ví MoMo hoặc Web App. |

### 2.2. Cơ chế Phân vai (Không cần Đăng nhập phức tạp)
* Không bắt người lớn tuổi tạo tài khoản/mật khẩu.
* Phân vai thông qua 2 giao diện riêng biệt và liên kết bằng **`device_id` + Mã ghép đôi 6 số (`pairing_code`)** lưu trong bảng `family_settings`.
* **Cấu hình bản Demo:** Ghép đôi sẵn mặc định thiết bị máy Mẹ (`demo-elder-device-01`) với máy Con qua mã `886622`.

### 2.3. Triết lý Privacy by Design & Lưu trữ dữ liệu (Supabase)
* **Không theo dõi:** Lịch sử tìm kiếm và lướt web thông thường của bố/mẹ **không** lưu lên server và **không** chia sẻ cho con xem.
* **Các bảng dữ liệu thực tế trên Supabase:**
  * `alerts`: **Chỉ lưu** các đường link Nguy hiểm cao (đã bị chặn) hoặc sự kiện khi bố/mẹ chủ động bấm *"Nhờ con xem giúp"* để đồng bộ Realtime sang máy Con.
  * `url_cache`: Lưu kết quả chấm điểm rủi ro của AI cho từng URL (ẩn danh) để trả kết quả tức thì (~0.1s) cho lần quét sau.
  * `family_settings`: Lưu mã ghép đôi 6 số và chế độ bảo vệ (*Cơ bản* / *Nghiêm ngặt*).

---

## 3. Quyết định về Hệ thống Giọng đọc (Vietnamese TTS)

### 3.1. Các phương án đã loại bỏ
* **Google Translate TTS & Web Speech API:** Giọng robot, thiếu tự nhiên, không phù hợp với người lớn tuổi $\rightarrow$ **Cấm dùng làm fallback**.
* **`msedge-tts`:** Hay lỗi kết nối WebSocket.
* **FPT.AI Console:** Đã ngừng cung cấp dịch vụ cá nhân (từ 29/08/2026).
* **VoxCPM2 / ZeroTTS:** Chất lượng giọng tốt nhưng là mô hình chạy local nặng (không nhúng trực tiếp lên Vercel Serverless gói Free được; chỉ phù hợp nếu xuất sẵn file `.mp3` tĩnh để vào `public/audio/`).

### 3.2. Giải pháp đã chốt: ElevenLabs Cloud TTS API
* **Biến môi trường:** `ELEVENLABS_API_KEY` (đã tạo tài khoản, cấp quyền `Text to Speech: Access`, lưu trong `.env.local`).
* **Cấu hình API (`POST /api/v1/tts`):**
  * Model: `eleven_flash_v2_5` (hỗ trợ chính thức tiếng Việt, chỉ tốn 0.5 credit/ký tự $\rightarrow$ 20.000 ký tự free/tháng).
  * Tham số: `language_code: "vi"`, `stability: 0.65`, `similarity_boost: 0.75`, `speed: 0.92` (đọc chậm rãi, ấm áp).
  * Giọng: Mặc định giọng nữ ấm (`EXAVITQu4vr4xnSDxMaL` hoặc cấu hình qua `ELEVENLABS_VOICE_ID`).
  * **Tối ưu chi phí & tốc độ:** Bắt buộc dùng in-memory cache (`Map<string, Buffer>`) trên server để không gọi lại API cho các câu đã đọc.
* **Frontend (`useVietnameseTTS`):** Hiển thị trạng thái đang tải nhẹ lần đầu, tự động ngắt audio cũ khi phát đoạn mới hoặc chuyển màn hình.

---

## 4. Đặc tả Thiết kế Giao diện (UI/UX) & Thương hiệu

### 4.1. Phong cách & Bộ nhận diện
* **Phong cách chủ đạo:** **Calm Minimalism / Warm Utility** (tối giản ấm áp, tin cậy kiểu Apple Health / MoMo). Tuyệt đối **không** dùng Cyberpunk hoặc Draw Paint.
* **Logo mới:** Người dùng đã thêm file logo vào repo GitHub.
  * Cần đảm bảo file logo nằm trong `public/` (dùng cho Header `/elder`, Header `/`, `favicon` và `apple-touch-icon`).
  * **Đồng bộ bảng màu:** Rút tông màu chủ đạo (Primary Color) theo màu của Logo, kết hợp nền trắng ngà dịu mắt (`#FAF9F6` / `#F8FAFC`).
* **Tiêu chuẩn Accessibility (Người lớn tuổi 60+):**
  * Font không chân rõ dấu tiếng Việt (`Be Vietnam Pro` / `Inter`), cỡ chữ lớn (`>= 18px`).
  * Kích thước nút bấm rộng rãi (`>= 52px`, tối thiểu `>= 48px`), độ tương phản WCAG AAA.
  * **Loại bỏ sự rối mắt cũ:** Bỏ các khung viền màu lồng nhau (border overload), giảm tối đa các nhãn nhỏ (badge/pill), thay bằng nền trắng sạch, đổ bóng cực nhẹ (`shadow-sm`) và khoảng trắng hợp lý.

### 4.2. Component `FaceIDAssistant` (Micro-interaction phụ trợ)
* **Vai trò:** Là một lớp phản hồi cảm xúc gọn nhẹ, thân thiện lấy cảm hứng từ **FaceID của iOS** (dùng SVG + Framer Motion chạy mượt 60fps). **Chỉ đóng vai trò phụ trợ** — không chiếm trọn màn hình chính.
* **4 trạng thái chuyển động:**
  1. `scanning`: Khung 4 góc nhịp thở nhẹ, mắt liếc trái–phải khi đang chờ AI quét đường link.
  2. `speaking`: Khuôn miệng chuyển động mềm mại kèm vòng sóng âm nhẹ khi ElevenLabs đang phát giọng nói (Voice Onboarding hoặc đọc lời giải thích cảnh báo).
  3. `safe`: Biến hình (morph) thành dấu tích xanh tròn khi xác nhận link an toàn trước khi mở trình duyệt.
  4. `danger`: Đổi màu cam/đỏ ấm, lắc nhẹ sang hai bên với nét mặt nghiêm túc khi chặn link lừa đảo.

### 4.3. Yêu cầu bố cục từng màn hình
* **Màn hình chính `/elder` (Máy Bố/Mẹ):**
  1. **Header An Tâm:** Logo CleanTap + trạng thái ngắn (*"Lá chắn đang bật"* kèm chấm xanh) + nút loa tinh tế *"Nghe hướng dẫn"* ở góc phải.
  2. **Khối Trung Tâm (1 thanh nhập liệu thông minh duy nhất):** Gộp 2 hộp *"Tìm kiếm an toàn"* và *"Kiểm tra đường link lạ"* trước đây thành 1 khung duy nhất (tự nhận diện URL chứa `http`, `.vn`, `.com`, `.xyz`, `.apk`... để chạy luồng kiểm tra link; ngược lại chạy tìm kiếm).
     * Chỉ có **1 Primary CTA** nổi bật (`>= 54px`): *"Dán & Kiểm tra ngay"* (tự đọc clipboard nếu ô trống).
     * **1 nút phụ** nhẹ nhàng không tranh chấp màu: *"Nói để tìm"*.
  3. **Khu vực Vùng Xanh tin cậy:** Lưới 2x2 thoáng mắt (Báo VnExpress, Báo Tuổi Trẻ, Ví MoMo, Dịch vụ công) với icon màu phân biệt nhẹ nhàng.
* **Màn hình Cảnh báo Nguy hiểm cao (`/elder`):**
  * **Bắt buộc Zero Scroll trên khung `390x844px`:** Toàn bộ nội dung (`FaceIDAssistant` trạng thái `danger`/`speaking` + tên miền gọn + 2 câu giải thích ngắn + nút *"Nghe lại"* + thông báo đã báo cho Người đồng hành + nút to *"Quay về an toàn"*) phải nằm gọn trong 1 màn hình điện thoại.
  * Không hiển thị chuỗi URL dài ngoằng bị gạch ngang gây rối mắt (chỉ hiển thị tên miền chính gọn gàng).
* **Cột phải `/` (Companion Dashboard — Máy Người đồng hành):**
  * Sửa lỗi cắt chữ ở tiêu đề cột trái.
  * Gộp thanh trạng thái, công tắc *Cơ bản / Nghiêm ngặt* và dòng cam kết *Quyền riêng tư* vào 1 Header gọn (tối đa 2 dòng).
  * Thu nhỏ 3 ô thống kê (*Chờ xử lý / Đã chặn / Đã mở khóa*) thành 1 hàng chỉ số ngang tinh tế.
  * Đẩy **Trung tâm thông báo thời gian thực** lên chiếm ~70% không gian chính, nổi bật hộp *Gợi ý cách trò chuyện (AI Empathy Script)*.

---

## 5. Công cụ UI Skills & Trạng thái Hiện tại

### 5.1. Skills hỗ trợ thiết kế & kiểm thử
* **Impeccable (`pbakaus/impeccable`):** Dùng làm chủ đạo (`/impeccable critique`, `/impeccable polish`, `/impeccable typeset`) để đảm bảo tính hệ thống, độ tương phản và trải nghiệm cho người lớn tuổi.
* **Taste (`Leonxlnx/taste-skill`):** Dùng ở chế độ review `app screen` (`design-taste-frontend`) để kiểm tra thực tế trên khung mobile `390x844px`, phát hiện và sửa triệt để lỗi cắt chữ, tràn lề ngang hoặc thanh cuộn thừa.

### 5.2. Tiến độ & Bước tiếp theo
* **Đang thực hiện:** Nâng cấp giao diện trên các file cốt lõi (`StandaloneElderApp.tsx`, `ElderPhoneView.tsx`, `CompanionDashboard.tsx`, `useVietnameseTTS.ts`) theo đặc tả ở Mục 4 và tích hợp Logo mới.
* **Chưa thực hiện:**
  1. Kiểm tra hiển thị mobile `390x844px` bằng skill Taste và chạy `npm run build` sạch lỗi.
  2. Xuất file tài liệu kỹ thuật chi tiết `tai_lieu_ky_thuat.md` (có sơ đồ MermaidJS và lộ trình phát triển 3 giai đoạn).
  3. **Bước 4 — Release:** Deploy lên Vercel (nhớ thêm `ELEVENLABS_API_KEY` vào Environment Variables) và đóng gói route `/elder` thành file Android `.apk`.