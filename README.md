# Chạm An Tâm

Chạm An Tâm giúp bố mẹ kiểm tra link và tin nhắn lạ. Hai vai có thể kết nối tạm thời để người thân nhận cảnh báo hoặc xem nội dung được chủ động gửi nhờ.

- **Nhóm phát triển:** **CleanTap** (Mã đội: `TD26-75UNSS`) — **Nguyễn Văn Duy** (Nhóm trưởng, chủ sở hữu GitHub [`KDY006`](https://github.com/KDY006), `nvduy180706@gmail.com`), **Nguyễn Thành Đạt**, **Nguyễn Phan Nhân** — Repo: `https://github.com/KDY006/cleantap-momo` *(giữ Private trong thời gian thi theo Điều 28.6 Thể lệ; toàn bộ mã nguồn nằm trong gói `.zip` nộp kèm, mở Public sau `11/12/2026`)*.
- **Bản demo trực tiếp:** [`https://cleantap-momo.vercel.app/`](https://cleantap-momo.vercel.app/) (`/` demo 2 màn hình + 12 kịch bản; `/elder` dùng AI thật & APK; `/companion` cho người đồng hành).

| Đường dẫn | Trải nghiệm |
| --- | --- |
| `/` | Tám kịch bản URL/tìm kiếm cùng bốn mẫu Ảnh/QR, hai màn hình và dữ liệu cục bộ trong phiên trình duyệt. |
| `/elder` | Bản web dành cho Bố/Mẹ và là giao diện sẽ đóng gói Android. |
| `/companion` | Bản web Người đồng hành. Mở bằng link mời từ máy Bố/Mẹ để vào đúng hồ sơ. |

## Bộ tài liệu & Hồ sơ trình bày (`docs/`)

| Tài liệu | Mô tả |
| --- | --- |
| [Slide thuyết trình (PDF 10 trang 16:9)](docs/Slide_Cham_An_Tam.pdf) | Bản trình chiếu chính thức dự thi MoMo TechDay 2026 |
| [Báo cáo tổng quan hệ thống (PDF 4 trang)](docs/CleanTap.pdf) | Thông tin nhóm, kiến trúc AI, điểm mạnh, hạn chế & lộ trình |
| [Hướng dẫn sử dụng nhanh (PDF 1 trang)](docs/Huong_dan_su_dung_Cham_An_Tam.pdf) | Đường dẫn chấm bài, hướng dẫn test 60 giây & bộ đầu vào mẫu |
| [Kiến trúc kỹ thuật chi tiết](docs/tai_lieu_ky_thuat.md) | Phân tích sâu tầng web, Core AI 3 lớp, bảo mật & luồng API |
| [Hướng dẫn chạy & kiểm thử build](docs/huong_dan_chay.md) | Quy trình test TypeScript/Lint/Build/E2E & hướng dẫn nghiệm thu |
| [Hướng dẫn đóng gói Android APK](docs/HUONG_DAN_DONG_GOI_APK.md) | Cách build/cài APK Capacitor làm trình duyệt mặc định |
| [Kịch bản quay video demo](docs/videodemo.md) | Phân cảnh quay ≤ 3 phút & checklist nộp bài |

## Chạy cục bộ

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở [http://localhost:3000](http://localhost:3000). Trang `/` chạy kịch bản mẫu ngay. Để dùng phân tích và ghép đôi thật, cấu hình dịch vụ bên dưới.

## Cấu hình dịch vụ cho bản web thử nghiệm

1. Chọn một dự án Supabase dùng riêng cho dữ liệu mẫu. Trong SQL Editor, chạy [bootstrap.sql](supabase/bootstrap.sql) nếu cần khởi tạo bảng, rồi chạy [migration phiên gia đình](supabase/migrations/202612020001_family_trials.sql). Migration bật RLS và chuyển quyền truy cập ba bảng sang máy chủ. Nó giữ các bản ghi hiện có. Hồ sơ demo đời trước cần tạo lại phiên bằng giao diện mới.
2. Sao chép [.env.example](.env.example) thành `.env.local` hoặc đặt các biến tương ứng trong môi trường hosting. `SUPABASE_URL` và `SUPABASE_SECRET_KEY` dùng trên server. Có thể dùng `SUPABASE_SERVICE_ROLE_KEY` nếu dự án thử nghiệm đang dùng khóa service role cũ. Khóa publishable dùng cho bản cũ không thay được khóa máy chủ.
3. Đặt `GEMINI_API_KEY` để thử AI thật. `SERPER_API_KEY` và `ELEVENLABS_API_KEY` bổ sung tìm kiếm và giọng đọc. Khi bật giọng đọc, `ELEVENLABS_VOICE_ID` là tùy chọn. Khởi động lại dev server hoặc triển khai lại để áp dụng biến.
4. Với hai điện thoại, mở bản HTTPS trên cả hai. Với một máy tính, dùng hai hồ sơ trình duyệt hoặc một cửa sổ thường và một cửa sổ riêng để có hai phiên độc lập. Chỉ nhập dữ liệu mẫu trong quá trình kiểm thử.

## Cách hoạt động

- Phiên thử hết hạn sau 24 giờ. Link mời dùng một lần trong tối đa 10 phút. Bố/Mẹ có thể thu hồi link hoặc ngắt kết nối. Lần ghép đôi mới có danh sách cảnh báo riêng.
- Nghiêm ngặt là mặc định. Cơ bản cho phép xem tiếp nội dung nghi vấn sau khi đọc cảnh báo. Mức nguy hiểm cao luôn bị chặn. Người đồng hành chỉ có thể xác nhận an toàn cho đúng yêu cầu mức nghi vấn.
- Kết quả mức thấp không được gửi cho người đồng hành. Cảnh báo URL chỉ hiển thị tên miền. Khi Bố/Mẹ chủ động gửi nhờ kiểm tra văn bản hoặc ảnh/QR, người đồng hành chỉ thấy đoạn trích ngắn hoặc mô tả tóm tắt, không lưu ảnh gốc. Bố/Mẹ có thêm luồng kiểm tra ảnh/mã QR, cảnh báo nhanh cuộc gọi lạ và xem lại phản hồi gần đây ngay trên `/elder`.
- Dịch vụ phân tích và giọng đọc dùng đầu vào của thao tác được yêu cầu; các câu hướng dẫn và cảnh báo cố định dùng sẵn tệp âm thanh tĩnh trong `public/audio/`.

## Kiểm thử và mốc đóng gói

```powershell
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

Để kiểm thử API, trỏ `FAMILY_TEST_URL` vào bản web chạy với cơ sở dữ liệu thử nghiệm rồi chạy `node tests/family-session-smoke.mjs`. Bài kiểm thử tạo hai hồ sơ mẫu với các vai và cảnh báo riêng.

Xem [hướng dẫn nghiệm thu web](docs/huong_dan_chay.md) để thử trên hai thiết bị. Sau khi luồng này đạt, dùng phiên bản web đã chốt để [đóng gói Android](docs/HUONG_DAN_DONG_GOI_APK.md).

## Khai báo tài sản, thư viện và công cụ AI

- **Tài sản đồ họa, âm thanh & phông chữ:** Logo, icon và ảnh màn hình chờ của Chạm An Tâm trong `public/logo.png`, `src/app/icon.png`, `src/app/apple-icon.png`, `android/app/src/main/res/drawable-nodpi/cham_an_tam.png`, biểu tượng SVG nội tuyến trong `public/offline.html`; bộ 4 ảnh minh họa nhân vật người lớn tuổi theo trạng thái trong `public/illustrations/*.jpg`; 4 ảnh/mã QR mẫu phục vụ trình diễn tại `public/demo-qr/*.png`; 21 tệp âm thanh tĩnh trong `public/audio/*.mp3` xuất sẵn qua ElevenLabs; phông chữ mã nguồn mở **Be Vietnam Pro** theo giấy phép SIL OFL 1.1 tại [OFL.txt](src/app/fonts/OFL.txt).
- **Thư viện chính:** `next` (16.4.6), `react` & `react-dom` (19.3.0), `tailwindcss` (4.3.3), `framer-motion` (^14.14.0), `lucide-react` (^1.79.0), `jsqr` (^1.4.0), `@supabase/supabase-js` (^2.119.2), `@google/genai` (^3.6.1), `@capacitor/core` & `@capacitor/android` (8.6.3), cùng các gói AndroidX (`appcompat`, `core-splashscreen`, `webkit`).
- **Dịch vụ & công cụ AI:** Phân tích rủi ro ngữ cảnh tiếng Việt (URL, tin nhắn, SĐT/STK, ảnh chụp & QR đa phương thức) dùng **Google Gemini API** (`gemini-3.5-flash-lite`, dự phòng `gemini-3.1-flash-lite`); giọng đọc dùng **ElevenLabs TTS** (`eleven_flash_v2_5`); tìm kiếm trực tuyến dùng **Serper.dev**; 4 hình minh họa trợ lý người lớn tuổi được tạo bằng AI tạo ảnh và chỉnh chuẩn kích thước trong workspace; quá trình lập trình, rà soát và kiểm thử tự động có sử dụng trợ lý lập trình AI hỗ trợ trong workspace.

## Điểm mạnh, Hạn chế & Hướng phát triển

### Điểm mạnh nổi bật
- **Không rào cản đăng nhập (Zero-Friction):** Bố/Mẹ và Con không cần tạo tài khoản hay nhớ mật khẩu; ghép đôi qua link mời 1 lần (10 phút) và cookie `HttpOnly` trên máy chủ.
- **Nhân văn & Giữ thể diện gia đình:** Khi phát hiện rủi ro, app dùng tranh minh họa nhẹ nhàng và giọng nói tiếng Việt trấn an Bố/Mẹ thay vì hù dọa kỹ thuật, đồng thời gợi ý cho Con cách hỏi thăm khéo léo.
- **Privacy by Design:** Link sạch (`LOW`) tự mở sang trình duyệt ngoài và không gửi lịch sử về máy Con; nội dung nghi vấn (`MEDIUM`) chỉ gửi khi Bố/Mẹ chủ động bấm nhờ xem giúp.
- **Phòng vệ đa tầng & An toàn kỹ thuật:** Chặn `.apk`/Brand Impersonation/Punycode `<10ms` ở Lớp 1, giải mã QR cục bộ (`jsQR` + quiet-zone 32px), lọc Redirect-SSRF, ký biên nhận HMAC-SHA256, chống trùng cảnh báo (Idempotency) và khóa RLS trên PostgreSQL.

### Hạn chế hiện tại
- Cơ chế *Trình duyệt mặc định* trên Android chỉ chặn link mở từ Zalo, SMS hoặc app ngoài; các link bấm nội bộ bên trong app Chrome đang mở sẵn chưa đi qua Intent hệ điều hành.
- **Chưa đóng gói bản iOS native (`.ipa`) & chưa kiểm chứng sâu trên thiết bị vật lý:** Người dùng iPhone hiện truy cập qua trình duyệt Safari (`/elder`), nên chưa chặn được liên kết mặc định ở mức hệ điều hành iOS; dự án cũng mới kiểm thử giao diện di động qua trình duyệt mô phỏng và JUnit/APK build, cần test thực địa thêm trên máy Android/iPhone thật.
- Giao diện `/companion` web cập nhật theo chu kỳ khi tab đang mở (`polling`), chưa đánh thức màn hình bằng Push Notification khi người thân đóng hẳn trình duyệt.
- Bộ giới hạn tần suất (`rate-limit`) đang lưu trên RAM serverless và một số tính năng phụ thuộc hạn mức gói miễn phí (ElevenLabs `10.000` ký tự/tháng, Supabase Free tự tạm ngủ sau 7 ngày không hoạt động).

### Hướng phát triển tiếp theo
- Đưa giao diện `/companion` lên **MoMo Mini App** kèm hệ thống thông báo đẩy chính chủ (**MoMo Notification / Firebase FCM / APNs**).
- **Mở rộng nền tảng iOS native:** Đóng gói ứng dụng iOS qua **Capacitor iOS**, bổ sung **Share Extension** (chia sẻ 1 chạm từ Zalo/Tin nhắn), **Safari Web Extension** (chặn link rủi ro trực tiếp trên Safari) và **CallKit / Call Directory Extension** để cảnh báo số điện thoại nghi vấn lừa đảo trên iPhone.
- Bổ sung **Android Accessibility Service** hoặc **Local VPN / Private DNS** để bảo vệ liên kết ở tầng hệ thống kể cả khi lướt trực tiếp bên trong Chrome.
- Kết nối kho dữ liệu cảnh báo lừa đảo cộng đồng và cơ quan chức năng (NCSC / ngân hàng) cùng bộ đếm lưu lượng chia sẻ qua Redis/Upstash.
