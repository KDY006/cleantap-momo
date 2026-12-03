# Kiến trúc kỹ thuật Chạm An Tâm

> **Nhóm phát triển:** **CleanTap** (Mã đội: `TD26-75UNSS`) — Nguyễn Văn Duy (Nhóm trưởng, chủ sở hữu GitHub [`KDY006`](https://github.com/KDY006), `nvduy180706@gmail.com`), Nguyễn Thành Đạt, Nguyễn Phan Nhân.

## Công nghệ sử dụng chi tiết

### 1. Giao diện Web, PWA & Xử lý phía Client
- **Framework & Runtime:** **Next.js `16.4.6`** (App Router, Turbopack, bật `cacheComponents` và `partialPrefetching`), **React `19.3.0`**, **TypeScript `^5`** (`strict: true`).
- **UI & Hiệu ứng:** **Tailwind CSS `4.3.3`** (`@tailwindcss/turbopack`), **Framer Motion `^14.14.0`**, bộ biểu tượng **Lucide React `^1.79.0`**, phông chữ **Be Vietnam Pro** nhúng cục bộ (giấy phép SIL OFL 1.1).
- **Quét QR & Xử lý ảnh tại trình duyệt:** Nén ảnh `<= 1280px` trên **HTML5 Canvas** (nền trắng `#ffffff`, đệm viền *quiet-zone* `32px`), giải mã QR nội bộ bằng **`jsqr` `^1.4.0`** kết hợp **Web `BarcodeDetector` API**.
- **Âm thanh & Giọng nói:** Hook [`useVietnameseTTS.ts`](../src/components/elder/useVietnameseTTS.ts) ưu tiên phát **21 tệp MP3 tĩnh** trong `public/audio/`, cache Blob URL phía trình duyệt (tối đa `30` câu), mở khóa `HTMLAudioElement` qua `primeVietnameseTTS()`, dự phòng **Web Speech API (`window.speechSynthesis` `vi-VN`)** khi server TTS lỗi, và nhận diện giọng nói **Web `SpeechRecognition`** cho nút *Nói để tìm*.
- **PWA Web Share Target:** Khai báo tại [`src/app/manifest.ts`](../src/app/manifest.ts) (`/manifest.webmanifest`) tiếp nhận chia sẻ `POST /elder/share`.

### 2. Lõi AI, Tìm kiếm & Giọng nói Máy chủ
- **Google Gemini API (`@google/genai` `^3.6.1`):** Model chính **`gemini-3.5-flash-lite`**, tự dự phòng sang **`gemini-3.1-flash-lite`** với **Structured Output JSON Schema**, hỗ trợ đa phương thức (URL + HTML trích xuất, tin nhắn văn bản, SĐT/STK, ảnh chụp/công văn/QR); kết hợp bộ lọc **Rule Lớp 1 (`<10ms`)** chặn `.apk`/`.exe`, Brand Impersonation, Punycode (`xn--`), Whitelist và quy tắc dự phòng `FALLBACK_SAFE`.
- **Serper.dev (`google.serper.dev/search`):** Tìm kiếm Google thời gian thực (`timeout 5000ms`) cho các truy vấn an toàn, kèm nguồn báo chí chính thống dự phòng (VnExpress, Tuổi Trẻ).
- **ElevenLabs TTS (`eleven_flash_v2_5`, `language_code: 'vi'`):** Tổng hợp giọng nữ tiếng Việt qua `/api/v1/tts` (`speed: 0.92`, `stability: 0.65`, `similarity_boost: 0.75`), đi kèm hàm chuẩn hóa phát âm từ viết tắt (`normalizeVietnameseForTTS`: `VNeID`, `VnExpress`, `OTP`, `SMS`, `QR`, `.apk`, `STK`, `SĐT`, `CCCD`) và in-memory LRU cache (`100` mục).

### 3. Cơ sở dữ liệu, Bảo mật & Hạ tầng Web
- **Cơ sở dữ liệu:** **Supabase PostgreSQL** (`@supabase/supabase-js` `^2.119.2`) với 3 bảng (`family_settings`, `url_cache`, `alerts`), bật **Row Level Security (RLS)** thu hồi toàn bộ quyền `anon`/`authenticated` (`revoke all`), chỉ truy cập ở phía server qua `SUPABASE_URL` và `SUPABASE_SECRET_KEY`.
- **Xác thực & Mật mã (`node:crypto`):** Cookie `HttpOnly`, `SameSite=Lax`, `Secure` trên HTTPS (24 giờ); link mời dùng 1 lần (10 phút) lưu dạng hash **SHA-256**; ký biên nhận cảnh báo (`alert_receipt`, 30 phút) bằng **HMAC-SHA256** + `timingSafeEqual`; chống tạo cảnh báo trùng lặp (*Idempotency*) qua chỉ mục `UNIQUE (device_id, connection_id, request_id)`.
- **Bảo vệ API & Mạng:** Kiểm tra URL rút gọn chống **Redirect-SSRF** bằng `node:dns/promises` + `node:http`/`node:https` chặn dải IP nội bộ; chặn cross-site qua header `Sec-Fetch-Site` (`403`); giới hạn tần suất **Sliding-Window Rate Limit** theo IP (`40` req/phút phân tích URL/Search, `20` req/phút ảnh, `25` req/phút TTS, `45` req/phút gia đình/Vishing).
- **Hosting:** Triển khai Next.js Full-stack (SSR + API Routes) trên **Vercel** (HTTPS).

### 4. Ứng dụng Android (`vn.cleantap.elder`) & Kiểm thử
- **Đóng gói lai Native:** **Capacitor `8.6.3`** (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) biên dịch bằng **JDK 21** (`21.0.13.1+2`), **Gradle `8.14.3`**, **Android Gradle Plugin `8.13.0`**.
- **Android SDK & Thư viện:** `minSdkVersion 24` (Android 7.0+), `compileSdkVersion 36`, `targetSdkVersion 36`; dùng **AndroidX** (`appcompat 1.7.1`, `core-splashscreen 1.2.0`, `webkit 1.14.0`, `activity 1.11.0`).
- **Tích hợp hệ điều hành:** [`MainActivity.java`](../android/app/src/main/java/vn/cleantap/elder/MainActivity.java) đón Intent `ACTION_VIEW` (`http`/`https` khi đặt làm Trình duyệt mặc định) và `ACTION_SEND` (`text/plain`), khóa `usesCleartextTraffic="false"`, hỗ trợ `CleanTapNative.retryLoad()` khôi phục từ `public/offline.html`; [`ApprovedLinksPlugin.java`](../android/app/src/main/java/vn/cleantap/elder/ApprovedLinksPlugin.java) chuyển tiếp trang sạch sang trình duyệt ngoài (Chrome).
- **Kiểm thử & Kiểm soát chất lượng:** **TypeScript** (`tsc --noEmit`), **ESLint `^9`** (`eslint-config-next 16.4.6`), **JUnit `4.13.2`** (`ApprovedLinksPluginTest.java`), và **Node.js E2E API Smoke Test** ([`tests/family-session-smoke.mjs`](../tests/family-session-smoke.mjs)).

---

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

Cài và thử web theo [README](../README.md) và [hướng dẫn nghiệm thu](huong_dan_chay.md). Sau khi luồng hai thiết bị đạt, dùng cùng bản web HTTPS để tạo APK cho Bố/Mẹ (`capacitor.config.ts` đặt `appStartPath: "/elder"` và `errorPath: "offline.html"` dùng trang ngoại tuyến có SVG nội tuyến cùng `CleanTapNative.retryLoad()` giữ nguyên link/tin nhắn vừa chia sẻ khi có mạng trở lại). Người đồng hành dùng web làm cơ sở cho thử nghiệm MoMo Mini App WebView khi có quyền truy cập nền tảng. [Hướng dẫn Android](HUONG_DAN_DONG_GOI_APK.md)
