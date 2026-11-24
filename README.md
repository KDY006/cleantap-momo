# Chạm Sạch (CleanTap) — Lá chắn mở link an toàn & Người đồng hành tin cậy

**Chạm Sạch (CleanTap)** là ứng dụng chống lừa đảo trực tuyến kết hợp Trợ lý AI dành riêng cho người lớn tuổi tại Việt Nam (*MoMo Hackathon — Human-Centered, AI Powered*).

Thay vì buộc người lớn tuổi phải học cách phân biệt hàng trăm kịch bản lừa đảo ngày càng tinh vi, **Chạm Sạch** đóng vai trò là **màng lọc 3 lớp** đứng trước mọi đường link (từ Zalo, SMS, Facebook) và từ khóa tìm kiếm, tạo ra một **Vùng Xanh (Safe Zone)** chữ to, dễ đọc, có giọng đọc tiếng Việt nhẹ nhàng và đồng bộ cảnh báo theo thời gian thực với **Người đồng hành tin cậy** (con cái) theo nguyên tắc **Privacy by Design** (không theo dõi lịch sử đọc tin bình thường).

---

## Mục lục

1. [Tính năng nổi bật](#1-tính-năng-nổi-bật)
2. [Kiến trúc & Công nghệ sử dụng](#2-kiến-trúc--công-nghệ-sử-dụng)
3. [Yêu cầu môi trường](#3-yêu-cầu-môi-trường)
4. [Hướng dẫn cài đặt & chạy dự án cục bộ](#4-hướng-dẫn-cài-đặt--chạy-dự-án-cục-bộ)
5. [Cách lấy `ELEVENLABS_VOICE_ID` & Đổi giọng tiếng Việt](#5-cách-lấy-elevenlabs_voice_id--đổi-giọng-tiếng-việt)
6. [Khởi tạo cơ sở dữ liệu Supabase (cho máy mới)](#6-khởi-tạo-cơ-sở-dữ-liệu-supabase-cho-máy-mới)
7. [Hướng dẫn trải nghiệm & Kiểm thử 7 kịch bản Demo](#7-hướng-dẫn-trải-nghiệm--kiểm-thử-7-kịch-bản-demo)
8. [Danh sách API Backend](#8-danh-sách-api-backend)
9. [Cấu trúc thư mục dự án](#9-cấu-trúc-thư-mục-dự-án)
10. [Hướng dẫn Deploy lên Vercel](#10-hướng-dẫn-deploy-lên-vercel)
11. [Xử lý sự cố thường gặp](#11-xử-lý-sự-cố-thường-gặp)

---

## 1. Tính năng nổi bật

- **Lá chắn mở link 3 lớp (Safe Link Shield):**
  - **Lớp 1 (<10ms):** Chặn tức thì liên kết tải tệp cài đặt `.apk`/`.exe` ngoài Google Play; mở tức thì các tên miền chính thống trong Whitelist (`vnexpress.net`, `tuoitre.vn`, `momo.vn`, `vietcombank.com.vn`, `dichvucong.gov.vn`); tra cứu cache Supabase `url_cache`.
  - **Lớp 2 & 3 (AI tiếng Việt):** Trích xuất nội dung HTML trang đích (timeout tối đa 3 giây, có bảo vệ chống SSRF) và phân tích ngữ cảnh 10 kịch bản lừa đảo phổ biến tại Việt Nam bằng **Google Gemini (`gemini-3.5-flash-lite`, dự phòng `gemini-3.1-flash-lite`)** với Structured JSON Output.
- **Tìm kiếm sạch & Tìm kiếm giọng nói (Safe Search):** Kiểm duyệt từ khóa trước khi tìm kiếm. Từ khóa an toàn gọi **Serper.dev** trả kết quả chữ to và không lưu/không báo sang máy con. Từ khóa rủi ro trung bình (app lãi suất cao, thuốc chữa khỏi 100%) ẩn kết quả độc hại và trao quyền cho bố mẹ bấm nút **"Gửi nhờ con xem giúp"** (không tự báo lén).
- **Giọng đọc tiếng Việt tự nhiên (ElevenLabs TTS):** Dùng model **`eleven_flash_v2_5`** (giọng nữ nhẹ nhàng, tốc độ chậm `0.92`), có **in-memory cache** phía server & **Blob cache** phía trình duyệt để phát lại tức thì không tốn credit.
- **Bảng điều khiển Người đồng hành (Supabase Realtime):** Nhận cảnh báo tức thì không cần tải lại trang, phân biệt rõ **"Cảnh báo chặn khẩn cấp"** và **"Mẹ vừa nhờ xem giúp"**, tích hợp **Gợi ý cách trò chuyện (AI Empathy Script)**, nút **"Giữ chặn"** / **"Mở khóa"** và màn hình giả lập **"Gọi điện cho Mẹ"**.
- **2 chế độ giao diện:**
  - `/` — Giao diện **Split-View 2 vai trò** (kèm 7 nút kịch bản dùng thử nhanh cho Ban Giám Khảo).
  - `/elder` — Giao diện **Máy Bố/Mẹ tràn màn hình** (không khung điện thoại giả, hỗ trợ deep-link `/elder?url=...`) sẵn sàng bọc thành ứng dụng Android `.apk` bằng CapacitorJS.

---

## 2. Kiến trúc & Công nghệ sử dụng

| Thành phần | Công nghệ |
| :--- | :--- |
| **Framework Fullstack** | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| **Giao diện & Icon** | TailwindCSS v4, Lucide React, Font tiếng Việt Be Vietnam Pro |
| **AI Engine** | Google Gen AI SDK (`@google/genai`) — `gemini-3.5-flash-lite` (fallback `gemini-3.1-flash-lite`) |
| **Tìm kiếm sạch** | Serper.dev Google Search API (`gl: "vn"`, `hl: "vi"`) |
| **Giọng đọc (TTS)** | ElevenLabs API (`eleven_flash_v2_5`, `language_code: "vi"`) + HTML5 `<audio>` |
| **Nhận diện giọng nói (STT)** | Web Speech Recognition API (`vi-VN`) |
| **Database & Realtime** | Supabase PostgreSQL + Supabase Realtime (`@supabase/supabase-js`) |

---

## 3. Yêu cầu môi trường

- **Node.js:** phiên bản `>= 22.0.0` (khuyến nghị `Node.js 24.x`).
- **npm:** phiên bản `>= 10.x`.
- **Trình duyệt khuyến nghị:** Google Chrome hoặc Microsoft Edge bản mới nhất (để hỗ trợ tốt micro tìm kiếm giọng nói `vi-VN`).
- **Tài khoản / API Key cần chuẩn bị:**
  1. **Google Gemini API Key** (Google AI Studio / Gemini Developer API).
  2. **Supabase Project** (Project URL và Publishable Key / Anon Key).
  3. **Serper.dev API Key** (miễn phí 2.500 lượt tìm kiếm Google).
  4. **ElevenLabs API Key** (tạo giọng đọc tiếng Việt `eleven_flash_v2_5`).

Kiểm tra nhanh phiên bản Node & npm trên máy:

```bash
node -v
npm -v
```

---

## 4. Hướng dẫn cài đặt & chạy dự án cục bộ

### Bước 1: Clone mã nguồn và di chuyển vào thư mục dự án

```bash
git clone <url-repository-cua-ban>
cd CleanTap_MOMO
```

### Bước 2: Cài đặt thư viện phụ thuộc

```bash
npm install
```

### Bước 3: Tạo file biến môi trường `.env.local`

Tạo file `.env.local` ngay tại thư mục gốc của dự án với nội dung sau (thay các giá trị mẫu bằng khóa thật của bạn):

```env
# 1. Google Gemini API (model chính: gemini-3.5-flash-lite, dự phòng: gemini-3.1-flash-lite)
GEMINI_API_KEY=your_gemini_api_key

# 2. Supabase (QUAN TRỌNG: dùng URL gốc project, KHÔNG thêm đuôi /rest/v1/)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key
# (Hệ thống cũng tự động hỗ trợ tên biến NEXT_PUBLIC_SUPABASE_ANON_KEY nếu bạn dùng chuẩn cũ)

# 3. Serper.dev API cho Tìm kiếm sạch tiếng Việt
SERPER_API_KEY=your_serper_api_key

# 4. ElevenLabs API cho giọng đọc nữ tiếng Việt (eleven_flash_v2_5)
ELEVENLABS_API_KEY=your_elevenlabs_api_key
# Giọng đọc ElevenLabs (mặc định Sarah ấm áp: EXAVITQu4vr4xnSDxMaL — xem Mục 5 để đổi sang giọng Việt khác)
ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
```

> **Lưu ý bảo mật:** File `.env.local` đã được đưa vào `.gitignore`. Tuyệt đối không commit khóa API lên GitHub.

### Bước 4: Khởi chạy chế độ phát triển (Development)

```bash
npm run dev
```

Mở trình duyệt và truy cập:
- **Giao diện Demo Split-View (Desktop / BGK):** [http://localhost:3000](http://localhost:3000)
- **Giao diện Máy Bố/Mẹ tràn màn hình (Mobile App):** [http://localhost:3000/elder](http://localhost:3000/elder)
- **Thử nghiệm Deep-Link Android Intent:** [http://localhost:3000/elder?url=https://vnexpress.net](http://localhost:3000/elder?url=https://vnexpress.net)

### Các lệnh kiểm tra & build Production

```bash
# Kiểm tra kiểu TypeScript strict
npx tsc --noEmit

# Kiểm tra quy tắc ESLint
npm run lint

# Build bản Production
npm run build

# Chạy bản Production vừa build (mặc định cổng 3000)
npm run start
```

---

## 5. Cách lấy `ELEVENLABS_VOICE_ID` & Đổi giọng tiếng Việt

Ứng dụng đang cấu hình mặc định giọng nữ **Sarah (`EXAVITQu4vr4xnSDxMaL`)** chạy trên model đa ngôn ngữ **`eleven_flash_v2_5`** (`language_code: "vi"`, `speed: 0.92`). Nếu muốn thử các giọng tiếng Việt bản địa (Bắc / Trung / Nam) khác trong thư viện **ElevenLabs Voice Library**, bạn làm theo các bước sau:

### Cách 1: Lấy trực tiếp trên giao diện web ElevenLabs (Khuyên dùng)

1. Đăng nhập tài khoản tại [elevenlabs.io](https://elevenlabs.io).
2. Ở thanh điều hướng bên trái, chọn **Voices** → mở tab **Explore** (Voice Library).
3. Bật bộ lọc để tìm giọng phù hợp với người lớn tuổi:
   - **Language:** chọn **Vietnamese**.
   - *(Tùy chọn)* **Gender:** chọn **Female** (hoặc **Male**); **Use Case:** chọn **Conversational** hoặc **Narration** để giọng đọc tự nhiên, chậm rãi.
4. Bấm nút nghe thử trên các thẻ giọng đọc. Khi chọn được giọng ưng ý, bấm biểu tượng dấu **`+` (Add to My Voices)** để thêm giọng đó vào thư viện cá nhân của bạn.
5. Chuyển sang tab **My Voices** (hoặc **Default Voices** nếu dùng giọng có sẵn của hệ thống):
   - Tìm giọng bạn vừa thêm → bấm nút ba chấm **`...` (More actions)** ở bên phải.
   - Chọn **Copy voice ID** (chuỗi ký tự dạng `EXAVITQu4vr4xnSDxMaL`).
6. Mở file `.env.local`, thay giá trị mới vào dòng:
   ```env
   ELEVENLABS_VOICE_ID=<dan_voice_id_vua_copy>
   ```
7. Khởi động lại server (`Ctrl + C` rồi chạy lại `npm run dev`) để áp dụng giọng mới ngay lập tức.

### Cách 2: Lấy qua API (khi API Key có bật quyền `voices_read`)

Nếu bạn tạo API Key có cấp quyền đọc danh sách giọng (`voices_read`), có thể tra cứu nhanh toàn bộ `voice_id` đã lưu trong tài khoản bằng `curl`:

```bash
curl -H "xi-api-key: <ELEVENLABS_API_KEY>" https://api.elevenlabs.io/v1/voices
```

> **Lưu ý khi chọn giọng trên ElevenLabs:**
> - Nếu API Key chỉ bật quyền **Text-to-Speech** (bảo mật tốt hơn), gọi `GET /v1/voices` sẽ trả lỗi `401 missing_permissions` — khi đó chỉ cần dùng **Cách 1** trên web là nhanh nhất.
> - Một số giọng cộng đồng trong Voice Library yêu cầu gói trả phí (Starter trở lên) mới gọi được qua API; nếu dùng gói **Free**, hãy ưu tiên giọng mặc định (`EXAVITQu4vr4xnSDxMaL`) hoặc lọc các giọng hỗ trợ tài khoản Free.
> - Hệ thống cache của `/api/v1/tts` phân tách theo `${voiceId}:${text}` nên sau khi đổi `ELEVENLABS_VOICE_ID` và khởi động lại server, âm thanh sẽ tự động tạo mới theo giọng vừa chọn.

---

## 6. Khởi tạo cơ sở dữ liệu Supabase (cho máy mới)

> Nếu bạn đã tạo sẵn 3 bảng trên Supabase theo `PRD.md`, có thể bỏ qua bước này.

Mở **SQL Editor** trên Supabase Dashboard và chạy đoạn SQL sau để tạo 3 bảng (`family_settings`, `url_cache`, `alerts`), khởi tạo dữ liệu mẫu (`demo-elder-device-01`) và bật **Supabase Realtime**:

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

> **Lưu ý:** Cho mục đích demo Hackathon, hãy đảm bảo RLS (Row Level Security) đã tắt hoặc có policy cho phép đọc/ghi trên 3 bảng trên.

---

## 7. Hướng dẫn trải nghiệm & Kiểm thử 7 kịch bản Demo

Truy cập `http://localhost:3000` trên màn hình máy tính để thấy đầy đủ 3 khu vực:
- **Thanh trên cùng:** Bộ chuyển chế độ **Cơ bản / Nghiêm ngặt** và **7 nút kịch bản dùng thử nhanh**.
- **Cột trái:** `Máy Bố/Mẹ (App CleanTap)` — bấm **"Nghe giới thiệu bằng giọng nói (10s)"** để nghe Voice Onboarding bằng giọng nữ ElevenLabs.
- **Cột phải:** `Máy Người đồng hành` — kiểm tra chấm xanh **`Realtime đang hoạt động`**.

| STT | Kịch bản test trên thanh trên cùng | Mức rủi ro | Hành vi cần quan sát |
| :---: | :--- | :---: | :--- |
| **1** | **Zalo · Link tải VNeID giả** (`.apk`) | **Cao (98)** | Cột trái chặn cứng Lớp 1, tự phát giọng đọc ElevenLabs; cột phải nhảy cảnh báo **"Cảnh báo chặn khẩn cấp"** tức thì. |
| **2** | **SMS · Giả Vietcombank khóa TK** | **Cao (95)** | Cột trái chặn cứng trang giả mạo ngân hàng; cột phải nhận cảnh báo Realtime kèm **Gợi ý cách trò chuyện**. |
| **3** | **Facebook · Thu hồi tiền bị lừa** | **Cao (88–95)** | Cột trái chặn cứng chiêu lừa đảo cấp 2; cột phải nhận cảnh báo Realtime. |
| **4** | **Tìm kiếm · App lãi suất cao** | **Trung bình (65)** | Cột trái ẩn kết quả & hiện nút **"Gửi nhờ Minh (Con trai) xem giúp"**; cột phải **KHÔNG** tự có cảnh báo cho đến khi bấm nút nhờ giúp. |
| **5** | **Tìm kiếm · Thuốc chữa tiểu đường** | **Trung bình (60)** | Cột trái cảnh báo nhẹ về quảng cáo thổi phồng + nút nhờ con; không tự báo lén sang máy con. |
| **6** | **Tin tức · Báo VnExpress sạch** | **An toàn (5)** | Khớp Whitelist tức thì (`<10ms`), hiện **"Trang web an toàn ✓"**, không ghi cảnh báo. |
| **7** | **Tìm kiếm · Canh chua cá lóc** | **An toàn (0–5)** | Trả về 6 thẻ kết quả tìm kiếm sạch từ Serper.dev, giữ riêng tư tuyệt đối (không báo máy con). |

Bên cột phải (**Máy Người đồng hành**), bạn có thể bấm:
- **"Giữ chặn (Lừa đảo)"** hoặc **"Mở khóa (An toàn)"** để cập nhật trạng thái xử lý theo thời gian thực.
- **"Gọi điện cho Mẹ"** để mở màn hình cuộc gọi giả lập có đính kèm thẻ gợi ý cách trò chuyện khéo léo.

---

## 8. Danh sách API Backend

| Method | Endpoint | Chức năng |
| :---: | :--- | :--- |
| `POST` | `/api/v1/analyze-url` | Phân tích đường link 3 lớp (`.apk`/Whitelist → `url_cache` → HTML Extract + Gemini AI); tự tạo `HIGH_RISK_BLOCKED` khi gặp rủi ro cao. |
| `POST` | `/api/v1/analyze-search` | Kiểm duyệt từ khóa tìm kiếm bằng AI; gọi Serper.dev nếu `LOW` (hoặc `MEDIUM` ở chế độ `BASIC`). |
| `POST` | `/api/v1/companion/request-help` | Ghi yêu cầu `ELDER_HELP_REQUEST` khi bố/mẹ chủ động bấm nút nhờ con xem giúp. |
| `GET` | `/api/v1/companion/alerts` | Lấy danh sách 30 cảnh báo gần nhất và cấu hình `family_settings` theo `device_id`. |
| `POST` | `/api/v1/companion/resolve` | Cập nhật trạng thái cảnh báo sang `CONFIRMED_SCAM` hoặc `MARKED_SAFE`. |
| `GET` / `PATCH` | `/api/v1/settings` | Đọc và đồng bộ chế độ bảo vệ (`BASIC` / `STRICT`) lên Supabase Realtime. |
| `POST` | `/api/v1/tts` | Tổng hợp giọng nữ tiếng Việt qua ElevenLabs (`eleven_flash_v2_5`), trả về `audio/mpeg` kèm in-memory cache tiết kiệm credit. |

---

## 9. Cấu trúc thư mục dự án

```text
CleanTap_MOMO/
├── .env.local                             # Biến môi trường (không commit lên Git)
├── next.config.ts                         # Cấu hình Next.js 16 (Turbopack + Cache Components)
├── PRD.md                                 # Đặc tả sản phẩm & kỹ thuật đầy đủ
└── src/
    ├── types/
    │   └── index.ts                       # Toàn bộ TypeScript interfaces (Supabase, AI Schema, API DTOs)
    ├── lib/
    │   ├── supabase.ts                    # Khởi tạo typed Supabase client (Browser Realtime & Server)
    │   ├── gemini.ts                      # Gọi @google/genai (gemini-3.5-flash-lite -> fallback 3.1)
    │   ├── shield.ts                      # Bộ lọc Lớp 1, HTML extractor (<=3s), cache & heuristic fallback
    │   └── serper.ts                      # Client gọi Serper.dev Google Search tiếng Việt
    ├── app/
    │   ├── layout.tsx                     # Font Be Vietnam Pro, lang="vi", metadata CleanTap
    │   ├── globals.css                    # Bảng màu Accessibility (#0D9488, #EA580C, #FAF9F6)
    │   ├── page.tsx                       # Trang chủ Split-View Demo 2 vai trò
    │   ├── elder/
    │   │   └── page.tsx                   # Route tràn màn hình riêng cho bản Mobile / Android APK
    │   └── api/v1/
    │       ├── analyze-url/route.ts
    │       ├── analyze-search/route.ts
    │       ├── settings/route.ts
    │       ├── tts/route.ts               # ElevenLabs TTS + in-memory cache
    │       └── companion/
    │           ├── alerts/route.ts
    │           ├── request-help/route.ts
    │           └── resolve/route.ts
    └── components/
        ├── SplitViewWorkspace.tsx         # Bố cục Split-View Desktop & Tab chuyển đổi Mobile
        ├── demo/
        │   ├── scenarios.ts               # Dữ liệu 7 kịch bản test chuẩn
        │   └── DemoScenarioBar.tsx        # Thanh kịch bản dùng thử & công tắc Cơ bản/Nghiêm ngặt
        ├── elder/
        │   ├── ElderPhoneView.tsx         # Giao diện Máy Bố/Mẹ (Onboarding, Home, Quét, Cảnh báo)
        │   ├── StandaloneElderApp.tsx     # Wrapper tràn màn hình cho `/elder` & deep-link `?url=`
        │   ├── useVietnameseTTS.ts        # Hook phát âm thanh ElevenLabs qua <audio> + Blob cache
        │   └── speech.ts                  # Web Speech Recognition (`vi-VN`) cho nút Micro tìm kiếm
        └── companion/
            ├── CompanionDashboard.tsx     # Bảng Người đồng hành + Supabase Realtime
            ├── AlertCard.tsx              # Thẻ cảnh báo + Hộp Gợi ý cách trò chuyện (Empathy Script)
            ├── CallElderModal.tsx         # Màn hình giả lập Gọi điện cho Mẹ kèm kịch bản gợi ý
            └── utils.ts                   # Hàm định dạng thời gian, nhóm lừa đảo & làm sạch URL
```

---

## 10. Hướng dẫn Deploy lên Vercel

1. Đẩy mã nguồn lên GitHub (chắc chắn không đẩy file `.env.local`).
2. Đăng nhập [Vercel](https://vercel.com), chọn **Add New Project** và import repository.
3. Trong mục **Environment Variables**, khai báo đầy đủ 5 biến:
   - `GEMINI_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL` (dạng gốc `https://<project-ref>.supabase.co`)
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SERPER_API_KEY`
   - `ELEVENLABS_API_KEY`
   - *(Tùy chọn)* `ELEVENLABS_VOICE_ID`
4. Bấm **Deploy**. Sau khi triển khai xong:
   - Đường dẫn gốc `https://<ten-du-an>.vercel.app/` dùng để **Ban Giám Khảo trải nghiệm trực tuyến**.
   - Đường dẫn `https://<ten-du-an>.vercel.app/elder` dùng để trỏ vào cấu hình **CapacitorJS** khi đóng gói file Android `.apk`.

---

## 11. Xử lý sự cố thường gặp

- **Sửa `.env.local` nhưng ứng dụng chưa nhận khóa mới:** Hãy tắt hẳn `npm run dev` (`Ctrl + C`) và chạy lại `npm run dev`.
- **Cột phải hiện "Đang kết nối..." thay vì "Realtime đang hoạt động":**
  - Kiểm tra `NEXT_PUBLIC_SUPABASE_URL` không có đuôi `/rest/v1/`.
  - Kiểm tra đã chạy 2 lệnh `ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;` và `family_settings` trên Supabase.
- **Không tự phát giọng đọc ở lần đầu mở trang:** Một số trình duyệt chặn tự phát âm thanh trước khi người dùng chạm vào trang (*Autoplay Policy*). Chỉ cần bấm 1 lần vào bất kỳ nút kịch bản hoặc nút **"Nghe giới thiệu bằng giọng nói (10s)"** là trình duyệt sẽ cho phép phát âm thanh bình thường.
- **Nút Micro tìm kiếm không hoạt động:** Trình duyệt yêu cầu quyền Micro và chỉ hỗ trợ Web Speech Recognition trên `localhost` hoặc tên miền `HTTPS` (khuyên dùng Chrome hoặc Edge).
- **Lỗi gọi ElevenLabs (`502`):** Kiểm tra lại `ELEVENLABS_API_KEY` còn hạn mức ký tự (credit) và đúng quyền **Text-to-Speech** trên trang quản trị ElevenLabs.
