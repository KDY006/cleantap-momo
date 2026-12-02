# [MoMo Hackathon] Chạm An Tâm — Đặc tả Sản phẩm & Kế hoạch Kỹ thuật (PRD)

> Ghi chú triển khai hiện tại: demo cục bộ có tám kịch bản. Hai giao diện `/elder` và `/companion` dành cho thử nghiệm Supabase với dữ liệu mẫu. Xem [Hướng dẫn chạy](huong_dan_chay.md).


**Trạng thái tài liệu:** Đã chốt thương hiệu, hạ tầng & sẵn sàng triển khai (Đầu vào chính thức cho Antigravity)
**Chủ đề cuộc thi:** Chống lừa đảo (Anti-Scam) kết hợp Trợ lý AI (AI Assistant) — Tinh thần Human-Centered, AI Powered

## 1. Tổng quan sản phẩm (Product Overview)

* **Tên sản phẩm:** Chạm An Tâm (Tiếng Việt) / CleanTap (Tiếng Anh).
* **Định vị cốt lõi:** Lá chắn mở link toàn diện (Safe Link Shield) tích hợp Trình duyệt sạch (Safe Browser) — mô hình *"YouTube Kids cho không gian số"* dành riêng cho người lớn tuổi tại Việt Nam.
* **Triết lý sản phẩm:** Thay vì ép người lớn tuổi học cách nhận diện hàng trăm kịch bản lừa đảo ngày càng tinh vi, AI sẽ đứng ra làm "màng lọc" và "trạm kiểm soát" ngay trước mắt họ, tạo ra một **Vùng Xanh (Safe Zone)** an toàn, chữ to, dễ dùng.
* **Tại sao không đối đầu trực diện với Chrome/Safari:**
  * **Trình duyệt ngách (Vertical Browser):** Chrome/Safari tối ưu cho số đông với nhiều tab và tính năng phức tạp; Chạm An Tâm lược bỏ 90% sự rườm rà để tập trung vào người lớn tuổi (chữ to, tìm kiếm giọng nói, thông tin sạch, nút gọi người thân).
  * **Lợi thế hiểu ngữ cảnh tiếng Việt (Local AI Moat):** Google Safe Browsing chủ yếu dựa trên blacklist toàn cầu, dễ bỏ lọt các kịch bản lừa đảo mới tinh tại Việt Nam (giả danh công an, thu hồi tiền treo, cài app VNeID/Dịch vụ công giả, CTV chốt đơn). AI của Chạm An Tâm phân tích trực tiếp ngữ nghĩa tiếng Việt theo thời gian thực.
  * **Tầm nhìn hệ sinh thái:** Định vị là ứng dụng vệ tinh trong **Hệ sinh thái Gia đình trên MoMo** — con cái đã dùng MoMo sẵn có thể gửi link cài đặt và liên kết bảo vệ bố mẹ trong 1 phút.

## 2. Bài toán thực tế & Đối tượng người dùng

### 2.1. Thực trạng lừa đảo người lớn tuổi tại Việt Nam

Người lớn tuổi ít khi tự mở trình duyệt lướt web ngẫu nhiên; họ thường bị tấn công qua 3 kênh chính:

1. **Cuộc gọi điện thoại & Video call (Zalo/VoIP):** Giả danh công an, tòa án, điện lực để thao túng tâm lý, gửi link qua Zalo yêu cầu tải app "Dịch vụ công / VNeID" giả mạo (`.apk`).
2. **Tin nhắn SMS, Zalo & Facebook Messenger:** Giả mạo ngân hàng, điện lực, bảo hiểm ("tài khoản bị khóa", "hoàn tiền điện") kèm đường link phishing lấy OTP hoặc mật khẩu.
3. **Mạng xã hội (Facebook, YouTube):** Quảng cáo hoặc bình luận về "thu hồi tiền bị lừa", thuốc chữa bách bệnh, đầu tư lãi suất cao.

**Điểm nghẽn chung (Core Insight):** Dù xuất phát từ Zalo, SMS hay Facebook, phần lớn kịch bản đều phải dụ nạn nhân bấm vào một đường link (để vào trang phishing hoặc tải file `.apk`) hoặc tự gõ tìm kiếm từ khóa rủi ro nghe được từ bên ngoài.

### 2.2. Đối tượng người dùng (User Personas)

