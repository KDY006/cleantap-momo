# Chạm An Tâm

Chạm An Tâm giúp bố mẹ kiểm tra đường link lạ và chủ động nhờ người thân xem giúp. Nguyên mẫu dự thi MoMo dùng Next.js cho giao diện và API, Supabase cho thử nghiệm hai thiết bị, cùng một dự án Capacitor Android dành cho bố mẹ.

## Chạy bản trình diễn

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở [http://localhost:3000](http://localhost:3000). Tám kịch bản chạy bằng dữ liệu mẫu trong một phiên trên trình duyệt. Nút **Làm mới phiên demo** khôi phục màn hình ban đầu và chế độ Nghiêm ngặt. Giọng đọc dùng ElevenLabs khi có cấu hình.

| Đường dẫn | Dùng cho |
| --- | --- |
| `/` | Hai điện thoại mô phỏng cho phần trình diễn. Các thẻ cảnh báo và thao tác duyệt đồng bộ trong cùng phiên. |
| `/elder` | Giao diện dành cho bố mẹ, dùng để thử API kiểm tra link, cài PWA hoặc đóng gói Android. |
| `/companion` | Giao diện độc lập của người đồng hành để thử cập nhật chế độ và cảnh báo qua Supabase. |

## Hai chế độ bảo vệ

| Mức rủi ro | Cơ bản | Nghiêm ngặt |
| --- | --- | --- |
| Thấp | Mở link hoặc xem kết quả. | Mở link hoặc xem kết quả. |
| Nghi vấn | Đọc cảnh báo rồi tự chọn xem tiếp. Có thể gửi nhờ người thân. | Tạm khóa. Người thân có thể xác nhận an toàn sau khi bố mẹ gửi nhờ. |
| Cao | Giữ chặn. Tạo cảnh báo tự động. | Giữ chặn. Tạo cảnh báo tự động. |

Thử kịch bản **4 hoặc 5** để so sánh kết quả tìm kiếm. Thử **8** để so sánh cách xử lý URL. Kịch bản **1–3** minh họa chặn nguy hiểm cao. Kịch bản **6–7** minh họa nội dung mức thấp.

## Cấu hình thử nghiệm hai thiết bị

Tạo `.env.local` hoặc cấu hình Environment Variables trong dự án Vercel dùng riêng cho thử nghiệm. Giữ khóa nhà cung cấp ở phía máy chủ.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
GEMINI_API_KEY=
SERPER_API_KEY=
ELEVENLABS_API_KEY=
ELEVENLABS_VOICE_ID=
NEXT_PUBLIC_APP_ORIGIN=https://your-deployment.vercel.app
```

`NEXT_PUBLIC_SUPABASE_ANON_KEY` được hỗ trợ nếu dự án đang dùng khóa anon cũ. `ELEVENLABS_VOICE_ID` tùy chọn, mặc định là `EXAVITQu4vr4xnSDxMaL`. Có thể chia sẻ bản trình diễn công khai bằng một deployment riêng với các biến Supabase để trống.

**Bản thử hai thiết bị dùng hồ sơ mẫu chia sẻ.** Chỉ đưa dữ liệu giả vào Supabase. Mã hiển thị và `device_id` dùng nhận diện bản thử nghiệm. Việc dùng cho gia đình thật cần xác thực và quyền đọc, ghi, đăng ký Realtime theo từng gia đình.

## Khởi tạo Supabase thử nghiệm

Chạy SQL dưới đây trong SQL Editor của dự án thử nghiệm. Sau đó kiểm tra `alerts` và `family_settings` có trong publication `supabase_realtime`.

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

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'alerts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'family_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.family_settings;
  END IF;
END $$;
```

`url_cache` lưu đánh giá URL rủi ro đủ điều kiện. Các bản ghi tìm kiếm từ phiên bản cũ có thể được kiểm tra và dọn trong dự án thử nghiệm theo [hướng dẫn chạy](huong_dan_chay.md). Quyết định của người đồng hành áp dụng cho cảnh báo đã gửi. Tên thương hiệu trong cache URL cũ được cập nhật khi đọc.

## Kiểm tra và đóng gói

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

- Các bước chạy và thử nghiệm hai thiết bị trong [Hướng dẫn chạy](huong_dan_chay.md).
- Các bước tạo APK và kiểm tra quyền trình duyệt trong [Hướng dẫn đóng gói Android](mobile/HUONG_DAN_DONG_GOI_APK.md).
- Tổng quan lớp phân tích, dữ liệu và API trong [Tài liệu kỹ thuật](tai_lieu_ky_thuat.md).
