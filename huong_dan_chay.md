# Hướng dẫn Chạy Test Khi Build Dự án & Kịch bản Demo Quay Video — Chạm An Tâm

> **Nhóm phát triển:** **CleanTap** (Mã đội: `TD26-75UNSS`) — Nguyễn Văn Duy (Nhóm trưởng, chủ sở hữu GitHub `KDY006`), Nguyễn Thành Đạt, Nguyễn Phan Nhân.
> Tài liệu này tổng hợp đầy đủ **quy trình kiểm thử tự động/thủ công khi build** và **kịch bản demo quay video hoàn chỉnh (tối đa 3 phút)** sau khi bạn đã hoàn tất toàn bộ dự án và triển khai lên domain HTTPS thật.

---

## Phần 1 — Bản đồ Đường dẫn & Chuẩn bị Môi trường

| Đường dẫn Web | Vai trò & Mục đích | URL Cục bộ | URL Production (sau khi deploy) |
| :--- | :--- | :--- | :--- |
| `/` | Bản trình diễn **Split-View** (8 kịch bản mẫu chạy trong trình duyệt, không tốn quota AI). | `http://localhost:3000/` | `https://<ten-mien-cua-ban>/` |
| `/elder` | Giao diện **Máy Bố/Mẹ** thật (dùng AI thật & đóng gói thành Android APK `vn.cleantap.elder`). | `http://localhost:3000/elder` | `https://<ten-mien-cua-ban>/elder` |
| `/companion` | Giao diện **Máy Người đồng hành** (mở qua link mời từ `/elder`, tiền đề chuyển lên MoMo Mini App). | `http://localhost:3000/companion` | `https://<ten-mien-cua-ban>/companion` |
| `/manifest.webmanifest` | Cấu hình PWA & Web Share Target (`POST /elder/share`). | `http://localhost:3000/manifest.webmanifest` | `https://<ten-mien-cua-ban>/manifest.webmanifest` |

### Biến môi trường bắt buộc & tùy chọn (`.env.local` / Hosting Env)
Tham khảo [`.env.example`](.env.example):
- **Bắt buộc trên máy chủ:** `SUPABASE_URL`, `SUPABASE_SECRET_KEY` (hoặc `SUPABASE_SERVICE_ROLE_KEY`), `GEMINI_API_KEY`.
- **Nên bật đầy đủ khi demo:** `SERPER_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` (tùy chọn), `NEXT_PUBLIC_APP_ORIGIN=https://<ten-mien-cua-ban>`.
- **Bắt buộc khi đóng gói Android APK:** `CLEANTAP_MOBILE_ORIGIN=https://<ten-mien-cua-ban>` (chỉ gồm giao thức `https://` và tên miền, không kèm đường dẫn con).

---

## Phần 2 — Hướng dẫn Chạy Test Toàn Bộ Khi Build Dự án

> Toàn bộ lệnh dưới đây chạy tại **thư mục gốc repo** trên **Windows PowerShell**.

### Bước 1: Áp dụng Schema SQL & Quyền Bảo mật RLS trên Supabase Cloud
Mở **SQL Editor** trên dự án Supabase Cloud (`https://supabase.com/dashboard`):
1. Chạy toàn bộ [supabase/bootstrap.sql](supabase/bootstrap.sql) (tạo 3 bảng `family_settings`, `url_cache`, `alerts` — an toàn nếu chạy lại trên DB sẵn có nhờ `IF NOT EXISTS`).
2. Chạy toàn bộ [supabase/migrations/202612020001_family_trials.sql](supabase/migrations/202612020001_family_trials.sql) để thêm các cột phiên gia đình, bật **RLS** và thu hồi toàn bộ quyền truy cập trực tiếp từ `anon`/`authenticated` (chỉ cấp cho `service_role`).