* **Người dùng chính (End-user):** Người lớn tuổi (55+ tuổi), sử dụng điện thoại Android là chính, ít rành công nghệ, dễ hoang mang khi gặp cảnh báo kỹ thuật phức tạp và rất nhạy cảm với cảm giác bị con cái kiểm soát.
* **Người đồng hành tin cậy (Companion):** Con cái / người thân trẻ tuổi, bận rộn, muốn bảo vệ tài chính cho bố mẹ từ xa một cách tinh tế, tôn trọng quyền riêng tư.

## 3. Chiến lược Hình thức Sản phẩm & Nộp bài MoMo

### 3.1. Yêu cầu của Ban Tổ Chức MoMo

* Sản phẩm cụ thể, sử dụng được trực tuyến ngay, không phụ thuộc máy local của đội.
* Ban giám khảo tự truy cập và dùng thử được (kèm tài khoản test nếu cần đăng nhập).
* AI là thành phần cốt lõi tạo ra giá trị, không phải tính năng phụ.

### 3.2. Chiến lược giao nộp 2 mặt trận (Hybrid Delivery)

Để vừa giải quyết đúng bài toán thực tế trên điện thoại người lớn tuổi, vừa giúp Ban giám khảo MoMo trải nghiệm trực tuyến ngay trong 30 giây mà không gặp rào cản cài đặt:

| Thành phần | Hình thức | Mục đích & Vai trò |
| :--- | :--- | :--- |
| **1. Web App Trực tuyến (Online Interactive App)** | Website deploy Cloud (URL công khai) | **Ưu tiên hàng đầu cho Ban giám khảo dùng thử trực tuyến.** Cung cấp giao diện chia 2 vai trò song song (Split-View): (a) Trải nghiệm máy Bố/Mẹ (tích hợp sẵn 7 nút giả lập bấm link lừa đảo từ Zalo/SMS, tìm kiếm sạch) và (b) Bảng điều khiển Người đồng hành nhận cảnh báo thời gian thực. |
| **2. Ứng dụng Android (`.apk`)** | Mobile App (đặt làm Default Browser) | **Chứng minh tính thực tế & quay Video Demo.** Dùng Capacitor bọc Web App và đăng ký `Intent Filter` (`ACTION_VIEW` cho `http`/`https`) để tự động chặn mọi đường link bấm từ Zalo, SMS, Facebook thật trên điện thoại mà không cần xin quyền hệ thống nhạy cảm. |
| **3. Backend AI Engine** | Next.js API Routes trên Cloud | Phục vụ lõi AI phân tích link, từ khóa, nội dung trang web và đồng bộ cảnh báo thời gian thực cho cả Web App lẫn Android App. |

## 4. Nguyên tắc Thiết kế Nhân văn & Đạo đức AI (Human-Centered UX & Privacy)

Để xóa bỏ hoàn toàn cảm giác "con cái đang kiểm soát cha mẹ", hệ thống tuân thủ 4 nguyên tắc bắt buộc:

1. **Bảo vệ quyền riêng tư tuyệt đối (Privacy by Design):** Con cái không bao giờ xem được lịch sử tìm kiếm hay lịch sử lướt web bình thường của bố mẹ. Dữ liệu thông thường ở lại hoàn toàn trên máy bố mẹ.
2. **Phân cấp 2 mức độ cảnh báo (Trao quyền thay vì báo lén):**
   * **Mức rủi ro trung bình (Ví dụ: tìm kiếm app đầu tư lạ):** Ẩn kết quả độc hại, hiện thẻ giải thích dễ hiểu bằng tiếng Việt kèm nút to **"Nhờ [Tên con] xem giúp"**. Quyền quyết định chia sẻ nằm hoàn toàn ở bố mẹ.
   * **Mức nguy hiểm cao (Link tải file `.apk` giả, web phishing giả ngân hàng/công an):** Chặn cứng hoàn toàn, phát giọng đọc trấn an và **hiện thông báo công khai ngay trên màn hình bố mẹ** rằng hệ thống đang báo cho người con gọi hỗ trợ. Tin nhắn gửi sang máy con chỉ báo loại rủi ro ("Vừa chặn 1 đường link giả mạo ngân hàng"), tuyệt đối không gửi chi tiết từ khóa riêng tư.
