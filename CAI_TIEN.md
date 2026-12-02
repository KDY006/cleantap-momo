# GHI CHÚ PHÂN TÍCH & ĐỀ XUẤT CẢI TIẾN TIẾP THEO (`CAI_TIEN.md`)

> Bản triển khai hiện tại chọn phương án hai điện thoại (3A) và tên Chạm An Tâm (2A). Phiên trình diễn ở `/` dùng dữ liệu mẫu, còn `/elder` và `/companion` dành cho thử nghiệm hai thiết bị. Xem [hướng dẫn chạy và kiểm tra](huong_dan_chay.md).

> **Trạng thái:** Tài liệu đề xuất trước khi triển khai. Ghi chú bên dưới phản ánh hiện trạng tại thời điểm phân tích.
>
> **Ngày ghi chú:** 28/11/2026  
> **Mục tiêu:** Làm rõ 3 vấn đề cốt lõi giúp sản phẩm thuyết phục tuyệt đối Ban Giám Khảo MoMo cả về **cảm xúc thương hiệu**, **tính dễ hiểu trong 10 giây đầu tiên** và **hình dung thực tế khi vận hành ngoài đời**.

---

## Tổng quan Đánh giá Nhanh 3 Ý tưởng

| STT | Ý tưởng của bạn | Đánh giá mức độ xác đáng | Tác động tới điểm chấm thi MoMo | Độ phức tạp triển khai |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Làm rõ chế độ Cơ bản vs. Nghiêm ngặt trong phần Demo** | **Rất chính xác (9/10)** — Hiện tại người dùng bấm chuyển qua lại nhưng không thấy giải thích sự khác biệt, và logic ở luồng URL trung bình đang chưa tách biệt rõ. | Giúp Giám khảo hiểu ngay tính năng cá nhân hóa theo độ tuổi/mức độ minh mẫn của từng phụ huynh. | Thấp – Trung bình |
| **2** | **Đổi tên dự án sang "Chạm An Tâm"** | **Xuất sắc (9.5/10)** — Đổi từ góc nhìn kỹ thuật (*"Sạch" = diệt rác/virus*) sang giá trị cảm xúc gia đình (*"An Tâm"*), cực hợp chất thương hiệu Ví MoMo và giọng đọc AI. | Tăng mạnh thiện cảm *Human-Centered*, dễ nhớ, ấm áp và không gợi liên tưởng đến các app dọn rác Android. | Thấp (nhưng cần lưu ý dọn cache DB) |
| **3** | **Định hình lại rõ ràng giao diện của Người con** | **Điểm nghẽn quan trọng nhất (10/10)** — Hiện tại cột phải giống một *trang Web Admin xử lý 22 ticket tồn đọng* hơn là ứng dụng thực tế trên điện thoại của người con. | Quyết định việc Giám khảo có "nhìn thấy" ngay một **MoMo Mini App** thực thụ sẵn sàng tích hợp vào siêu ứng dụng MoMo hay không. | Trung bình |

---

## Ý TƯỞNG 1: Làm rõ Chế độ "Cơ bản" và "Nghiêm ngặt" là gì trong phần Demo

