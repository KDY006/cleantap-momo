# Chạm Sạch (CleanTap) — Cổng kiểm soát mở link an toàn & MoMo Family Shield

**Chạm Sạch (CleanTap)** là cổng kiểm soát mở link an toàn (*Safe Gatekeeper*) kết hợp mạng lưới Người đồng hành gia đình thời gian thực dành riêng cho người lớn tuổi tại Việt Nam (*MoMo Hackathon — Human-Centered, AI Powered*).

Thay vì buộc người lớn tuổi ghi nhớ hàng trăm kịch bản lừa đảo tinh vi hay phải chuyển sang một trình duyệt phức tạp, **Chạm Sạch** đứng chắn ngay trước mọi đường link lạ (từ Zalo, SMS, Facebook), link rút gọn (`bit.ly`) và tin nhắn lừa đảo đòi mã OTP:
- **Link sạch (`LOW`):** Xác nhận tích xanh và tự động chuyển mở mượt sau `1.2 giây` (không lưu lịch sử riêng tư).
- **Nghi vấn trung bình (`MEDIUM`):** Tạm dừng giải thích dễ hiểu và trao quyền cho Bố/Mẹ chủ động bấm **"Gửi nhờ con xem giúp"** (không báo lén).
- **Nguy hiểm cao (`HIGH`):** Chặn cứng trong khung **1 màn hình không cuộn (`Zero Scroll`)**, phát giọng nữ tiếng Việt ấm áp giải thích và đẩy cảnh báo tức thì sang bảng điều khiển **MoMo Family Shield** của con cháu.

---

## Mục lục