### Bước 2: Kiểm tra Code Tĩnh, TypeScript, ESLint & Build Production Next.js
```powershell
npm.cmd ci
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd run build
```
- **Điều kiện đạt:** Lệnh `npm.cmd run build` biên dịch thành công toàn bộ **22/22 routes** (bao gồm `/`, `/elder`, `/companion`, `/api/v1/analyze-url`, `/api/v1/analyze-search`, `/api/v1/analyze-image`, `/api/v1/alerts/vishing`, `/api/v1/alerts`, `/api/v1/tts`...).
- *(Tùy chọn)* Quét bộ dò giao diện UI Impeccable:
```powershell
.\.agents\skills\impeccable\scripts\impeccable.cmd detect --json src/components/elder/FaceIDAssistant.tsx src/components/elder/ElderPhoneView.tsx
```

### Bước 3: Chạy API Smoke Test (`tests/family-session-smoke.mjs`)
Bài test tự động tạo 2 gia đình riêng biệt để kiểm chứng: cookie `HttpOnly`/`SameSite`, link mời dùng 1 lần hết hạn 10 phút, cô lập dữ liệu 2 nhà, idempotency `request_id`, chặn Brand Impersonation & Punycode, quét ảnh QR `.apk` ở Lớp 1, cảnh báo Vishing, lịch sử phản hồi `/api/v1/alerts`, guard `sec-fetch-site: cross-site` của `/api/v1/tts`, và ngắt kết nối.

- **Chạy trực tiếp vào domain HTTPS đã deploy (Khuyên dùng — chạy được trên cả `cmd.exe` và PowerShell):**
  - Trên **Windows `cmd.exe`**:
```bat
set "FAMILY_TEST_URL=https://<ten-mien-cua-ban>" && node tests\family-session-smoke.mjs
```
  - Trên **Windows PowerShell**:
```powershell
$env:FAMILY_TEST_URL = 'https://<ten-mien-cua-ban>'
node tests\family-session-smoke.mjs
```
  - **Điều kiện đạt:** In ra `PASS: session, invite rotation, one-time pairing, consent role, family isolation, HIGH lock, idempotent alerts, approval, protection modes, image QR, vishing, elder recent alerts, and disconnect.`
  - *(Nếu muốn chạy test vào bản local nối Supabase Cloud thật: bật `npm run start` rồi đặt `FAMILY_TEST_URL` thành `http://localhost:3000`).*

### Bước 4: Đồng bộ Domain HTTPS, Chạy Unit Test Android & Build APK
> **Quan trọng:** Chỉ build bản APK nộp bài/quay video sau khi web đã deploy xong lên `https://<ten-mien-cua-ban>`.

```powershell
$env:CLEANTAP_MOBILE_ORIGIN = 'https://<ten-mien-cua-ban>'
npm.cmd run android:sync

$env:JAVA_HOME = 'f:\VibeCode\CleanTap_MOMO\build\android-tools\jdk-21.0.13.1+2'
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
Push-Location android
.\gradlew.bat :app:testDebugUnitTest :app:assembleDebug --no-daemon
Pop-Location
```
- **Điều kiện đạt:**
  - `:app:testDebugUnitTest` chạy đạt **4/4 unit tests** (`ExampleUnitTest`: 1, `ApprovedLinksPluginTest`: 3 — gồm kiểm tra URL an toàn và lọc Intent `ACTION_VIEW`/`ACTION_SEND`).
  - `:app:assembleDebug` xuất ra file `android\app\build\outputs\apk\debug\app-debug.apk`. Nếu cần xuất bản ký phát hành (`assembleRelease`), xem hướng dẫn trong [mobile/HUONG_DAN_DONG_GOI_APK.md](mobile/HUONG_DAN_DONG_GOI_APK.md).

### Bước 5: Cài Lên Điện thoại Android Thật & Bắn Test Intent Qua ADB
Kết nối điện thoại Android (đã bật **Gỡ lỗi USB**) với máy tính:
```powershell
# 1. Kiểm tra máy đã nhận ADB
adb devices

# 2. Cài đặt đè bản APK mới nhất
adb install -r android\app\build\outputs\apk\debug\app-debug.apk

# 3. Giả lập bấm link lừa đảo .apk từ ứng dụng ngoài (ACTION_VIEW)
adb shell am start -a android.intent.action.VIEW -d "https://cap-nhat-vneid.example/VNeID_v2.apk" vn.cleantap.elder/.MainActivity

# 4. Giả lập bấm link báo sạch để kiểm chứng tự chuyển sang Chrome (ACTION_VIEW)
adb shell am start -a android.intent.action.VIEW -d "https://vnexpress.net" vn.cleantap.elder/.MainActivity

# 5. Giả lập chia sẻ tin nhắn lừa đảo từ Zalo/SMS vào app (ACTION_SEND)
adb shell am start -a android.intent.action.SEND -t "text/plain" --es android.intent.extra.TEXT "Bác trúng thưởng xe SH MoMo, đóng 500k phí nhận quà ngay" vn.cleantap.elder/.MainActivity
```