### 1.1. Phân tích hiện trạng (Vấn đề trong UI & Code hiện tại)
Qua đối chiếu ảnh chụp màn hình và mã nguồn thực tế tại [CompanionDashboard.tsx](file:///f:/VibeCode/CleanTap_MOMO/src/components/companion/CompanionDashboard.tsx), [analyze-search/route.ts](file:///f:/VibeCode/CleanTap_MOMO/src/app/api/v1/analyze-search/route.ts) và [ElderPhoneView.tsx](file:///f:/VibeCode/CleanTap_MOMO/src/components/elder/ElderPhoneView.tsx), đang có **2 khoảng trống lớn**:

1. **Khoảng trống nhận thức trên giao diện (Zero Explanation):**
   - Trên thẻ trạng thái của Người đồng hành chỉ có cụm nút gạt `[ Cơ bản | Nghiêm ngặt ]` và dòng chữ *"Mẹ đang được bảo vệ — Nghiêm ngặt"*.
   - Khi Giám khảo bấm đổi qua lại giữa `Cơ bản` và `Nghiêm ngặt`, **không có bất kỳ dòng mô tả nào giải thích 2 chế độ này khác nhau ra sao**, cũng không gợi ý bấm kịch bản số mấy (số 4, 5) để thấy sự khác biệt.
   - Bên màn hình Máy Bố/Mẹ (cột trái), dòng trạng thái chỉ ghi cố định `"● Lá chắn đang bật"`, nên khi bấm gạt ở cột phải, mắt người xem nhìn sang cột trái **không thấy phản hồi thị giác tức thì** của sự đồng bộ Realtime.

2. **Khoảng trống hành vi trong mã nguồn (Chưa đồng nhất giữa Search và URL):**
   - Với **Nguy hiểm cao (`HIGH` — `.apk`, giả ngân hàng, giả VNeID, đòi OTP):** Cả 2 chế độ đều chặn cứng 100% và báo cho con → **Đúng**.
   - Với **An toàn (`LOW` — báo chính thống, tra cứu đời sống):** Cả 2 chế độ đều mở bình thường và giữ kín riêng tư → **Đúng**.
   - Với **Nghi vấn trung bình (`MEDIUM` — điểm 40–74, ví dụ Kịch bản 4 & 5):**
     - Ở luồng **Tìm kiếm (`SEARCH`)**: Chế độ `Nghiêm ngặt` ẩn toàn bộ kết quả tìm kiếm; chế độ `Cơ bản` hiện thêm nút *"Xem 6 kết quả (Chế độ Cơ bản)"* bên dưới lời cảnh báo.
     - **Tuy nhiên ở luồng Đường link (`URL` mức `MEDIUM`)**: Trong `renderMediumShield()` của `ElderPhoneView.tsx`, hiện cả `Cơ bản` lẫn `Nghiêm ngặt` đều khóa nút mở trang như nhau (chưa cho phép Bố/Mẹ tự bấm *"Đã hiểu rủi ro, vẫn mở trang"* khi ở chế độ `Cơ bản`).

### 1.2. Định nghĩa sản phẩm chuẩn hóa cho 2 chế độ (Gắn với 2 chân dung phụ huynh)

| Tiêu chí | Chế độ **Cơ bản** (*Tôn trọng tự chủ*) | Chế độ **Nghiêm ngặt** (*Bảo vệ tối đa — Mặc định*) |
| :--- | :--- | :--- |
| **Phù hợp với ai?** | Cô/Chú **55–65 tuổi**, còn nhanh nhạy công nghệ, không thích bị khóa chặn quá gắt khi đọc thông tin tham khảo. | Ông/Bà **trên 65 tuổi**, ít rành công nghệ, dễ tin lời quảng cáo thuốc gia truyền, đầu tư lãi cao hoặc quà tặng trúng thưởng. |
| **Gặp Nguy hiểm cao (`HIGH`)** | **Chặn cứng 100%** + Đọc cảnh báo + Báo ngay cho con. | **Chặn cứng 100%** + Đọc cảnh báo + Báo ngay cho con. |
| **Gặp Nghi vấn (`MEDIUM`)** | Hiện lời khuyên cảnh báo + nút *Nhờ con xem giúp*, nhưng **vẫn cho phép Bố/Mẹ tự bấm xem tiếp** (cả link lẫn kết quả tìm kiếm). | **Ẩn hoàn toàn kết quả / khóa nút mở tiếp**; chỉ mở khi Bố/Mẹ gửi nhờ và được Người con xác nhận an toàn (`MARKED_SAFE`). |
| **Gặp An toàn (`LOW`)** | Tự động mở nhanh, không báo cho con. | Tự động mở nhanh, không báo cho con. |

### 1.3. Đề xuất thiết kế khi triển khai sau
1. **Dải giải thích động 1 dòng ngay dưới công tắc chế độ (trên bảng Người con):**
   - Khi đang chọn **`Nghiêm ngặt`**: *"Đang bật Nghiêm ngặt: Chặn cứng link độc hại & tạm khóa nội dung đáng ngờ (Kịch bản 4, 5) chờ bạn duyệt."*
   - Khi đang chọn **`Cơ bản`**: *"Đang bật Cơ bản: Chặn cứng link độc hại; với nội dung đáng ngờ vừa phải, vẫn nhắc nhở nhưng để Mẹ tự quyết định xem tiếp."*
2. **Phản hồi Realtime thấy ngay bằng mắt bên Máy Bố/Mẹ:**
   - Cập nhật nhãn nhỏ dưới tên ứng dụng ở cột trái thành `"● Lá chắn đang bật (Nghiêm ngặt)"` hoặc `"● Lá chắn đang bật (Cơ bản)"` kèm hiệu ứng nháy sáng nhẹ 1 lần khi máy con vừa đổi chế độ.
3. **Đồng bộ hành vi `BASIC` cho cả URL mức `MEDIUM`:**
   - Ở chế độ `BASIC`, nếu gặp URL mức `MEDIUM`, hiện thêm nút phụ chữ nhỏ bên dưới cùng: *"Tôi đã đọc lưu ý, vẫn mở trang này"* để đúng nghĩa tự chủ.

---

## Ý TƯỞNG 2: Đổi tên dự án từ "Chạm Sạch" sang "Chạm An Tâm"

### 2.1. Nhận xét & Phản biện Thương hiệu

**Đánh giá: Đây là một quyết định nâng tầm sản phẩm rất đắt giá — NÊN LÀM.**

1. **Về tâm lý học người dùng (Tại sao "An Tâm" thắng tuyệt đối "Sạch"):**
   - **"Chạm Sạch"** gợi liên tưởng mạnh đến nhóm ứng dụng **tiện ích kỹ thuật dọn rác / diệt virus / tăng tốc RAM** trên Android (*Clean Master, Quét Rác Sạch...*). Đối với người lớn tuổi Việt Nam, nhóm app "quét sạch" thường gắn với ký ức bị hiện quảng cáo toàn màn hình làm đơ máy; còn với người trẻ, chữ *"Sạch"* nghe khô khan, thiên về vệ sinh dữ liệu hơn là sự gắn kết gia đình.
   - **"Chạm An Tâm"** bán **kết quả cảm xúc cuối cùng** chứ không bán công cụ kỹ thuật:
     - Với **Bố/Mẹ**: *"Mỗi lần chạm vào đường link trên điện thoại đều thấy **an tâm**, không còn nơm nớp sợ bấm nhầm mất lương hưu."*
     - Với **Con cái**: *"Đi làm xa vẫn **an tâm** vì bố mẹ ở nhà đã có người gác cổng tin cậy."*
2. **Về độ khớp với Hệ sinh thái MoMo:**
   - Ngôn ngữ đặt tên sản phẩm của MoMo luôn ưu tiên sự gần gũi, tích cực và bảo chứng niềm tin tiếng Việt. Một tính năng/Mini App mang tên **"Chạm An Tâm — Lá chắn gia đình trên MoMo"** nghe như một sản phẩm chính chủ của MoMo ngay từ giây đầu tiên thuyết trình!
3. **Về chất lượng Giọng đọc AI (ElevenLabs TTS):**
   - Cụm từ **"Chạm An Tâm"** có âm tiết mở (*An – Tâm*), không chứa âm xát đầu câu khó phát âm như chữ *"Sạch"*. Khi đọc trong câu *"Chạm An Tâm đã chặn ngay trang này để bảo vệ tài khoản của bác"*, ngữ điệu trầm ấm, trấn an tâm lý người già tốt hơn hẳn.

### 2.2. Đề xuất cặp tên Tiếng Việt – Tiếng Anh đồng bộ

Khi đổi sang **Chạm An Tâm**, bạn có 2 lựa chọn cho phần định danh phụ (tiếng Anh / kỹ thuật):

- **Lựa chọn 2A — Đổi tên thương hiệu hiển thị sang `Chạm An Tâm`, dùng phụ đề `SafeTouch` (hoặc bỏ hẳn phụ đề tiếng Anh trên UI), giữ nguyên mã nội bộ:**
  - Giao diện Bố/Mẹ: Chỉ hiện thuần Việt **"Chạm An Tâm"** (người già không cần chữ tiếng Anh cạnh bên).
  - Giao diện Demo / Tài liệu: **"Chạm An Tâm (SafeTouch — Powered by MoMo Family Shield)"**.
  - Giữ nguyên tên biến CSS nội bộ (`--cleantap-safe`), tên thư mục repo và khóa `localStorage` để **rủi ro lỗi kỹ thuật = 0%**. *(Khuyên dùng nhất!)*
- **Lựa chọn 2B — Đổi toàn bộ cả mã gói Capacitor (`vn.chamantam.elder`), khóa lưu trữ và biến CSS:**
  - Đồng bộ tuyệt đối từ trong ra ngoài nhưng tốn công kiểm thử hồi quy hơn và không tạo thêm điểm cộng trực quan nào trước Giám khảo so với Lựa chọn 2A.

### 2.3. Danh sách điểm chạm cần cập nhật khi triển khai (Đã quét sẵn mã nguồn)
Khi bạn quyết định thực thi, cần cập nhật tại **4 nhóm** sau để không sót bất kỳ chỗ nào:
1. **Giao diện & Metadata (`7 file`):** `src/app/layout.tsx`, `src/app/manifest.ts` (`name`, `short_name: "Chạm An Tâm"`), `capacitor.config.json`, `ElderPhoneView.tsx`, `DemoScenarioBar.tsx`, `SplitViewWorkspace.tsx`, `CompanionDashboard.tsx` / `FamilyPairingModal.tsx`.
2. **Lời thoại AI & Giọng đọc TTS (`4 file`):** `src/lib/shield.ts` (15 vị trí câu giải thích mẫu), `src/lib/gemini.ts` (System Prompt để Gemini tự xưng là *"Chạm An Tâm"*), `src/lib/serper.ts`, `src/lib/rate-limit.ts`.
3. **Bộ tài liệu nộp bài (`4 file`):** `README.md`, `tai_lieu_ky_thuat.md`, `huong_dan_chay.md`, `mobile/HUONG_DAN_DONG_GOI_APK.md`.
4. **Lưu ý cực kỳ quan trọng trên Supabase Database:**
   - Bảng `public.url_cache` hiện đang lưu các kết quả phân tích cũ có chứa câu văn bản *"Chạm Sạch đã chặn..."*. Khi đổi tên sang **Chạm An Tâm**, bắt buộc phải chạy `TRUNCATE TABLE public.url_cache;` (hoặc `UPDATE` thay chuỗi) để AI và Cache phát ra giọng đọc mới đồng bộ 100%!

---

## Ý TƯỞNG 3: Định hình lại rõ ràng Giao diện của Người con (Companion UI)

### 3.1. Chẩn đoán thẳng thắn từ ảnh chụp hiện tại: Vì sao nhìn vào chưa hình dung rõ?

Nhìn trực tiếp vào bức ảnh bạn vừa chụp phần **Máy Người đồng hành**, có **4 nguyên nhân gốc rễ** khiến người xem bị mơ hồ không biết ngoài đời người con đang dùng thứ gì:

1. **Lệch pha hình thái thiết bị ("Điện thoại thật" bên trái vs. "Web Admin Tổng đài" bên phải):**
   - Bên trái đặt trong **khung điện thoại 400px** có giờ, pin, sóng → Ai nhìn cũng hiểu ngay đó là màn hình điện thoại của Mẹ.
   - Bên phải lại trải bè ngang rộng gần `950px` với các thanh ngang dài giống hệt **hệ thống quản trị vé phạt (Jira / Zendesk Support Dashboard)** trên máy tính văn phòng!
   - **Câu hỏi bật ra trong đầu Giám khảo:** *"Con cái thời nay đi làm cả ngày cầm smartphone chứ ai mở trình duyệt máy tính ngồi trực bảng dashboard này? Nếu đây là Mini App trong MoMo thì trông nó trên điện thoại của người con ra sao?"*

2. **Hội chứng "Hộp thư tồn đọng 22 việc" (`Chờ xử lý 22`) phá vỡ bối cảnh gia đình:**
   - Con số **`Chờ xử lý 22`** trên ảnh chụp là hệ quả của các lần bấm test tích lũy trong database. Nhưng về mặt cảm nhận sản phẩm, nó biến trải nghiệm thành **"danh sách log kỹ thuật"**: không ai để mẹ mình gặp 22 vụ lừa đảo đang treo chờ xử lý cả!
   - Trong đời sống thật, **99% thời gian màn hình của người con là trạng thái bình yên** (*"Hôm nay Mẹ an toàn"*), và khi có **1 sự cố xảy ra**, sự cố đó phải bật lên như một **Thẻ Khẩn Cấp Duy Nhất ở trung tâm** chứ không phải xếp hàng cùng 21 thẻ cũ bên dưới.

3. **Thiếu "vỏ nhận diện" (Shell) của một Mini App trên Ví MoMo:**
   - Dù đã có nhãn nhỏ `MoMo Family Shield`, giao diện vẫn thiếu cấu trúc quen thuộc của một **MoMo Mini App** trên điện thoại người con:
     - Thanh điều hướng Mini App trên đỉnh (tên Mini App, nút thu nhỏ/đóng `⋯ | ✕` kiểu Super App).
     - **Thẻ Hồ sơ Người thân (Parent Care Card):** Avatar của Mẹ, số điện thoại liên kết, trạng thái thiết bị (`Online • Pin/Lá chắn ổn định`), nút gọi nhanh 1 chạm.
     - **Mô phỏng Thông báo Đẩy (Push Notification Toast trên điện thoại con):** Ngoài đời, người con biết Mẹ gặp nguy hiểm là nhờ **thông báo đẩy của MoMo rung lên trên màn hình điện thoại**, rồi bấm vào thông báo đó mới mở ra thẻ xử lý!

4. **Trộn lẫn "Cài đặt hệ thống", "Xử lý khẩn cấp" và "Lịch sử cũ" trên cùng một mặt phẳng:**
   - Hiện tại các nút `Mã 886622`, `Cơ bản / Nghiêm ngặt`, nút `Refresh`, bộ lọc `Chờ xử lý / Đã chặn / Đã mở khóa` và danh sách thẻ dài dằng dặc nằm phẳng tuột cùng nhau, thiếu điểm nhấn thị giác dẫn dắt mắt người xem theo trình tự: **(1) Tình trạng hiện tại của Mẹ → (2) Việc khẩn cấp cần xử lý ngay (nếu có) → (3) Cài đặt bảo vệ & Lịch sử đã qua**.

---

### 3.2. Ba Phương án Thiết kế lại Giao diện Người con (Để bạn chọn khi triển khai)

#### Phương án 3A (KHUYÊN DÙNG NHẤT — Đột phá trực quan): Mô hình "2 Chiếc Điện Thoại Song Song" (`Dual-Phone Split-View`: Máy Mẹ ↔ Máy Con mở MoMo Mini App)

Thay vì 1 điện thoại + 1 bảng web rộng mênh mông, màn hình thuyết trình `/` đặt **2 chiếc điện thoại đối xứng nhau** (hoặc 1 khung điện thoại Mẹ `390px` bên trái ↔ 1 khung điện thoại Con `420px` chạy **MoMo Mini App "Chạm An Tâm"** bên phải, ở giữa có đường tia kết nối Realtime trực quan!):

```text
┌─────────────────────────────────────┐         ┌─────────────────────────────────────────┐
│  📱 MÁY CỦA MẸ (Android / PWA)      │         │  📱 MÁY CỦA MINH (Trong Ví MoMo)        │
│ ┌─────────────────────────────────┐ │         │ ┌─────────────────────────────────────┐ │
│ │ 09:41                     📶 🔋 │ │         │ │ < Ví MoMo   Chạm An Tâm    [⋯ | ✕]  │ │
│ │ 🛡️ Chạm An Tâm   [🔊 Hướng dẫn] │ │         │ ├─────────────────────────────────────┤ │
│ │ ● Lá chắn đang bật (Nghiêm ngặt)│ │  Đồng   │ │ 👩 Mẹ yêu • Đang được bảo vệ        │ │
│ │                                 │ │  bộ 2   │ │ [Nghiêm ngặt ▾]  [📞 Gọi] [Mã 886622]│ │
│ │  [ Ô dán link / Tin nhắn lạ ]   │ │ <═════> │ │ Giải thích 1 dòng chế độ đang chọn  │ │
│ │  [ 📋 Dán & Kiểm tra ngay     ] │ │  chiều  │ ├─────────────────────────────────────┤ │
│ │  [ 🎤 Nói để tìm              ] │ │  <100ms │ │ 🚨 CẦN BẠN HỖ TRỢ NGAY (1 mới)      │ │
│ │                                 │ │         │ │ ┌─────────────────────────────────┐ │ │
│ │  Vùng Xanh tin cậy (2x2)        │ │         │ │ │ Vừa chặn link VNeID giả (.apk)  │ │ │
│ │  [VnExpress]   [Tuổi Trẻ]       │ │         │ │ │ 💬 Gợi ý nói khéo giữ thể diện  │ │ │
│ │  [Ví MoMo]     [Dịch vụ công]   │ │         │ │ │ [Giữ chặn] [Mở khóa] [Gọi Mẹ]   │ │ │
│ └─────────────────────────────────┘ │         │ │ └─────────────────────────────────┘ │ │
│                                     │         │ │ ▸ Nhật ký đã xử lý trước đó (24) 🧹 │ │
└─────────────────────────────────────┘         │ └─────────────────────────────────────┘ │
                                                └─────────────────────────────────────────┘
```

- **Vì sao Phương án 3A cực mạnh khi thi MoMo?**
  1. **Hiểu trong 1 ánh nhìn (Zero Cognitive Load):** Nhìn vào thấy ngay 2 chiếc điện thoại của **Mẹ** và **Con** đặt cạnh nhau! Không ai còn hiểu lầm sản phẩm của người con là trang web quản trị nữa.
  2. **Thấy tận mắt hình hài MoMo Mini App:** Khung điện thoại bên phải có đúng thanh tiêu đề Mini App của MoMo (`Chạm An Tâm` + nút `[⋯ | ✕]`), kèm hiệu ứng **Banner Push Notification từ đỉnh màn hình điện thoại của Minh** trượt xuống (*"MoMo • Chạm An Tâm: Vừa chặn 1 link giả mạo trên máy Mẹ!"*) mỗi khi cột trái bấm vào kịch bản nguy hiểm!
  3. ** Xử lý triệt để rác dữ liệu Demo (`Chờ xử lý 22`):** Chỉ ghim tối đa **1–2 sự việc mới nhất đang chờ xử lý** ở khu vực chính *"Cần bạn hỗ trợ ngay"*; các bản ghi test cũ được xếp gọn vào ngăn thu gọn *"Nhật ký trước đó (kèm nút Làm sạch dữ liệu Demo 1 chạm trước giờ thuyết trình)"*.
  4. **Có luôn route `/companion` độc lập chuẩn Mobile:** Cho phép mở `/elder` trên điện thoại 1 và `/companion` trên điện thoại 2 để quay video Demo 2 máy thật cầm trên tay cực đẹp!

---

#### Phương án 3B (Cân bằng Desktop + Mobile): Khung MoMo Mini App ở trung tâm + Cột Giải thích Cơ chế Bảo vệ & Quyền riêng tư bên cạnh

Nếu bạn vẫn muốn tận dụng chiều ngang rộng của màn hình máy tính (`1440px`), cột phải được chia làm 2 phần rõ nghĩa thay vì kéo giãn thẻ cảnh báo:
- **Nửa trái của cột phải (`~440px`):** Khung **MoMo Mini App trên điện thoại người con** (như Phương án 3A).
- **Nửa phải còn lại (`~320px`):** Bảng **"Trạng thái Gia đình & Tùy chỉnh Chế độ"** dành riêng cho phần giải thích trực quan **Cơ bản vs. Nghiêm ngặt**, cam kết **Privacy by Design** (bộ đếm minh họa: *"Số trang báo sạch Mẹ đã đọc hôm nay: Đã ẩn riêng tư 🔒"*), và nút dọn nhanh dữ liệu Demo.

---

#### Phương án 3C (Chỉnh sửa tối thiểu trên bố cục hiện tại)

Giữ nguyên bố cục rộng hiện tại nhưng cấu trúc lại từ trên xuống dưới thành 3 tầng tách biệt:
1. **Tầng 1 — Thẻ Hồ sơ Gia đình của Mẹ:** Có Avatar chữ cái/biểu tượng của Mẹ, công tắc `Cơ bản / Nghiêm ngặt` kèm hộp giải thích 2 chế độ ngay bên dưới.
2. **Tầng 2 — Khu vực "Sự việc khẩn cấp vừa xảy ra" (Spotlight Card):** Tách riêng cảnh báo mới nhất lên trên cùng với viền nhấn rõ ràng; nếu không có cảnh báo mới trong phiên hiện tại thì hiện trạng thái xanh bình yên *"Hiện tại máy của Mẹ đang an toàn"*.
3. **Tầng 3 — Lịch sử cảnh báo trước đó (Collapsible):** Thu gọn danh sách 20+ cảnh báo cũ từ các lần test trước xuống dưới để giao diện không còn cảm giác "tồn đọng 22 ticket".

---

## 4. Gợi ý Thứ tự Ưu tiên Khi Bạn Bắt tay Làm tiếp

Khi bạn sẵn sàng triển khai ở phiên làm việc tới, thứ tự tối ưu nhất (ít xung đột code, hiệu quả thị giác cao nhất) là:

1. **Bước 1 — Chốt thiết kế Giao diện Người con (Ý tưởng 3 — Khuyến nghị chọn Phương án 3A hoặc 3B):** Định hình khung **MoMo Mini App trên điện thoại người con** + tách khu vực *"Cần hỗ trợ ngay"* khỏi lịch sử test cũ + thêm nút *"Làm mới phiên Demo"*.
2. **Bước 2 — Tích hợp Giải thích & Đồng bộ Chế độ Cơ bản / Nghiêm ngặt (Ý tưởng 1):** Gắn mô tả trực quan ngay tại công tắc chọn chế độ, hiển thị nhãn chế độ tương ứng bên màn hình Bố/Mẹ và bổ sung nút tự mở trang `MEDIUM` khi ở chế độ `Cơ bản`.
3. **Bước 3 — Đổi tên đồng bộ sang "Chạm An Tâm" (Ý tưởng 2 — Lựa chọn 2A):** Thực hiện ở bước cuối cùng trên toàn bộ giao diện, System Prompt AI, câu thoại TTS, PWA Manifest và làm sạch bảng `url_cache` để mọi câu chữ mới nhất khớp 100% trước khi đóng gói/thuyết trình.