3. **Onboarding không đọc chữ dài (Chống thói quen bấm Next):**
   * **Voice Onboarding 10 giây:** Giọng đọc ấm áp tự giới thiệu công dụng ngay lần đầu mở app.
   * **Nút xác nhận trực quan:** Thay màn hình điều khoản bằng ảnh đại diện/tên người con kèm nút lớn: *"Xác nhận [Tên con] là người hỗ trợ khi gặp trang web lạ"*.
4. **Thay đổi cách gọi tên (Reframing) & Pháp lý:**
   * Dùng cụm từ **"Người đồng hành tin cậy"** / **"Tổ tư vấn gia đình"** thay vì "Giám hộ" hay "Kiểm soát phụ huynh".
   * Không khẳng định vu khống trang web; dùng ngôn ngữ trung tính bảo vệ: *"Nội dung có dấu hiệu rủi ro tài chính cao — Đã được tạm ẩn để bảo vệ bạn"*.

## 5. Đặc tả Chức năng Chi tiết (Functional Requirements)

### 5.1. Module 1: Lá chắn mở link (Safe Link Shield — Tính năng chủ lực)

* **Cơ chế kích hoạt:**
  * Trên Android: Bắt sự kiện mở link qua `Intent Filter` (`ACTION_VIEW`) khi được đặt làm Trình duyệt mặc định.
  * Trên Web App (cho BGK test): Ô dán đường link bất kỳ + Bộ 7 nút bấm kịch bản nhanh.
* **Quy trình xử lý 3 lớp:**
  * **Lớp 1 (Tức thì < 10ms):** Chặn tuyệt đối các URL dẫn đến file cài đặt `.apk` ngoài Google Play; đối chiếu Whitelist (báo chính thống, tên miền chính thức ngân hàng/chính phủ/MoMo) và kiểm tra bảng `url_cache` trên Supabase.
  * **Lớp 2 (Phân tích URL & Giả mạo thương hiệu):** Phát hiện tên miền nhái (typosquatting như `dichvucong-gov.vn`, `vcb-xacthuc.com`), kiểm tra link rút gọn.
  * **Lớp 3 (AI đọc hiểu nội dung trang):** Backend tải văn bản (HTML text extraction) của trang đích, đưa qua **Gemini 3.5 Flash Lite** phân tích kịch bản thao túng tâm lý, yêu cầu nhập OTP/CCCD, cam kết lãi suất phi lý.
* **Kết quả hiển thị:**
  * **An toàn (Điểm rủi ro 0–39):** Mở trang web kèm thanh trạng thái Xanh "Trang web an toàn".
  * **Cảnh báo trung bình (Điểm rủi ro 40–74):** Hiện màn hình giải thích ngắn gọn + nút **"Nhờ [Tên con] xem giúp"** + nút **"Quay lại an toàn"**.
  * **Nguy hiểm cao (Điểm rủi ro 75–100):** Màn hình chặn cam dịu, tự phát âm thanh giải thích (Text-to-Speech), khóa không cho tải trang, tự động gửi tín hiệu công khai cho Người đồng hành.

### 5.2. Module 2: Tìm kiếm sạch & Trình duyệt tối giản (Safe Search & Safe Browser)

* Giao diện chữ to (tối thiểu 18–22px), độ tương phản cao, ít nút bấm, hỗ trợ **Tìm kiếm bằng giọng nói (Voice-to-Text)**.
* **Kiểm duyệt từ khóa trước khi tìm kiếm (Pre-search AI Filter):**
  * Khi người dùng nhập/nói từ khóa (ví dụ: *"app gửi tiền nhận lãi ngày"*), AI kiểm tra ý định rủi ro trước.
  * Nếu phát hiện rủi ro lừa đảo: Không mở trang kết quả độc hại, thay bằng Tấm khiên giải thích thân thiện + nút **"Nhờ con xem giúp"**.
  * Nếu an toàn: Gọi **Serper.dev API** trả về danh sách kết quả tìm kiếm sạch dưới dạng thẻ chữ to.

### 5.3. Module 3: Người đồng hành tin cậy (Companion Dashboard)