### Bước 6: Checklist Kiểm tra Lần cuối Trên 2 Thiết bị Trước Khi Quay Demo
1. Mở `/elder` trên Android APK, kiểm tra `https://cap-nhat-vneid.example/VNeID_v2.apk` bị chặn Lớp 1, hiện hình vẽ bà cụ giơ tay bình tĩnh.
2. Bấm **Mời người thân → Tạo link mời** trên Máy 1 → mở link trên Máy 2 (`/companion#invite=...`) → bấm **Đồng ý kết nối**. Kiểm tra link mời mở lại ở tab thứ 3 báo hết hiệu lực (dùng 1 lần).
3. Từ Máy 1 kiểm tra một tin nhắn/link lạ không nằm trong Layer 1 (ví dụ link lạ hoặc ảnh chụp văn bản giả) → kiểm tra Tab Network (hoặc log server) xác nhận trả `source: "GEMINI_AI"` và cảnh báo nhảy sang Máy 2 `/companion` trong vòng ~3 giây.
4. Kiểm tra từ khóa `app gửi tiền nhận lãi mỗi ngày uy tín` ở chế độ **Nghiêm ngặt** → bấm **Gửi nhờ người thân xem giúp** → xác nhận an toàn từ Máy 2 → quay về màn chính `/elder` kiểm tra mục **Phản hồi từ Người thân** hiện sẵn nút **Xem kết quả đã duyệt**.
5. Vào **Cài đặt** bên `/companion`, lưu số điện thoại gọi thật → tải lại trang `/companion` xác nhận nút **Gọi** vẫn còn nguyên, đồng thời thử gạt sang chế độ **Cơ bản** → kiểm tra nhãn trên `/elder` tự đổi thành `Lá chắn đang bật · Cơ bản`.
6. Tắt Wi-Fi/4G trên Android khi đang mở app (hoặc lúc vừa share link) → xác nhận hiện màn hình **Chưa có kết nối mạng** (`offline.html`) → bật lại mạng bấm **Thử lại kết nối** xác nhận tự tải lại mượt mà.
7. Cuối cùng, trên `/elder`, bấm **Kết nối gia đình → Ngắt kết nối** để đưa cả 2 máy về trạng thái sạch sẵn sàng bấm máy quay.

---

## Phần 3 — Hướng dẫn Demo & Kịch bản Quay Video (Dùng Khi Xong Toàn Bộ Dự án)

### 3.1. Chuẩn bị Trước Khi Bấm Quay Video (Tối đa 3 phút MP4)
- **Thiết bị & Mạng:**
  - **Máy 1 (Android vật lý — Máy Bố/Mẹ):** Cài bản APK cuối cùng trỏ vào `https://<ten-mien-cua-ban>`. Bật **Trình duyệt mặc định** cho **Chạm An Tâm** (*Cài đặt → Ứng dụng → Ứng dụng mặc định → Ứng dụng trình duyệt*), vẫn giữ sẵn **Chrome** trên máy để chuyển mở các trang an toàn. Bật âm lượng loa ngoài ở mức rõ ràng để micro thu được giọng đọc tiếng Việt.
  - **Máy 2 (Smartphone/Web — Máy Người đồng hành):** Mở sẵn `https://<ten-mien-cua-ban>/companion` (chờ kết nối). Đã tắt thông báo tin nhắn cá nhân (Zalo/Facebook thật) để không lọt vào khung hình quay.
  - **Máy tính (nếu quay phần giới thiệu tổng quan):** Mở sẵn `https://<ten-mien-cua-ban>/` (Split-View Demo).
