# Hướng Dẫn Chạy Chi Tiết Dự Án Chạm Sạch (CleanTap)

Tài liệu này hướng dẫn chi tiết từ A–Z cách cài đặt môi trường, cấu hình khóa API, khởi tạo cơ sở dữ liệu Supabase, chạy dự án trên máy cá nhân (Windows / macOS / Linux), kết nối thử nghiệm trên điện thoại thật và kiểm thử đầy đủ luồng **Safe Gatekeeper** của **Chạm Sạch (CleanTap)**.

---

## Mục lục

1. [Chạy nhanh trong 1 phút (nếu máy đã cấu hình sẵn `.env.local`)](#1-chạy-nhanh-trong-1-phút-nếu-máy-đã-cấu-hình-sẵn-envlocal)
2. [Yêu cầu hệ thống](#2-yêu-cầu-hệ-thống)
3. [Hướng dẫn cài đặt từ đầu (cho máy mới)](#3-hướng-dẫn-cài-đặt-từ-đầu-cho-máy-mới)
   - [Bước 1: Cài đặt thư viện phụ thuộc](#bước-1-cài-đặt-thư-viện-phụ-thuộc)
   - [Bước 2: Khởi tạo Database & Bật Realtime trên Supabase](#bước-2-khởi-tạo-database--bật-realtime-trên-supabase)
   - [Bước 3: Cấu hình file biến môi trường `.env.local`](#bước-3-cấu-hình-file-biến-môi-trường-envlocal)
   - [Bước 4: Khởi chạy ứng dụng](#bước-4-khởi-chạy-ứng-dụng)
4. [Các đường dẫn truy cập & Cách mở trên điện thoại thật](#4-các-đường-dẫn-truy-cập--cách-mở-trên-điện-thoại-thật)
5. [Hướng dẫn kiểm thử thực tế (7 kịch bản & Luồng 2 chiều)](#5-hướng-dẫn-kiểm-thử-thực-tế-7-kịch-bản--luồng-2-chiều)
6. [Cách đổi giọng đọc tiếng Việt trên ElevenLabs](#6-cách-đổi-giọng-đọc-tiếng-việt-trên-elevenlabs)
7. [Các lệnh Build Production & Kiểm tra chất lượng](#7-các-lệnh-build-production--kiểm-tra-chất-lượng)
8. [Triển khai (Deploy) lên Vercel](#8-triển-khai-deploy-lên-vercel)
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
- **Màn hình thuyết trình Split-View (2 máy song song):** `http://localhost:3000`
- **Màn hình ứng dụng Máy Bố/Mẹ độc lập (Mobile UI):** `http://localhost:3000/elder`

*(Để dừng server đang chạy trong terminal, nhấn tổ hợp phím `Ctrl + C`).*

---

## 2. Yêu cầu hệ thống

| Thành phần | Yêu cầu khuyến nghị | Lệnh kiểm tra |
| :--- | :--- | :--- |
| **Node.js** | Phiên bản `>= 22.0.0` (tốt nhất `Node.js 24.x LTS`) | `node -v` |
| **npm** | Phiên bản `>= 10.x` (đi kèm khi cài Node.js) | `npm -v` |
| **Trình duyệt** | **Google Chrome** hoặc **Microsoft Edge** bản mới nhất (hỗ trợ tốt nhất cho nhận diện giọng nói tiếng Việt `vi-VN` và phát âm thanh) | — |
| **Dịch vụ ngoài** | 4 khóa kết nối: **Google Gemini**, **Supabase**, **Serper.dev**, **ElevenLabs** | Xem Bước 3 |

---

## 3. Hướng dẫn cài đặt từ đầu (cho máy mới)

### Bước 1: Cài đặt thư viện phụ thuộc

Mở Terminal / PowerShell tại thư mục gốc của dự án (`CleanTap_MOMO`) và chạy:

```powershell
npm install
```

Lệnh này sẽ tự động cài đặt toàn bộ nền tảng: `next@16.4.6`, `react@19.3.0`, `tailwindcss@4`, `framer-motion`, `lucide-react`, `@supabase/supabase-js` và `@google/genai`.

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

4. Vào **Project Settings** → **Data API** (hoặc **API Keys**) để lấy:
   - **Project URL** (dạng `https://<project-ref>.supabase.co`).
   - **Publishable Key** (`sb_publishable_...`) hoặc **anon public key**.
   - *(Lưu ý cho bản Demo Hackathon: đảm bảo RLS trên 3 bảng trên đang tắt hoặc đã có policy cho phép `SELECT / INSERT / UPDATE`).*

---

### Bước 3: Cấu hình file biến môi trường `.env.local`

Tạo một file tên là `.env.local` ngay tại thư mục gốc `CleanTap_MOMO/` và điền các biến sau:

```env
# 1. Google Gemini API Key (lấy tại https://aistudio.google.com/apikey)
# Hệ thống ưu tiên gọi gemini-3.5-flash-lite và tự động dự phòng sang gemini-3.1-flash-lite
GEMINI_API_KEY=your_gemini_api_key_here

# 2. Supabase URL & Publishable/Anon Key
# Lưu ý: chỉ điền URL gốc dự án, KHÔNG thêm /rest/v1/ ở cuối
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key_here
# (Nếu dùng chuẩn khóa cũ, bạn có thể đặt NEXT_PUBLIC_SUPABASE_ANON_KEY cũng được hỗ trợ tự động)

# 3. Serper.dev API Key cho tính năng Tìm kiếm sạch tiếng Việt (lấy tại https://serper.dev)
SERPER_API_KEY=your_serper_api_key_here

# 4. ElevenLabs API cho giọng đọc nữ tiếng Việt tự nhiên (lấy tại https://elevenlabs.io)
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
ELEVENLABS_VOICE_ID=EXAVITQu4vr4xnSDxMaL
```

> **Quan trọng:** Không bao giờ đẩy file `.env.local` lên GitHub (file này đã được chặn sẵn trong `.gitignore`). Mỗi lần chỉnh sửa `.env.local`, hãy tắt server (`Ctrl + C`) và chạy lại `npm run dev`.

---

### Bước 4: Khởi chạy ứng dụng

#### Cách A — Chạy ở chế độ Phát triển (Development — khuyên dùng khi code/demo cục bộ)

```powershell
npm run dev
```

Terminal sẽ hiển thị tương tự:

```text
▲ Next.js 16.4.6 (Turbopack)
- Local:         http://localhost:3000
- Network:       http://192.168.x.x:3000
- Environments:  .env.local
✓ Ready
```

#### Cách B — Chạy ở chế độ Production (tốc độ phản hồi và tải trang tối đa khi chấm thi)

```powershell
npm run build
npm run start
```

*(Mặc định chạy tại `http://localhost:3000`. Nếu muốn đổi sang cổng khác, ví dụ `4000`, chạy: `npx next start -p 4000`).*

---

## 4. Các đường dẫn truy cập & Cách mở trên điện thoại thật

| Đường dẫn | Mục đích sử dụng |
| :--- | :--- |
| `http://localhost:3000` | **Trang Split-View Demo:** Hiển thị đồng thời **Máy Bố/Mẹ** (cột trái), **Máy Người đồng hành** (cột phải) và **7 nút kịch bản dùng thử nhanh** ở thanh trên cùng. |
| `http://localhost:3000/elder` | **Ứng dụng Máy Bố/Mẹ độc lập:** Giao diện tràn màn hình chuẩn di động (`390×844px`, nền ấm `#FAF9F6`), không có khung điện thoại giả, dùng để mở trên smartphone hoặc đóng gói Android `.apk`. |
| `http://localhost:3000/elder?url=https://vnexpress.net` | **Mô phỏng mở link an toàn từ Zalo/SMS:** Tự động quét ngay khi mở, hiện `FaceIDAssistant` tích xanh và tự chuyển sang trang đích sau `1.2 giây`. |
| `http://localhost:3000/elder?url=http://dichvucong-vneid-capnhat.xyz/VNeID_v2.apk` | **Mô phỏng bấm nhầm link mã độc `.apk`:** Tự động chặn cứng trong `<10ms`, đọc giọng cảnh báo ElevenLabs và bắn thông báo Realtime sang bảng Người đồng hành. |

### Mẹo thuyết trình ấn tượng với 2 thiết bị thật (Laptop + Điện thoại cùng Wi-Fi)

1. Kết nối Laptop và Điện thoại vào **cùng một mạng Wi-Fi**.
2. Xem dòng `- Network: http://<IP-LAN>:3000` trên cửa sổ terminal lúc chạy `npm run dev` (ví dụ `http://192.168.1.15:3000`).
3. Trên **Laptop**, mở `http://localhost:3000` để chiếu **Bảng điều khiển Người đồng hành**.
4. Trên **Điện thoại**, mở trình duyệt vào `http://<IP-LAN>:3000/elder`.
5. Khi bạn dán link lừa đảo hoặc bấm nhờ giúp trên **Điện thoại**, cảnh báo sẽ nhảy trực tiếp lên màn hình **Laptop** theo thời gian thực; và khi bạn bấm **"Mở khóa (An toàn)"** hoặc **"Giữ chặn"** trên **Laptop**, màn hình **Điện thoại** cũng tự cập nhật tức thì!

---

## 5. Hướng dẫn kiểm thử thực tế (7 kịch bản & Luồng 2 chiều)

Mở `http://localhost:3000` trên máy tính và lần lượt kiểm thử:

1. **Nghe hướng dẫn bằng giọng nói (ElevenLabs TTS):**
   - Ở góc trên bên phải khung Máy Bố/Mẹ, bấm nút loa **"Nghe hướng dẫn"** → trợ lý `FaceIDAssistant` xuất hiện ở trạng thái **`speaking`** (miệng mấp máy kèm vòng sóng âm) đồng bộ với giọng nữ tiếng Việt ấm áp.
2. **Thử các tình huống Nguy hiểm cao (Nút 1, 2, 3 trên thanh trên cùng):**
   - Bấm **`1. Link tải VNeID giả`** → Máy Bố/Mẹ hiện thẻ nổi **`scanning`** (khung 4 góc FaceID nhịp thở, mắt liếc trái–phải), sau đó chuyển ngay sang màn hình chặn cứng **`danger`** (gọn khít 1 màn hình không cuộn), tự đọc lời giải thích và **cột phải nhận ngay thẻ "Cảnh báo chặn khẩn cấp"**.
3. **Thử cơ chế Đồng thuận 2 tầng — Giữ quyền riêng tư (Nút 4, 5):**
   - Bấm **`4. App lãi suất cao`** → Máy Bố/Mẹ tạm dừng cảnh báo và hiện nút **"Gửi nhờ Minh xem giúp"**.
   - Quan sát cột phải: **Chưa có thông báo nào xuất hiện** (không theo dõi lén).
   - Bấm nút **"Gửi nhờ Minh xem giúp"** ở cột trái → cột phải lập tức nhận thẻ **"Mẹ vừa nhờ xem giúp"** kèm hộp **"Gợi ý cách trò chuyện"**.
4. **Thử đồng bộ phản hồi 2 chiều (Con mở khóa / giữ chặn cho Bố/Mẹ):**
   - Trên thẻ cảnh báo vừa xuất hiện ở cột phải, bấm **"Mở khóa (An toàn)"** (hoặc **"Giữ chặn"**) → quan sát màn hình Máy Bố/Mẹ bên cột trái tự động cập nhật kết quả phản hồi của Minh ngay lập tức mà không cần tải lại trang.
   - Bấm **"Gọi điện cho Mẹ"** để mở màn hình cuộc gọi kèm **Thẻ nhắc lời AI** giữ thể diện cho người lớn tuổi.
5. **Thử luồng Link An toàn tự động chuyển mở (Nút 6 hoặc ô Vùng Xanh):**
   - Bấm **`6. Báo VnExpress sạch`** (hoặc bấm ô **VnExpress** trong *Vùng Xanh tin cậy*) → `FaceIDAssistant` biến hình sang dấu tích xanh **`safe`** kèm dòng *"Trang này an toàn, đang mở..."* rồi tự động mở trang sau `1.2 giây`.
6. **Thử Tìm kiếm thông tin sạch riêng tư (Nút 7):**
   - Bấm **`7. Tra cứu bình thường`** (*Cách nấu canh chua cá lóc*) → trả về danh sách kết quả sạch chữ lớn từ Serper.dev, không phát sinh bất kỳ cảnh báo nào sang máy con.

---

## 6. Cách đổi giọng đọc tiếng Việt trên ElevenLabs

Mặc định hệ thống dùng model **`eleven_flash_v2_5`** (`language_code: "vi"`, `speed: 0.92`) với giọng nữ `EXAVITQu4vr4xnSDxMaL`. Để đổi sang giọng Việt khác:

1. Đăng nhập [elevenlabs.io](https://elevenlabs.io) → vào mục **Voices** → **Explore**.
2. Lọc **Language: Vietnamese**, nghe thử và bấm dấu **`+` (Add to My Voices)** ở giọng bạn thích.
3. Mở mục **My Voices** → bấm dấu **`...`** cạnh tên giọng → chọn **Copy voice ID**.
4. Cập nhật vào `.env.local`:
   ```env
   ELEVENLABS_VOICE_ID=ma_voice_id_vua_copy
   ```
5. Khởi động lại `npm run dev` để áp dụng giọng mới.

---

## 7. Các lệnh Build Production & Kiểm tra chất lượng

Chạy các lệnh sau tại thư mục gốc để xác nhận mã nguồn sạch lỗi trước khi nộp bài hoặc deploy:

```powershell
# 1. Kiểm tra kiểu tĩnh TypeScript (Strict Mode)
npx tsc --noEmit

# 2. Kiểm tra quy chuẩn code ESLint
npm run lint

# 3. Đóng gói bản Production Next.js
npm run build
```

---

## 8. Triển khai (Deploy) lên Vercel

1. Đẩy mã nguồn lên GitHub Repository cá nhân/nhóm.
2. Đăng nhập [vercel.com](https://vercel.com) → bấm **Add New...** → **Project** → chọn repository của dự án.
3. Trong phần **Environment Variables**, thêm đầy đủ các biến giống trong `.env.local`:
   - `GEMINI_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SERPER_API_KEY`
   - `ELEVENLABS_API_KEY`
   - `ELEVENLABS_VOICE_ID`
4. Bấm **Deploy**. Sau khoảng 1 phút, bạn sẽ có:
   - Link Demo 2 vai trò cho Ban Giám Khảo: `https://<ten-project>.vercel.app/`
   - Link App Mobile độc lập cho Bố/Mẹ: `https://<ten-project>.vercel.app/elder`

---

## 9. Xử lý sự cố thường gặp (Troubleshooting)

1. **Lỗi `Port 3000 is already in use` khi chạy `npm run dev`:**
   - Có một tiến trình Node cũ đang chiếm cổng `3000`. Bạn có thể chạy sang cổng khác bằng `npx next dev -p 3001`, hoặc giải phóng cổng `3000` trên Windows PowerShell:
     ```powershell
     Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
     ```
2. **Link an toàn đếm ngược xong không tự bật tab mới:**
   - Một số trình duyệt chặn cửa sổ tự động (`Popup Blocker`). Giao diện Chạm Sạch đã xử lý sẵn: bác chỉ cần bấm vào nút lớn **"Mở trang ngay"** ngay trên thẻ xanh (hoặc cho phép Pop-ups cho `localhost:3000` trên thanh địa chỉ trình duyệt).
3. **Không tự phát tiếng ngay khi mở thẳng bằng đường dẫn `/elder?url=...`:**
   - Do chính sách chặn tự phát âm thanh (*Autoplay Policy*) của trình duyệt khi người dùng chưa chạm vào trang. Chạm Sạch sẽ tự động đổi nhãn nút thành **"Bấm để nghe giải thích"** — chỉ cần chạm nhẹ 1 lần là âm thanh phát ngay từ bộ nhớ đệm.
4. **Bảng Người đồng hành báo "Tạm gián đoạn kết nối" hoặc không nhảy Realtime:**
   - Kiểm tra lại `NEXT_PUBLIC_SUPABASE_URL` trong `.env.local` đã bỏ đuôi `/rest/v1/` chưa.
   - Đảm bảo đã chạy 2 dòng `ALTER PUBLICATION supabase_realtime ADD TABLE ...` ở Bước 2 trên Supabase SQL Editor.
5. **Nút `"Nói để tìm"` không nhận giọng nói:**
   - Hãy mở trên **Google Chrome** hoặc **Microsoft Edge** qua địa chỉ `http://localhost:3000` (hoặc tên miền `https://` sau khi deploy Vercel) và bấm **Allow (Cho phép)** khi trình duyệt hỏi quyền sử dụng Micro.