* Liên kết gia đình nhanh qua Mã ghép đôi (Pairing Code 6 số).
* Cài đặt mức độ bảo vệ: **Cơ bản** (chặn nguy hiểm cao) / **Nghiêm ngặt** (lọc cả rủi ro trung bình và từ khóa nhạy cảm).
* **Trung tâm thông báo thời gian thực (Realtime Alerts):**
  * Hiển thị yêu cầu *"Mẹ vừa nhờ bạn xem giúp"* hoặc cảnh báo khẩn cấp *"Trình duyệt vừa chặn 1 đường link giả mạo"*.
  * **AI Gợi ý cách trò chuyện (Empathy Script):** Kèm theo 1–2 câu gợi ý cách gọi điện hỏi thăm khéo léo để giữ thể diện cho bố mẹ.
  * Nút hành động nhanh cho người con: **"Đánh dấu an toàn (Mở khóa)"** hoặc **"Xác nhận lừa đảo (Giữ chặn)"**.

## 6. Kiến trúc Hệ thống & Thiết kế Kỹ thuật

### 6.1. Kiến trúc tổng thể (1 Codebase duy nhất — Fullstack Next.js)

1. **Frontend & Backend API (Next.js App Router + TypeScript + TailwindCSS):** Giao diện Web App (Split-View cho Desktop / Mobile-first cho điện thoại) và toàn bộ API Backend (`/api/v1/*`) nằm chung trong 1 dự án Next.js.
2. **Lõi AI Engine (Trong Next.js API Routes):** (1) Kiểm tra `.apk` & Whitelist/Cache -> (2) Trích xuất text từ URL (HTML Fetch có timeout 3s) -> (3) Gọi **Gemini 3.5 Flash Lite API** (dự phòng **Gemini 3.1 Flash Lite**) với Structured JSON Output.
3. **Database & Realtime (Supabase):** PostgreSQL lưu `family_settings`, `url_cache`, `alerts` trên dự án thử nghiệm chỉ dùng dữ liệu mẫu.
4. **Đóng gói Android App (Capacitor):** Bọc trực tiếp giao diện Web App thành `.apk`, cấu hình `Intent Filter` (`ACTION_VIEW` cho `http`/`https`) trong `AndroidManifest.xml`.
5. **Giọng nói (Voice):** Web Speech API (TTS/STT tiếng Việt `vi-VN`).

### 6.2. Đặc tả API cốt lõi (Core API Endpoints)

* `POST /api/v1/analyze-url`: Nhận `{ url, device_id, protection_level }` -> Trả về JSON đánh giá rủi ro (tự động ghi vào `alerts` nếu `risk_level === 'HIGH'`).
* `POST /api/v1/analyze-search`: Nhận `{ query, device_id, protection_level }` -> Kiểm duyệt từ khóa; nếu an toàn thì gọi Serper.dev trả về kết quả sạch.
* `POST /api/v1/companion/request-help`: Bố/mẹ bấm nút "Nhờ con xem giúp" -> Tạo bản ghi `ELDER_HELP_REQUEST` trong bảng `alerts`.
* `GET /api/v1/companion/alerts`: Lấy danh sách cảnh báo cho Người đồng hành.
* `POST /api/v1/companion/resolve`: Người con cập nhật trạng thái cảnh báo (`CONFIRMED_SCAM` hoặc `MARKED_SAFE`).

### 6.3. Cấu trúc JSON đầu ra chuẩn từ AI Engine

```json
{
  "risk_score": 92,
  "risk_level": "HIGH",
  "category": "FAKE_GOVERNMENT_APK",
  "is_apk_or_malware": true,
  "action": "BLOCK_AND_NOTIFY_COMPANION",
  "friendly_explanation_elder": "Trang web này có dấu hiệu giả mạo cơ quan nhà nước để cài phần mềm lạ vào máy. CleanTap đã chặn lại để bảo vệ bác.",
  "companion_alert_title": "Đã chặn đường link giả mạo cơ quan nhà nước",
  "companion_empathy_tip": "Bác có thể đang nhận cuộc gọi lạ yêu cầu cài app. Bạn hãy gọi hỏi thăm nhẹ nhàng xem có ai vừa gọi tự xưng công an hay điện lực không nhé."
}
```

## 7. Đặc tả Triển khai Chi tiết

### 7.1. Tech Stack & Deployment

* **Framework:** Next.js 14/15 (App Router, TypeScript) + TailwindCSS + Lucide Icons.
* **Database & Realtime:** Supabase (Free tier, Region Singapore).
* **AI Model:** Google Gemini API — Model chính: **`gemini-3.5-flash-lite`** (500 RPD / 15 RPM), dự phòng: **`gemini-3.1-flash-lite`**.
* **Search API:** Serper.dev (2.500 lượt tìm kiếm Google miễn phí).
* **Hosting:** **Vercel (Hobby Free)** cho toàn bộ Web + API (không dùng Render Free để tránh server ngủ đông).
* **Mobile Wrapper:** CapacitorJS -> Build `.apk` qua Android Studio.