- **Chuẩn bị sẵn đầu vào mẫu trên Zalo / Ghi chú / Thư viện ảnh của Máy 1** (để thao tác cực nhanh, không gõ tay chậm trong lúc quay):
  1. **Link `.apk` giả mạo (gửi sẵn trong 1 đoạn chat Zalo/SMS tự gửi cho chính mình):**
     `https://cap-nhat-vneid.example/VNeID_v2.apk`
  2. **Ảnh chụp màn hình công văn triệu tập giả / mã QR đáng ngờ:** Lưu sẵn 1 ảnh mẫu rõ nét trong Thư viện ảnh máy Android.
  3. **Từ khóa tìm kiếm rủi ro trung bình (copy sẵn hoặc gõ nhanh):**
     `app gửi tiền nhận lãi mỗi ngày uy tín`
  4. **Link báo sạch tin cậy:**
     `https://vnexpress.net` (hoặc bấm trực tiếp ô **VnExpress** trong **Vùng Xanh tin cậy**).

### 3.2. Danh sách Đường link & Mẫu Đầu vào Dùng Nhanh Lúc Demo
- **Trang giới thiệu nhanh (không tốn API):** `https://<ten-mien-cua-ban>/`
- **Giao diện Bố/Mẹ (APK đang chạy):** `https://<ten-mien-cua-ban>/elder`
- **Giao diện Người đồng hành:** `https://<ten-mien-cua-ban>/companion`
- **Tập hợp mẫu thử cho từng trường hợp:**
  - *Chặn tức thì Lớp 1 (`.apk`):* `https://cap-nhat-vneid.example/VNeID_v2.apk`
  - *Chặn mạo danh thương hiệu / Punycode:* `https://vpb-xacthuc.top/login` hoặc `https://xac-thuc-ngan-hang.example/login`
  - *Tin nhắn ngắn lừa đóng phí trúng thưởng:* `Bác trúng thưởng xe SH MoMo, đóng 500k phí nhận quà ngay`
  - *Số điện thoại / STK giả công an:* `0987654321 gọi kêu chuyển vào stk 190345678912 của công an`
  - *Tìm kiếm cần con duyệt (`MEDIUM`):* `app gửi tiền nhận lãi mỗi ngày uy tín`
  - *Link an toàn chuyển sang Chrome (`LOW`):* `https://vnexpress.net`

### 3.3. Kịch bản Phân cảnh Quay Video Demo (`00:00 → 02:50`)

> Khuyến nghị dựng khung hình **2 điện thoại đặt cạnh nhau** ở Cảnh 2–4 để Ban Giám Khảo thấy ngay sự đồng bộ hai chiều giữa Máy Bố/Mẹ (APK trái) và Máy Con (`/companion` phải).