1. [Tính năng nổi bật](#1-tính-năng-nổi-bật)
2. [Kiến trúc & Công nghệ sử dụng](#2-kiến-trúc--công-nghệ-sử-dụng)
3. [Yêu cầu môi trường](#3-yêu-cầu-môi-trường)
4. [Hướng dẫn cài đặt & chạy dự án cục bộ](#4-hướng-dẫn-cài-đặt--chạy-dự-án-cục-bộ)
5. [Cách lấy `ELEVENLABS_VOICE_ID` & Đổi giọng tiếng Việt](#5-cách-lấy-elevenlabs_voice_id--đổi-giọng-tiếng-việt)
6. [Khởi tạo cơ sở dữ liệu Supabase (cho máy mới)](#6-khởi-tạo-cơ-sở-dữ-liệu-supabase-cho-máy-mới)
7. [Hướng dẫn trải nghiệm & Kiểm thử thực tế](#7-hướng-dẫn-trải-nghiệm--kiểm-thử-thực-tế)
8. [Danh sách API & Metadata Routes](#8-danh-sách-api--metadata-routes)
9. [Cấu trúc thư mục dự án](#9-cấu-trúc-thư-mục-dự-án)
10. [Hướng dẫn Deploy Vercel & Đóng gói Android `.apk`](#10-hướng-dẫn-deploy-vercel--đóng-gói-android-apk)
11. [Tài liệu chi tiết đi kèm](#11-tài-liệu-chi-tiết-đi-kèm)

---

## 1. Tính năng nổi bật

- **Lá chắn kiểm tra đa tầng (Safe Gatekeeper):**
  - **Lớp 1A (`<5ms`):** Chặn tuyệt đối tệp cài đặt `.apk`/`.exe` ngoài Google Play; cho phép tức thì các tên miền chính thống trong Whitelist (`vnexpress.net`, `tuoitre.vn`, `momo.vn`, `vietcombank.com.vn`, `dichvucong.gov.vn`).
  - **Lớp 1B (`<5ms` — Chống mạo danh thương hiệu & Leetspeak):** Nhận diện và chặn tức thì tên miền nhái 9 nhóm thương hiệu trọng yếu (**Vietcombank, BIDV, Techcombank, Agribank, VietinBank, MB Bank, Ví MoMo, VNeID/Dịch vụ công, EVN**), bao gồm cả biến thể số hóa chữ cái (`vietc0mbank-xacthuc247.top`, `m0m0`, `vn3id`) và nhãn ghép (`momo-hoantien247.xyz`).
  - **Lớp 2 (Giải mã Link rút gọn 4 bước & Chống Redirect-SSRF):** Bóc tách thủ công tối đa 4 bước nhảy (`bit.ly`, `tinyurl`...), khóa chặn toàn bộ dải IPv4 và IPv6 nội bộ ở từng bước nhảy trước khi trích xuất văn bản trang đích.
  - **Lớp 3 (Gemini AI tiếng Việt & Kiểm tra tin nhắn OTP):** Phân tích ngữ nghĩa tiếng Việt bằng **`gemini-3.5-flash-lite`** (dự phòng **`gemini-3.1-flash-lite`**) với Structured JSON Output; tự nhận diện cả **tin nhắn văn bản lừa đảo không kèm link** (giả danh Công an, dọa khóa tài khoản, đòi đọc mã OTP).
- **Trợ lý cảm xúc `FaceIDAssistant` (`60fps` SVG + Framer Motion) & Chuẩn WCAG AAA:**
  - Nền trắng ngà ấm `#FAF9F6`, màu Ngọc Lục Bảo `#005A54` (`8.11:1` AAA) và Cam Đất `#9A3412` (`7.31:1` AAA), chữ `>= 18px`, toàn bộ nút bấm `>= 48px–58px`, màn hình cảnh báo nguy hiểm cao đạt **100% Zero Scroll** trên `390×844px`.
  - 4 trạng thái vi tương tác mượt mà: `scanning` (4 góc nhịp thở + mắt liếc), `speaking` (miệng mấp máy theo giọng đọc ElevenLabs), `safe` (biến hình tích xanh) và `danger` (lắc nhẹ nghiêm túc).
- **Bảng điều khiển Người đồng hành (`MoMo Family Shield` — Đồng bộ 2 chiều Realtime):**
  - Nhận cảnh báo tức thì qua **Supabase Realtime**, tích hợp **Hộp thoại Ghép đôi Gia đình** (mã 6 số, chép link cài đặt `/elder?device_id=...`, đổi tên thân mật, lưu số điện thoại gọi thật).
  - Mỗi thẻ cảnh báo đính kèm **Gợi ý cách trò chuyện giữ thể diện**, dòng nhắc kiểm tra nhanh OTP/MoMo, nút **Gọi điện `tel:` thực tế** và cơ chế **Human-in-the-Loop** (quyết định *Mở khóa / Giữ chặn* của con đồng bộ tức thì về màn hình Bố/Mẹ và cập nhật ngược vào `url_cache`).
- **Kiến trúc Hybrid 2 đầu sẵn sàng triển khai thực tế:**
  - **Máy Bố/Mẹ (`/elder`):** Cài đặt ngay làm **PWA** (tích hợp **Web Share Target** nhận chia sẻ trực tiếp từ Zalo/SMS qua `/elder?text=...`) hoặc đóng gói **Android `.apk`** đặt làm **Trình duyệt mặc định (`ACTION_VIEW`)** theo cấu hình `capacitor.config.json`.
  - **Máy Người đồng hành (`/`):** Trải nghiệm Split-View trực tuyến cho Ban Giám Khảo và sẵn sàng nhúng làm **MoMo Mini App**.

---

## 2. Kiến trúc & Công nghệ sử dụng

| Thành phần | Công nghệ |
| :--- | :--- |
| **Framework Fullstack** | Next.js `16.4.6` (App Router, Turbopack, Cache Components, Metadata Manifest), React `19.3.0`, TypeScript `5` |
| **Giao diện & Vi tương tác** | TailwindCSS `v4.3.3` (WCAG AAA tokens), Framer Motion `^14.14.0`, Lucide React, Font Be Vietnam Pro |
| **AI Engine** | Google Gen AI SDK (`@google/genai`) — `gemini-3.5-flash-lite` (fallback `gemini-3.1-flash-lite`) |
| **Bảo mật Backend** | Sliding-window IP Rate Limiter (`rate-limit.ts`), 4-hop Manual Unshortener + IPv4/IPv6 SSRF Guard, Cache TTL 7 ngày |
| **Tìm kiếm sạch** | Serper.dev Google Search API (`gl: "vn"`, `hl: "vi"`) + bộ lọc chặn link `.apk`/`.exe` |
| **Giọng đọc (TTS) & STT** | ElevenLabs API (`eleven_flash_v2_5`, phát âm `"Chạm Sạch"` chuẩn tiếng Việt, Cache 2 tầng) + Web Speech (`vi-VN`) |
| **Database & Realtime** | Supabase PostgreSQL + Supabase Realtime 2 chiều (`@supabase/supabase-js`) |
| **Mobile Packaging** | PWA Web Share Target (`/manifest.webmanifest`) + CapacitorJS Android Config (`capacitor.config.json`) |

---

## 3. Yêu cầu môi trường

- **Node.js:** phiên bản `>= 22.0.0` (khuyến nghị `Node.js 24.x LTS`).
- **npm:** phiên bản `>= 10.x`.
- **Trình duyệt khuyến nghị:** Google Chrome hoặc Microsoft Edge bản mới nhất.
- **4 khóa kết nối trong `.env.local`:** Google Gemini, Supabase, Serper.dev và ElevenLabs.

---

## 4. Hướng dẫn cài đặt & chạy dự án cục bộ

### Bước 1: Cài đặt thư viện phụ thuộc

```bash
npm install
```

### Bước 2: Tạo file biến môi trường `.env.local`

Tạo file `.env.local` ngay tại thư mục gốc của dự án (file này đã được loại trừ trong `.gitignore`):

```env
# 1. Google Gemini API (model chính: gemini-3.5-flash-lite, dự phòng: gemini-3.1-flash-lite)
GEMINI_API_KEY=your_gemini_api_key

# 2. Supabase (dùng URL gốc project, KHÔNG thêm đuôi /rest/v1/)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key

# 3. Serper.dev API cho Tìm kiếm sạch tiếng Việt
SERPER_API_KEY=your_serper_api_key

# 4. ElevenLabs API cho giọng đọc nữ tiếng Việt (eleven_flash_v2_5)
ELEVENLABS_API_KEY=your_elevenlabs_api_key
ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
```

### Bước 3: Khởi chạy ứng dụng

```bash
npm run dev
```

Truy cập trên trình duyệt:
- **Giao diện Split-View Demo 2 vai trò:** [http://localhost:3000](http://localhost:3000)
- **Ứng dụng Máy Bố/Mẹ độc lập (Mobile / PWA):** [http://localhost:3000/elder](http://localhost:3000/elder)
- **Thử nghiệm Deep-Link Android Default Browser:** [http://localhost:3000/elder?url=https://vnexpress.net](http://localhost:3000/elder?url=https://vnexpress.net)
- **Thử nghiệm PWA Share Target từ Zalo/SMS:** [http://localhost:3000/elder?text=Nhan%20tien%20hoan%20BHYT%20tai%20https://momo-hoantien247.xyz/login](http://localhost:3000/elder?text=Nhan%20tien%20hoan%20BHYT%20tai%20https://momo-hoantien247.xyz/login)

### Kiểm tra chất lượng & Build Production

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

---

## 5. Cách lấy `ELEVENLABS_VOICE_ID` & Đổi giọng tiếng Việt

1. Đăng nhập [elevenlabs.io](https://elevenlabs.io) → vào **Voices** → **Explore** → lọc **Language: Vietnamese**.
2. Chọn giọng đọc ưng ý → bấm dấu **`+` (Add to My Voices)**.
3. Mở **My Voices** → bấm **`...`** → **Copy voice ID** và cập nhật `ELEVENLABS_VOICE_ID` trong `.env.local`, sau đó khởi động lại `npm run dev`.

---

## 6. Khởi tạo cơ sở dữ liệu Supabase (cho máy mới)

Mở **SQL Editor** trên Supabase Dashboard và chạy đoạn SQL sau để tạo 3 bảng (`family_settings`, `url_cache`, `alerts`), nạp hồ sơ mặc định (`demo-elder-device-01`) và bật **Supabase Realtime**:

```sql
CREATE TABLE IF NOT EXISTS public.family_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id TEXT UNIQUE NOT NULL,
  elder_name TEXT DEFAULT 'Mẹ',
  companion_name TEXT DEFAULT 'Minh (Con trai)',
  pairing_code TEXT DEFAULT '886622',
  protection_level TEXT DEFAULT 'STRICT' CHECK (protection_level IN ('BASIC', 'STRICT')),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.url_cache (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  input_value TEXT UNIQUE NOT NULL,
  input_type TEXT NOT NULL CHECK (input_type IN ('URL', 'SEARCH')),
  risk_score INTEGER NOT NULL,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH')),
  category TEXT NOT NULL,
  is_apk_or_malware BOOLEAN DEFAULT FALSE,
  action TEXT NOT NULL CHECK (action IN ('ALLOW', 'WARN_AND_OFFER_HELP', 'BLOCK_AND_NOTIFY_COMPANION')),
  friendly_explanation_elder TEXT NOT NULL,
  companion_alert_title TEXT,
  companion_empathy_tip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  device_id TEXT NOT NULL DEFAULT 'demo-elder-device-01',
  alert_type TEXT NOT NULL CHECK (alert_type IN ('HIGH_RISK_BLOCKED', 'ELDER_HELP_REQUEST')),
  target_value TEXT NOT NULL,
  risk_score INTEGER DEFAULT 0,
  risk_level TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  empathy_tip TEXT,
  status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED_SCAM', 'MARKED_SAFE')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.family_settings (device_id, elder_name, companion_name, pairing_code, protection_level)
VALUES ('demo-elder-device-01', 'Mẹ', 'Minh (Con trai)', '886622', 'STRICT')
ON CONFLICT (device_id) DO NOTHING;

ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.family_settings;
```

---

## 7. Hướng dẫn trải nghiệm & Kiểm thử thực tế

Mở `http://localhost:3000` để trải nghiệm đồng thời **7 nút kịch bản chuẩn** và các **tình huống nâng cao**:

| Nhóm kiểm thử | Đầu vào / Thao tác | Hành vi hệ thống |
| :--- | :--- | :--- |
| **1–3. Chặn khẩn cấp (`HIGH`)** | Nút 1 (`.apk` VNeID giả), Nút 2 (Vietcombank giả), Nút 3 (Thu hồi tiền treo) | Cột trái chặn cứng trong khung **Zero Scroll**, `FaceIDAssistant` chuyển sang `danger` → `speaking` đọc lời giải thích; cột phải nhảy cảnh báo Realtime kèm nhắc kiểm tra OTP/MoMo. |
| **4–5. Giữ quyền riêng tư (`MEDIUM`)** | Nút 4 (App lãi suất cao), Nút 5 (Thuốc chữa tiểu đường 100%) | Cột trái hiện nút **"Gửi nhờ Minh xem giúp"**; cột phải **KHÔNG** tự nhận cảnh báo cho đến khi bố mẹ bấm nút nhờ giúp. |
| **6–7. Vùng Xanh & Tìm kiếm sạch (`LOW`)** | Nút 6 (`vnexpress.net`), Nút 7 (*Canh chua cá lóc*) | `FaceIDAssistant` hiện tích xanh `safe` & tự mở trang sau `1.2s` (hoặc trả kết quả sạch Serper), hoàn toàn không báo sang máy con. |
| **Mạo danh thương hiệu & Leetspeak** | Dán `https://momo-hoantien247.xyz/login` hoặc `https://vietc0mbank-xacthuc247.top/otp` | Chặn tức thì ở Lớp 1B (`source: BRAND_IMPERSONATION`, `<5ms`) mà không tốn hạn mức Gemini. |
| **Tin nhắn văn bản đòi OTP** | Dán câu: *"Công an quận thông báo tài khoản liên quan vụ án yêu cầu đọc mã OTP xác minh ngay"* | Nút chính tự đổi thành **"Kiểm tra tin nhắn ngay"**, chặn ở mức `HIGH` thay vì gọi tìm kiếm Google. |
| **Ghép đôi gia đình & Gọi `tel:`** | Bấm nút **`Mã 886622`** bên cột phải → lưu số điện thoại của Mẹ → bấm **"Gọi điện cho Mẹ"** | Hiển thị mã 6 số, nút chép link cài đặt cho máy Bố/Mẹ, và bật nút **"Gọi máy thật"** (`tel:`) bên cạnh kịch bản trấn an AI. |

---

## 8. Danh sách API & Metadata Routes

| Method | Endpoint / Route | Chức năng |
| :---: | :--- | :--- |
| `POST` | `/api/v1/analyze-url` | Phân tích đường link đa tầng (`.apk`/Whitelist → Brand Impersonation/Leetspeak → Cache TTL 7d → Giải mã redirect 4 bước chống SSRF → Gemini AI); giới hạn `40 req/phút/IP`. |
| `POST` | `/api/v1/analyze-search` | Kiểm duyệt từ khóa & phát hiện tin nhắn lừa đảo OTP/giả công an; gọi Serper.dev khi an toàn; giới hạn `40 req/phút/IP`. |
| `POST` | `/api/v1/companion/request-help` | Ghi yêu cầu `ELDER_HELP_REQUEST` khi bố/mẹ chủ động bấm nút nhờ con xem giúp. |
| `GET` | `/api/v1/companion/alerts` | Lấy danh sách 30 cảnh báo gần nhất và cấu hình `family_settings` theo `device_id`. |
| `POST` | `/api/v1/companion/resolve` | Cập nhật `CONFIRMED_SCAM` / `MARKED_SAFE`, đồng bộ Realtime về máy Bố/Mẹ và học ngược vào `url_cache`. |
| `GET` / `PATCH` | `/api/v1/settings` | Đọc và cập nhật hồ sơ gia đình (`elder_name`, `companion_name`, `protection_level`) qua Supabase Realtime. |
| `POST` | `/api/v1/tts` | Tổng hợp giọng nữ tiếng Việt qua ElevenLabs (`eleven_flash_v2_5`) kèm bộ nhớ đệm LRU và gộp request trùng lặp. |
| `GET` | `/manifest.webmanifest` | Cung cấp PWA Manifest (`start_url: "/elder"`, `display: "standalone"`) và `share_target` nhận chia sẻ từ Zalo/SMS. |

---

## 9. Cấu trúc thư mục dự án

```text
CleanTap_MOMO/
├── capacitor.config.json                  # Cấu hình đóng gói Capacitor Android APK (vn.cleantap.elder)
├── mobile/
│   └── HUONG_DAN_DONG_GOI_APK.md          # Hướng dẫn đóng gói Android Default Browser & MoMo Mini App
├── public/
│   └── logo.png                           # Logo Chạm Sạch 512x512 nền trong suốt
├── tai_lieu_ky_thuat.md                   # Đặc tả kiến trúc & kỹ thuật chuyên sâu (v2.0)
├── huong_dan_chay.md                      # Hướng dẫn cài đặt, chạy & kiểm thử chi tiết A–Z
├── PRD.md                                 # Tài liệu đặc tả yêu cầu sản phẩm gốc
└── src/
    ├── types/index.ts                     # Toàn bộ TypeScript interfaces
    ├── lib/
    │   ├── rate-limit.ts                  # Sliding-window IP Rate Limiter
    │   ├── shield.ts                      # Lớp 1A/1B, Unshortener 4-hop, SSRF Guard, Scam SMS, Cache 7d
    │   ├── gemini.ts                      # Google Gen AI SDK (gemini-3.5-flash-lite -> 3.1)
    │   ├── serper.ts                      # Serper.dev Google Search tiếng Việt sạch
    │   └── supabase.ts                    # Typed Supabase Browser & Server clients
    ├── app/
    │   ├── layout.tsx                     # RootLayout, font Be Vietnam Pro, icons
    │   ├── manifest.ts                    # PWA Web App Manifest + Web Share Target
    │   ├── globals.css                    # Hệ màu WCAG AAA (#FAF9F6, #005A54, #9A3412)
    │   ├── icon.png / apple-icon.png      # App Icons chuẩn
    │   ├── page.tsx                       # Route `/` (Split-View Demo & Companion Dashboard)
    │   ├── elder/page.tsx                 # Route `/elder` (Ứng dụng Máy Bố/Mẹ độc lập)
    │   └── api/v1/...                     # 7 API Routes xử lý AI, TTS, Realtime Alerts & Settings
    └── components/
        ├── SplitViewWorkspace.tsx
        ├── demo/                          # scenarios.ts & DemoScenarioBar.tsx
        ├── elder/                         # FaceIDAssistant, ElderPhoneView, StandaloneElderApp, TTS, STT
        └── companion/                     # CompanionDashboard, FamilyPairingModal, AlertCard, CallElderModal
```

---

## 10. Hướng dẫn Deploy Vercel & Đóng gói Android `.apk`

1. Đẩy mã nguồn lên GitHub (đảm bảo không đẩy `.env.local`).
2. Import dự án lên [Vercel](https://vercel.com), khai báo các biến môi trường giống Mục 4 và nhấn **Deploy**.
3. Sau khi có tên miền `https://<ten-du-an>.vercel.app`:
   - Mở `https://<ten-du-an>.vercel.app/elder` trên điện thoại Android → chọn **Thêm vào màn hình chính (Install App)** để dùng ngay tính năng **Chia sẻ (Share) từ Zalo/SMS sang Chạm Sạch**.
   - Xem hướng dẫn tại `mobile/HUONG_DAN_DONG_GOI_APK.md` để xuất file `.apk` đặt làm **Trình duyệt mặc định trên Android** (tự động đón chặn mọi link bấm từ Zalo/SMS).

---

## 11. Tài liệu chi tiết đi kèm

- **`tai_lieu_ky_thuat.md`:** Đặc tả kiến trúc hệ thống, sơ đồ MermaidJS, cơ chế bảo mật SSRF / Rate Limit / Lớp 1B và lộ trình mở rộng 18 tháng.
- **`huong_dan_chay.md`:** Hướng dẫn chạy dự án từ A–Z, cách kết nối thử nghiệm 2 thiết bị thật (Laptop + Điện thoại) và xử lý sự cố.
- **`mobile/HUONG_DAN_DONG_GOI_APK.md`:** Hướng dẫn đóng gói Capacitor Android `.apk` (`ACTION_VIEW` + `ACTION_SEND`) và chiến lược tích hợp **MoMo Mini App**.
