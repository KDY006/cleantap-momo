# Hướng Dẫn Chạy Chi Tiết Dự Án Chạm Sạch (CleanTap)

Tài liệu này hướng dẫn chi tiết từ A–Z cách cài đặt môi trường, cấu hình khóa API, khởi tạo cơ sở dữ liệu Supabase, chạy dự án trên máy cá nhân, cài thử nghiệm **PWA Share Target** trên điện thoại thật, kiểm thử đầy đủ luồng **Safe Gatekeeper & MoMo Family Shield** cũng như đóng gói **Android `.apk`**.

---

## Mục lục

1. [Chạy nhanh trong 1 phút (nếu máy đã cấu hình sẵn `.env.local`)](#1-chạy-nhanh-trong-1-phút-nếu-máy-đã-cấu-hình-sẵn-envlocal)
2. [Yêu cầu hệ thống](#2-yêu-cầu-hệ-thống)
3. [Hướng dẫn cài đặt từ đầu (cho máy mới)](#3-hướng-dẫn-cài-đặt-từ-đầu-cho-máy-mới)
   - [Bước 1: Cài đặt thư viện phụ thuộc](#bước-1-cài-đặt-thư-viện-phụ-thuộc)
   - [Bước 2: Khởi tạo Database & Bật Realtime trên Supabase](#bước-2-khởi-tạo-database--bật-realtime-trên-supabase)
   - [Bước 3: Cấu hình file biến môi trường `.env.local`](#bước-3-cấu-hình-file-biến-môi-trường-envlocal)
   - [Bước 4: Khởi chạy ứng dụng](#bước-4-khởi-chạy-ứng-dụng)
4. [Các đường dẫn truy cập, Cài PWA & Thử nghiệm 2 thiết bị thật](#4-các-đường-dẫn-truy-cập-cài-pwa--thử-nghiệm-2-thiết-bị-thật)
5. [Hướng dẫn kiểm thử thực tế (7 kịch bản chuẩn & Nghiệp vụ nâng cao)](#5-hướng-dẫn-kiểm-thử-thực-tế-7-kịch-bản-chuẩn--nghiệp-vụ-nâng-cao)
6. [Cách đổi giọng đọc tiếng Việt trên ElevenLabs](#6-cách-đổi-giọng-đọc-tiếng-việt-trên-elevenlabs)
7. [Các lệnh Build Production & Kiểm tra chất lượng](#7-các-lệnh-build-production--kiểm-tra-chất-lượng)
8. [Triển khai lên Vercel & Đóng gói Android `.apk`](#8-triển-khai-lên-vercel--đóng-gói-android-apk)
9. [Xử lý sự cố thường gặp (Troubleshooting)](#9-xử-lý-sự-cố-thường-gặp-troubleshooting)

---

## 1. Chạy nhanh trong 1 phút (nếu máy đã cấu hình sẵn `.env.local`)

Nếu bạn đang mở trực tiếp thư mục dự án đã có sẵn file `.env.local` và cơ sở dữ liệu Supabase:

```powershell
# 1. Cài đặt (hoặc đồng bộ) thư viện trong package.json
npm install

# 2. Khởi chạy server phát triển (Next.js 16 + Turbopack)
npm run dev
```

Sau khi terminal báo `Ready`, mở trình duyệt **Google Chrome** hoặc **Microsoft Edge** truy cập:
- **Màn hình thuyết trình Split-View (2 vai trò song song):** `http://localhost:3000`
- **Màn hình ứng dụng Máy Bố/Mẹ độc lập (Mobile / PWA):** `http://localhost:3000/elder`

*(Để dừng server đang chạy trong terminal, nhấn tổ hợp phím `Ctrl + C`).*

---

## 2. Yêu cầu hệ thống

| Thành phần | Yêu cầu khuyến nghị | Lệnh kiểm tra |
| :--- | :--- | :--- |
| **Node.js** | Phiên bản `>= 22.0.0` (tốt nhất `Node.js 24.x LTS`) | `node -v` |
| **npm** | Phiên bản `>= 10.x` (đi kèm khi cài Node.js) | `npm -v` |
| **Trình duyệt** | **Google Chrome** hoặc **Microsoft Edge** bản mới nhất (hỗ trợ tốt nhất cho nhận diện giọng nói tiếng Việt `vi-VN`, phát âm thanh và cài PWA) | — |
| **Dịch vụ ngoài** | 4 khóa kết nối: **Google Gemini**, **Supabase**, **Serper.dev**, **ElevenLabs** | Xem Bước 3 |

---

## 3. Hướng dẫn cài đặt từ đầu (cho máy mới)

### Bước 1: Cài đặt thư viện phụ thuộc

Mở Terminal / PowerShell tại thư mục gốc của dự án (`CleanTap_MOMO`) và chạy:

```powershell
npm install
```

Lệnh này cài đặt toàn bộ nền tảng: `next@16.4.6`, `react@19.3.0`, `tailwindcss@4.3.3`, `framer-motion@^14.14.0`, `lucide-react`, `@supabase/supabase-js` và `@google/genai`.

---

### Bước 2: Khởi tạo Database & Bật Realtime trên Supabase

> *Nếu dự án Supabase của bạn đã tạo sẵn 3 bảng `family_settings`, `url_cache`, `alerts` thì bỏ qua bước này.*

1. Truy cập [supabase.com](https://supabase.com), đăng nhập và tạo một Project mới.
2. Vào mục **SQL Editor** ở thanh menu trái → bấm **New query**.
3. Dán toàn bộ đoạn mã SQL dưới đây vào rồi bấm **Run** để tạo 3 bảng, nạp hồ sơ gia đình mặc định (`demo-elder-device-01`) và kích hoạt **Supabase Realtime**:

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

4. Vào **Project Settings** → **Data API** (hoặc **API Keys**) để lấy **Project URL** (`https://<project-ref>.supabase.co`) và **Publishable Key** (`sb_publishable_...`) / **anon public key**.

---

### Bước 3: Cấu hình file biến môi trường `.env.local`

Tạo file `.env.local` ngay tại thư mục gốc `CleanTap_MOMO/` và điền các biến sau:

```env
# 1. Google Gemini API Key (lấy tại https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key_here

# 2. Supabase URL & Publishable/Anon Key (KHÔNG thêm /rest/v1/ ở cuối URL)
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key_here

# 3. Serper.dev API Key cho tính năng Tìm kiếm sạch tiếng Việt (lấy tại https://serper.dev)
SERPER_API_KEY=your_serper_api_key_here

# 4. ElevenLabs API cho giọng đọc nữ tiếng Việt tự nhiên (lấy tại https://elevenlabs.io)
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
```

> **Quan trọng:** Không bao giờ đẩy `.env.local` lên GitHub. Mỗi lần chỉnh sửa `.env.local`, hãy tắt server (`Ctrl + C`) và chạy lại `npm run dev`.

---

### Bước 4: Khởi chạy ứng dụng

#### Cách A — Chế độ Phát triển (Development)

```powershell
npm run dev
```

#### Cách B — Chế độ Production (tốc độ phản hồi tối đa khi chấm thi)

```powershell
npm run build
npm run start
```

*(Nếu muốn chạy trên cổng khác, ví dụ `4173`, chạy: `npx next start -p 4173`).*

---

## 4. Các đường dẫn truy cập, Cài PWA & Thử nghiệm 2 thiết bị thật

| Đường dẫn | Mục đích sử dụng |
| :--- | :--- |
| `http://localhost:3000` | **Trang Split-View Demo & MoMo Family Shield:** Hiển thị đồng thời **Máy Bố/Mẹ** (cột trái), **Máy Người đồng hành** (cột phải) và **7 nút kịch bản nhanh** ở thanh trên cùng. |
| `http://localhost:3000/elder` | **Ứng dụng Máy Bố/Mẹ độc lập (`390×844px`):** Giao diện tràn màn hình nền ấm `#FAF9F6`, tương phản WCAG AAA, dùng để mở trên điện thoại, cài PWA hoặc đóng gói Android `.apk`. |
| `http://localhost:3000/elder?url=https://vnexpress.net` | **Mô phỏng Android Default Browser (`ACTION_VIEW`):** Tự động quét ngay khi mở, hiện `FaceIDAssistant` tích xanh và tự chuyển mở sau `1.2 giây`. |
| `http://localhost:3000/elder?text=Nhan%20hoan%20tien%20BHYT%20tai%20https://momo-hoantien247.xyz/login` | **Mô phỏng PWA Share Target (`ACTION_SEND`):** Tự động bóc URL giả mạo MoMo nằm lẫn trong câu tin nhắn chia sẻ từ Zalo/SMS và chặn cứng ngay ở Lớp 1B. |
| `http://localhost:3000/elder?device_id=demo-elder-device-01` | **Đường link ghép đôi gia đình:** Lưu định danh thiết bị vào bộ nhớ máy Bố/Mẹ để đồng bộ với bảng Người đồng hành của con. |
| `http://localhost:3000/manifest.webmanifest` | **PWA Web App Manifest:** Khai báo biểu tượng, chế độ tràn màn hình `standalone` và `share_target` cho trình duyệt di động. |

### Cách cài PWA trên điện thoại Android để nhận Chia sẻ trực tiếp từ Zalo / SMS (sau khi deploy HTTPS trên Vercel)
1. Trên Bảng điều khiển Người đồng hành (`/`), bấm nút **`Mã 886622`** → bấm **"Chép link cài máy Bố/Mẹ"** và gửi qua Zalo cho điện thoại Bố/Mẹ.
2. Mở link trên bằng **Chrome trên Android** → bấm menu `⋮` → chọn **Cài đặt ứng dụng / Thêm vào màn hình chính (Install App)**.
3. Từ lúc này, khi Bố/Mẹ nhận bất kỳ tin nhắn hay đường link lạ nào trong **Zalo / SMS**, chỉ cần nhấn giữ → chọn **Chia sẻ (Share)** → chọn biểu tượng **Chạm Sạch**, ứng dụng sẽ tự động tách link và kiểm tra ngay!

### Mẹo thuyết trình ấn tượng với 2 thiết bị thật (Laptop + Điện thoại cùng Wi-Fi)
1. Kết nối Laptop và Điện thoại vào cùng mạng Wi-Fi, xem dòng `- Network: http://<IP-LAN>:3000` trên terminal.
2. Mở `http://localhost:3000` trên **Laptop** (đóng vai máy Người đồng hành) và `http://<IP-LAN>:3000/elder` trên **Điện thoại** (đóng vai máy Bố/Mẹ).
3. Khi dán link lừa đảo trên Điện thoại, thẻ cảnh báo sẽ nhảy tức thì lên Laptop; và khi bấm **"Mở khóa (An toàn)"** hoặc **"Giữ chặn"** trên Laptop, màn hình Điện thoại của Bố/Mẹ cũng tự cập nhật kết quả phản hồi ngay lập tức!

---

## 5. Hướng dẫn kiểm thử thực tế (7 kịch bản chuẩn & Nghiệp vụ nâng cao)

Mở `http://localhost:3000` trên máy tính và lần lượt kiểm thử:

1. **Nghe hướng dẫn giọng nói tiếng Việt (ElevenLabs TTS):**
   - Bấm nút loa **"Nghe hướng dẫn"** ở góc phải khung Máy Bố/Mẹ → `FaceIDAssistant` chuyển sang **`speaking`** (miệng chuyển động mềm mại kèm vòng sóng âm) đọc lời chào phát âm rõ ràng `"Chạm Sạch"`.
2. **Kiểm thử 3 kịch bản Nguy hiểm cao (Nút 1, 2, 3) & Chuẩn Zero Scroll:**
   - Bấm **`1. Link tải VNeID giả`** → `FaceIDAssistant` quét **`scanning`** rồi chuyển ngay sang màn hình chặn cứng **`danger`** (khít 100% khung `390×844px` không thanh cuộn), tự đọc giải thích và bắn thẻ **"Cảnh báo chặn khẩn cấp"** kèm dòng nhắc kiểm tra OTP/MoMo sang cột phải.
3. **Kiểm thử Lớp 1B Chặn mạo danh thương hiệu & Leetspeak (`<5ms`):**
   - Dán `https://momo-hoantien247.xyz/login` hoặc `https://vietc0mbank-xacthuc247.top/otp` vào ô trung tâm của Máy Bố/Mẹ → hệ thống nhận diện mạo danh Ví MoMo / Vietcombank và chặn tức thì không cần chờ LLM.
4. **Kiểm thử Tin nhắn Văn bản Lừa đảo Đòi Mã OTP (Không có Link):**
   - Dán đoạn tin nhắn: *"Công an quận thông báo tài khoản của bác liên quan vụ án rửa tiền yêu cầu đọc mã OTP gửi về điện thoại để xác minh ngay"* → quan sát nút chính tự động đổi nhãn thành **"Kiểm tra tin nhắn ngay"**, và khi bấm sẽ cảnh báo lừa đảo giả mạo cơ quan nhà nước thay vì tìm kiếm Google thông thường.
5. **Kiểm thử Đồng thuận 2 tầng — Tôn trọng quyền riêng tư (Nút 4, 5):**
   - Bấm **`4. App lãi suất cao`** → cột phải **chưa nhận bất kỳ cảnh báo nào**; chỉ khi người lớn tuổi chủ động bấm **"Gửi nhờ Minh xem giúp"** thì cột phải mới hiện yêu cầu hỗ trợ.
6. **Kiểm thử Ghép đôi Gia đình, Học ngược Cache & Gọi `tel:` thực tế:**
   - Ở cột phải, bấm nút **`Mã 886622`** để mở hộp thoại **Kết nối & Hồ sơ Gia đình**, nhập số điện thoại vào ô *"Số điện thoại của Mẹ"* rồi bấm **"Lưu cài đặt gia đình"**.
   - Bấm **"Gọi điện cho Mẹ"** trên thẻ cảnh báo → hộp thoại cuộc gọi hiện đồng thời **Thẻ nhắc lời giữ thể diện** và nút **"Gọi máy thật"** (`tel:`).
   - Bấm **"Mở khóa (An toàn)"** hoặc **"Giữ chặn (Lừa đảo)"** → quan sát màn hình Máy Bố/Mẹ tự cập nhật tức thì và quyết định được ghi nhớ vào bộ nhớ đệm cho các lần kiểm tra sau.

---

## 6. Cách đổi giọng đọc tiếng Việt trên ElevenLabs

1. Đăng nhập [elevenlabs.io](https://elevenlabs.io) → **Voices** → **Explore** → lọc **Language: Vietnamese**.
2. Bấm dấu **`+` (Add to My Voices)** ở giọng bạn chọn → vào **My Voices** → **`...`** → **Copy voice ID**.
3. Thay giá trị `ELEVENLABS_VOICE_ID` trong `.env.local` rồi khởi động lại `npm run dev`.

---

## 7. Các lệnh Build Production & Kiểm tra chất lượng

```powershell
# 1. Kiểm tra kiểu tĩnh TypeScript (Strict Mode)
npx tsc --noEmit

# 2. Kiểm tra quy chuẩn code ESLint
npm run lint

# 3. Đóng gói bản Production Next.js (14/14 routes gồm cả /manifest.webmanifest)
npm run build
```

---

## 8. Triển khai lên Vercel & Đóng gói Android `.apk`

1. Đẩy mã nguồn lên GitHub và import vào [vercel.com](https://vercel.com) kèm đầy đủ biến môi trường ở Bước 3.
2. Sau khi deploy thành công:
   - Link thuyết trình 2 vai trò cho Ban Giám Khảo: `https://<ten-project>.vercel.app/`
   - Link ứng dụng Máy Bố/Mẹ (PWA & Capacitor WebView): `https://<ten-project>.vercel.app/elder`
3. Để đóng gói thành tệp **Android `.apk`** có khả năng đăng ký làm **Trình duyệt mặc định (`ACTION_VIEW`)** và nhận **Share Sheet (`ACTION_SEND`)** từ Zalo/SMS, làm theo hướng dẫn từng bước tại file `mobile/HUONG_DAN_DONG_GOI_APK.md` (cấu hình sẵn trong `capacitor.config.json`).

---

## 9. Xử lý sự cố thường gặp (Troubleshooting)

1. **Lỗi `Port 3000 is already in use` khi chạy `npm run dev`:**
   ```powershell
   Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
   ```
2. **Link an toàn đếm ngược xong không tự bật tab mới:**
   - Do trình duyệt bật chặn cửa sổ bật lên (*Popup Blocker*). Bác chỉ cần bấm nút lớn **"Mở trang ngay"** ngay trên thẻ xanh hoặc cho phép Pop-ups trên thanh địa chỉ.
3. **Không tự phát tiếng ngay khi mở thẳng từ đường dẫn `/elder?url=...` hoặc `/elder?text=...`:**
   - Do chính sách chặn tự phát âm thanh (*Autoplay Policy*) trước khi chạm màn hình. Ứng dụng sẽ tự đổi nút thành **"Bấm để nghe giải thích"** — chỉ cần chạm 1 lần để phát ngay từ bộ nhớ đệm.
4. **Bảng Người đồng hành không nhảy thông báo Realtime:**
   - Kiểm tra `NEXT_PUBLIC_SUPABASE_URL` không có đuôi `/rest/v1/` và đã chạy 2 dòng `ALTER PUBLICATION supabase_realtime ADD TABLE ...` ở Bước 2.
5. **Báo lỗi `429` khi bắn script kiểm thử liên tục tốc độ cao:**
   - Hệ thống có sẵn lớp bảo vệ chống lạm dụng API (`40 req/phút/IP` cho phân tích AI và `25 req/phút/IP` cho tổng hợp giọng mới). Chỉ cần chờ `60 giây` là hạn mức tự làm mới.