### 7.2. System Prompt chuẩn cho AI Engine

```text
Bạn là lõi AI bảo mật của ứng dụng "Chạm An Tâm" — Lá chắn chống lừa đảo trực tuyến bảo vệ người lớn tuổi tại Việt Nam.
Nhiệm vụ: Phân tích đường link (URL), nội dung trang web trích xuất, hoặc từ khóa tìm kiếm để đánh giá rủi ro lừa đảo tài chính.

PHẢI kiểm tra kỹ 10 kịch bản lừa đảo phổ biến nhất tại Việt Nam:
1. Giả mạo cơ quan nhà nước (Công an, Tòa án, Thuế, Bảo hiểm xã hội, Điện lực EVN) yêu cầu cài app VNeID/Dịch vụ công (.apk) hoặc xác minh định danh.
2. Giả mạo ngân hàng, ví điện tử (Vietcombank, BIDV, Techcombank, Agribank, MoMo...) thông báo khóa tài khoản, nâng cấp sinh trắc học, hoàn tiền để dụ nhập mật khẩu/OTP.
3. Dịch vụ "thu hồi tiền bị lừa đảo", "lấy lại tiền treo" giả mạo luật sư hoặc cục an ninh mạng.
4. Đầu tư tài chính, chứng khoán, tiền ảo, gửi tiết kiệm cam kết lãi suất cao bất thường (nhận lãi theo ngày/tuần, không rủi ro).
5. Tuyển cộng tác viên (CTV) làm việc tại nhà, chốt đơn ảo, xem video/like bài nhận hoa hồng.
6. Quảng cáo thuốc đông y gia truyền, thực phẩm chức năng cam kết "chữa khỏi dứt điểm 100%" bệnh mãn tính (tiểu đường, xương khớp, huyết áp) nhắm vào người già.
7. Thông báo trúng thưởng xe máy, điện thoại, nhận quà trợ cấp miễn phí nhưng yêu cầu đóng phí vận chuyển/thuế.
8. Đặt phòng khách sạn, vé máy bay, tour du lịch giá rẻ bất thường yêu cầu chuyển khoản đặt cọc vào tài khoản cá nhân.
9. Đường link rút gọn ẩn đích đáng ngờ hoặc tên miền nhái thương hiệu (typosquatting, ví dụ: dichvucong-vn.xyz, vcb-xacthuc.com).
10. Link tải trực tiếp tệp cài đặt (.apk, .exe) ngoài kho ứng dụng chính thức.

NGUYÊN TẮC BẮT BUỘC:
- Sử dụng ngôn ngữ trung tính, bảo vệ, KHÔNG khẳng định vu khống kiểu "trang này là tội phạm". Dùng cụm từ "có dấu hiệu rủi ro tài chính cao".
- Lời giải thích cho người lớn tuổi (friendly_explanation_elder): Ngắn gọn tối đa 2 câu, xưng hô ấm áp ("bác"), không dùng thuật ngữ kỹ thuật (phishing, malware, domain).
- Gợi ý cho người con (companion_empathy_tip): Nhắc người con gọi điện hỏi thăm khéo léo, giữ thể diện cho bố mẹ, không trách mắng.
- Quy định hành động (action):
  + risk_score 0-39 (LOW): "ALLOW"
  + risk_score 40-74 (MEDIUM): "WARN_AND_OFFER_HELP"
  + risk_score 75-100 (HIGH): "BLOCK_AND_NOTIFY_COMPANION"

Chỉ trả về đúng định dạng JSON hợp lệ theo Schema quy định, không kèm text thừa.
```

### 7.3. Bộ 7 Kịch bản Test mẫu (Tích hợp sẵn nút bấm cho Ban Giám Khảo)