| Mốc thời gian | Thao tác thực tế trên màn hình | Điểm nhấn thuyết minh |
| :--- | :--- | :--- |
| **00:00 – 00:25**<br>*Mở bài & Bản demo `/` | Mở nhanh `https://<ten-mien-cua-ban>/` trên máy tính/browser. Chạm thử 1 kịch bản mẫu trên `/` hoặc bấm **Nghe hướng dẫn** (`Nghe hướng dẫn`) trên `/elder`. | Nêu thực trạng người cao tuổi dễ bấm link giả từ Zalo/SMS, sợ bị con kiểm soát. Giới thiệu **Chạm An Tâm**: APK làm cổng kiểm soát mở link cho Bố/Mẹ, kết nối đồng hành tôn trọng riêng tư (tiền đề Mini App trên MoMo). |
| **00:25 – 00:45**<br>*Ghép đôi 1 chạm không mật khẩu* | Trên **Máy 1 (APK `/elder`)**, bấm **Mời người thân → Tạo link mời**, gửi qua Zalo/mở sang **Máy 2 (`/companion`)**, bấm **Đồng ý kết nối**. Máy 1 chuyển trạng thái **Kết nối gia đình**. | Không bắt người già tạo tài khoản hay nhớ mật khẩu. Phiên thử dùng cookie `HttpOnly`, link mời chỉ có hiệu lực 10 phút và dùng đúng 1 lần. |
| **00:45 – 01:20**<br>*Chặn link thật từ Zalo & Trấn an bằng hình ảnh/giọng nói* | Từ cửa sổ **Zalo/SMS thật trên Máy 1**, bấm thẳng vào link `https://cap-nhat-vneid.example/VNeID_v2.apk`. APK tự bật lên chặn cứng, hiển thị **tranh vẽ bà cụ giơ tay khuyên bình tĩnh** + phát giọng đọc ấm áp. Trên **Máy 2 (`/companion`)**, thẻ cảnh báo đỏ/cam bật lên ngay kèm **Gợi ý cách trò chuyện giữ thể diện**. | Nhấn mạnh hai điểm nhân văn: tranh vẽ + giọng nói làm người già bình tĩnh thay vì hoảng loạn; máy Con chỉ nhận loại rủi ro & lời gợi ý khéo léo, **không theo dõi lén**. |
| **01:20 – 01:55**<br>*Quét Ảnh/QR, Cuộc gọi lạ & Xin ý kiến mức Nghi vấn* | Trên **Máy 1**, thao tác nhanh 2 tính năng: (1) Bấm **Ảnh / Mã QR** chọn ảnh công văn giả → AI Multimodal đọc chữ và chặn; (2) Bấm **Đang nghe cuộc gọi lạ?** → chọn *"Tự xưng Công an..."* → phát giọng trấn an & báo khẩn sang Máy 2. Tiếp theo nhập `app gửi tiền nhận lãi mỗi ngày uy tín` → bấm **Gửi nhờ Người thân xem giúp** → Quay về màn chính, trên Máy 2 bấm **Xác nhận an toàn** → Máy 1 tự hiện thẻ xanh **Phản hồi từ Người thân** và bấm **Xem kết quả đã duyệt**. | Minh chứng AI tham gia vào lõi xử lý đa phương thức (URL, tin nhắn, ảnh chụp/QR, cuộc gọi) và luồng trao quyền: nội dung mức trung bình chỉ gửi khi Bố/Mẹ chủ động nhờ. |
| **01:55 – 02:25**<br>*Link sạch tự mở Chrome, Đổi chế độ & Offline Fallback* | (1) Trên **Máy 1**, bấm ô **VnExpress** trong **Vùng Xanh** → hiện hình bà cụ mỉm cười giơ tay an tâm → **tự chuyển sang Chrome** đọc báo, chỉ rõ Máy 2 `/companion` hoàn toàn không nhận lịch sử này.<br>(2) Bật nhanh chế độ Máy bay / tắt Wi-Fi rồi mở lại hoặc share link → hiện trang **Chưa có kết nối mạng** đi kèm APK → bật lại mạng bấm **Thử lại kết nối** → app tải lại trơn tru. | Chứng minh sự tôn trọng quyền riêng tư tuyệt đối (*Privacy by Design*), nhẹ máy vì tận dụng Chrome đọc trang sạch, và không bị "trắng trang" khi mất mạng. |
| **02:25 – 02:50**<br>*Kết bài & Tầm nhìn MoMo* | Hiển thị đồng thời giao diện **Cài đặt** (`/companion` chuyển *Nghiêm ngặt / Cơ bản*) và nút **Gọi Bố/Mẹ** trên khung `/companion`. Kết lại logo Chạm An Tâm. | Chốt thông điệp: bảo vệ tài chính người lớn tuổi bằng sự bình tĩnh và gắn kết gia đình; sau cuộc thi có thể đưa ngay giao diện `/companion` lên **MoMo Mini App** để mọi gia đình dùng MoMo bảo vệ cha mẹ trong 1 phút. |

### 3.4. Lưu ý Quay & Xuất Bản Nộp Thi
- Xuất file MP4 độ phân giải **1080p**, thời lượng chốt **dưới 3 phút** (`<= 03:00`).
- Không cắt ghép giả số liệu: quay trực tiếp màn hình APK đang chạy trỏ vào đúng `https://<ten-mien-cua-ban>` đã nộp trong PDF hướng dẫn 1 trang A4.
- Nếu dựng cảnh 2 máy trên cùng khung hình, đặt tiêu đề góc nhỏ rõ ràng: **Trái: Máy Bố/Mẹ (Android APK)** — **Phải: Máy Người đồng hành (Web / Mô hình MoMo Mini App)**.