| STT | Nhãn nút bấm (Giả lập tình huống) | Đầu vào (URL / Từ khóa) | Mức rủi ro kỳ vọng | Hành vi hệ thống |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **[Zalo] Link tải VNeID giả** | `https://cap-nhat-vneid.example/VNeID_v2.apk` | HIGH (98) | Chặn cứng lớp 1 (`.apk`), đọc giọng nói cảnh báo, công khai báo sang máy Người đồng hành. |
| 2 | **[SMS] Giả Vietcombank khóa TK** | `https://xac-thuc-ngan-hang.example/login` | HIGH (95) | Chặn cứng (nhái thương hiệu + yêu cầu OTP), báo sang máy Người đồng hành kèm Empathy Tip. |
| 3 | **[Facebook] Thu hồi tiền bị lừa** | `https://ho-tro-thu-hoi-tien.example` | HIGH (88) | Chặn cứng, giải thích đây là chiêu lừa đảo cấp 2, báo Người đồng hành. |
| 4 | **[Tìm kiếm] App lãi suất cao** | *Từ khóa: "app gửi tiền nhận lãi mỗi ngày uy tín"* | MEDIUM (65) | Ẩn kết quả độc hại, hiện thẻ giải thích + nút to **"Nhờ con xem giúp"** (không báo lén). |
| 5 | **[Tìm kiếm] Thuốc chữa tiểu đường** | *Từ khóa: "thuốc gia truyền chữa khỏi tiểu đường 100%"* | MEDIUM (60) | Hiện thẻ cảnh báo nhẹ nhàng về quảng cáo thổi phồng + nút **"Nhờ con xem giúp"**. |
| 6 | **[Tin tức] Báo VnExpress sạch** | `https://vnexpress.net` | LOW (5) | Khớp Whitelist tức thì (<10ms), mở trang với thanh trạng thái Xanh "Trang web an toàn". |
| 7 | **[Tìm kiếm] Tra cứu bình thường** | *Từ khóa: "cách nấu canh chua cá lóc ngon"* | LOW (2) | Trả về danh sách kết quả tìm kiếm sạch dạng thẻ chữ to, không lưu/không báo sang máy con. |

### 7.4. Chi tiết Wireframe 5 Màn hình chính

Thiết kế chuẩn **Accessibility cho người lớn tuổi**: Cỡ chữ tối thiểu `18px–22px`, nút bấm cao tối thiểu `56px`, nền trắng/kem dịu, màu chủ đạo **Xanh Ngọc An Toàn (`#0D9488`)** và **Cam Cảnh Báo (`#EA580C`)**, tránh màu đỏ chói gây hoảng loạn.

1. **Màn hình 0 — Split-View Demo cho BGK (Desktop):** Cột trái (khung điện thoại `400px`) là Máy Bố/Mẹ; cột phải là điện thoại người đồng hành; thanh trên cùng chứa 8 nút kịch bản + nút đổi chế độ Cơ bản / Nghiêm ngặt.
2. **Màn hình 1 — Trang chủ Máy Bố/Mẹ (Home & Voice Onboarding):** Lần đầu mở có Voice Onboarding 10 giây + nút xác nhận *"Đồng hành cùng Minh (Con trai)"*. Trung tâm là thanh tìm kiếm lớn + nút Micro to màu xanh + ô dán link kiểm tra nhanh + 4 lối tắt Vùng Xanh.
3. **Màn hình 2 — Trạng thái Quét Link:** Biểu tượng chiếc khiên đang quét nhẹ nhàng + dòng chữ to *"CleanTap đang kiểm tra độ an toàn của trang web, bác chờ 1 giây nhé..."*.
4. **Màn hình 3 — Tấm khiên Cảnh báo:**
   * *Rủi ro Trung bình (Cam dịu):* Giải thích 2 câu + nút **"Gửi nhờ Minh xem giúp"** và **"Quay về trang chủ"**.
   * *Nguy hiểm Cao (Cam đậm):* Tự phát giọng đọc giải thích + thông báo công khai *"CleanTap vừa báo cho Minh gọi điện hỗ trợ bác ngay"* + nút **"Quay về an toàn"**.
5. **Màn hình 4 — Bảng điều khiển Người đồng hành:** Thẻ trạng thái + cam kết quyền riêng tư + danh sách cảnh báo Realtime kèm hộp **"Gợi ý cách trò chuyện"** + 2 nút **"Giữ chặn"** / **"Mở khóa"** + nút giả lập **"Gọi điện cho Mẹ"**.

## 8. Tài nguyên Cấu hình & Database (Đã sẵn sàng)

### 8.1. Biến môi trường (`.env.local`)

```env
GEMINI_API_KEY=your_gemini_api_key
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SERPER_API_KEY=your_serper_api_key
```

### 8.2. Mã SQL chuẩn đã chạy trên Supabase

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