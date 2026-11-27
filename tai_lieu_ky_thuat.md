# TÀI LIỆU ĐẶC TẢ KIẾN TRÚC & KỸ THUẬT HỆ THỐNG — CHẠM SẠCH (CLEANTAP)

> **Dự án:** Chạm Sạch (CleanTap) — Cổng kiểm soát mở link an toàn (Safe Gatekeeper) & Người đồng hành tin cậy dành cho người lớn tuổi tại Việt Nam  
> **Phiên bản tài liệu:** 2.0 (Đồng bộ 100% với mã nguồn sau nâng cấp Lớp 1B Brand Impersonation, Giải mã Link rút gọn chống SSRF, `FaceIDAssistant`, PWA Share Target & MoMo Family Shield)  
> **Đối tượng đọc:** Ban Giám Khảo Kỹ Thuật (MoMo Hackathon) & Đội ngũ Kỹ sư phát triển  

---

## 1. Tổng quan sản phẩm & Bài toán kỹ thuật

### 1.1. Bài toán thực tế & Định vị Safe Gatekeeper
Người lớn tuổi tại Việt Nam (55+ tuổi) hiếm khi tự mở trình duyệt lướt web ngẫu nhiên mà chủ yếu bị tấn công lừa đảo qua 3 kênh phổ biến:
1. **Cuộc gọi / tin nhắn Zalo & Messenger:** Giả danh Công an, Viện kiểm sát, Thuế, Điện lực EVN gửi đường link dụ tải tệp `.apk` giả mạo VNeID / Dịch vụ công.
2. **Tin nhắn SMS / Zalo mạo danh tài chính (Brandname Phishing & Link rút gọn):** Giả mạo Vietcombank, BIDV, Techcombank, Agribank, MoMo thông báo khóa tài khoản, cập nhật sinh trắc học hoặc hoàn tiền BHYT kèm tên miền nhái (*typosquatting* / *leetspeak* như `vietc0mbank-xacthuc247.top`, `momo-hoantien247.xyz`), link rút gọn `bit.ly`, hoặc tin nhắn văn bản lừa đọc mã OTP.
3. **Quảng cáo mạng xã hội:** Dịch vụ "thu hồi tiền bị lừa", ứng dụng gửi tiền nhận lãi theo ngày, thuốc đông y gia truyền cam kết "chữa khỏi dứt điểm 100%".

Thay vì yêu cầu người lớn tuổi ghi nhớ hàng trăm dấu hiệu lừa đảo hoặc ép họ chuyển sang dùng một trình duyệt mới phức tạp, **Chạm Sạch (CleanTap)** được định vị là **Cổng kiểm soát mở link an toàn (Safe Gatekeeper)** kết hợp mạng lưới **MoMo Family Shield**: đứng chắn ngay trước mọi đường link lạ / tin nhắn đáng ngờ, tự động chuyển mở mượt sang trình duyệt khi link sạch (`LOW`) và chặn cứng kèm giọng đọc tiếng Việt + cảnh báo Realtime sang máy con cháu khi phát hiện nguy hiểm cao (`HIGH`).

### 1.2. Triết lý cốt lõi: Human-Centered & Privacy by Design
Hệ thống giải quyết triệt để rào cản tâm lý *"sợ bị con cái giám sát"* bằng 4 cơ chế kỹ thuật ràng buộc trực tiếp trong mã nguồn:
1. **Không lưu lịch sử lướt web / đọc tin thông thường:** Mọi lượt kiểm tra `LOW` (an toàn) và tìm kiếm đời sống bình thường tuyệt đối không ghi vào bảng `alerts` và không gửi bất kỳ tín hiệu nào sang máy người thân.
2. **Phân cấp cảnh báo 2 mức độ trao quyền (Consent-first Escalation):**
   - **Mức Trung bình (`MEDIUM` — điểm 40–74):** Tạm ẩn kết quả rủi ro, giải thích ngắn gọn tối đa 2 câu và hiện nút lớn **"Gửi nhờ [Tên con] xem giúp"**. Hệ thống **không tự báo lén**; quyền quyết định chia sẻ nằm hoàn toàn ở bố mẹ.
   - **Mức Nguy hiểm Cao (`HIGH` — điểm 75–100):** Chặn cứng đường link / tệp `.apk` / tin nhắn lừa đảo OTP, tự động đọc giải thích bằng giọng nữ tiếng Việt và **hiển thị thông báo công khai ngay trên màn hình bố mẹ** rằng Chạm Sạch vừa báo cho người đồng hành gọi hỗ trợ (đồng thời ẩn chi tiết từ khóa riêng tư đối với luồng tìm kiếm).
3. **Ngôn ngữ bảo vệ trung tính, phát âm thuần Việt & giữ thể diện:** Mọi lời giải thích gọi tên ứng dụng hoàn toàn bằng tiếng Việt (**"Chạm Sạch"**) để giọng đọc AI phát âm tự nhiên, xưng hô ấm áp (`"bác"`), dùng cụm từ trung tính *"có dấu hiệu rủi ro tài chính cao"*, và sinh kèm **AI Empathy Script** + danh sách kiểm tra nhanh OTP/MoMo để con cháu hỏi thăm khéo léo, không trách mắng.
4. **Thiết kế Calm Minimalism / Warm Utility chuẩn WCAG AAA:** Nền trắng ngà ấm (`#FAF9F6`), màu chủ đạo Ngọc Lục Bảo từ lõi khiên Logo (`#005A54` — tương phản **`8.11:1` WCAG AAA**), Cam Đất ấm (`#9A3412` — tương phản **`7.31:1` WCAG AAA**), cỡ chữ `>= 18px`, toàn bộ vùng chạm `>= 48px–58px`, màn hình cảnh báo nguy hiểm cao đạt **100% Zero Scroll** trên khung di động chuẩn `390×844px`.

### 1.3. Kiến trúc 2 giao diện song song & Chiến lược Đích đến Hybrid Mobile App
Dự án vận hành trên **1 codebase Fullstack Next.js duy nhất** phục vụ đồng thời trải nghiệm chấm thi trực tuyến và lộ trình đóng gói ứng dụng di động thực tế:

| Thành phần / Route | Điểm vào mã nguồn | Vai trò trong Demo & Đích đến thực tế |
| :--- | :--- | :--- |
| **Route `/`** | `src/app/page.tsx` → `SplitViewWorkspace.tsx` | **Giao diện Split-View Demo 2 vai trò & Bảng điều khiển Người đồng hành (`MoMo Family Shield`):** Gồm thanh `DemoScenarioBar` (7 kịch bản chuẩn), cột trái mô phỏng Máy Bố/Mẹ và cột phải `CompanionDashboard` (nhận cảnh báo Realtime, hộp thoại Ghép đôi Gia đình 6 số, hoàn tác trạng thái xử lý, gọi điện `tel:` thực tế kèm AI Teleprompter). Đây cũng là giao diện sẵn sàng nhúng làm **MoMo Mini App** cho phía con cái. |
| **Route `/elder`** | `src/app/elder/page.tsx` → `StandaloneElderApp.tsx` | **Ứng dụng độc lập dành cho Máy Bố/Mẹ (PWA & Android Default Browser):** Tràn màn hình (`min-h-dvh`), tích hợp sẵn Web App Manifest (`/manifest.webmanifest`) với **`share_target`** (chia sẻ trực tiếp tin nhắn/link từ Zalo, SMS vào `/elder?text=...`), hỗ trợ deep-link **`/elder?url=...`** và liên kết gia đình **`/elder?device_id=...`**, kèm cấu hình `capacitor.config.json` để đóng gói thành `.apk` đặt làm **Trình duyệt mặc định trên Android**. |

---

## 2. Kiến trúc hệ thống (System Architecture)

### 2.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart TB
    subgraph ClientLayer["Lớp Giao diện Người dùng & Mobile Shell"]
        SplitView["Route / — SplitViewWorkspace\n(Demo 2 vai trò + MoMo Family Shield UI)"]
        ElderStandalone["Route /elder — StandaloneElderApp\n(PWA Share Target ?text= | Android Intent ?url= | ?device_id=)"]
        ElderUI["ElderPhoneView + FaceIDAssistant (60fps SVG)\n(1 Thanh nhập thông minh, Safe Gatekeeper, Vùng Xanh 2x2)"]
        VoiceHook["useVietnameseTTS + speech.ts\n(HTML5 Audio Blob Cache + Web Speech STT vi-VN)"]
        CompanionUI["CompanionDashboard\n(Realtime Feed, FamilyPairingModal, AlertCard, CallElderModal tel:)"]
    end

    subgraph ApiLayer["Next.js 16 App Router API Layer (/api/v1/*)"]
        RateLimit["rate-limit.ts\n(Sliding-Window IP Limiter -> HTTP 429 + Retry-After)"]
        UrlApi["POST /api/v1/analyze-url\n(Lớp 1A .apk/Whitelist -> Lớp 1B Brand/Leetspeak\n-> Cache 7d -> Unshorten 4-hop + AI)"]
        SearchApi["POST /api/v1/analyze-search\n(Scam SMS/OTP Detector + Privacy Policy + Serper)"]
        HelpApi["POST /api/v1/companion/request-help"]
        AlertsApi["GET /api/v1/companion/alerts\nPOST /api/v1/companion/resolve (Human-in-the-Loop Cache)"]
        SettingsApi["GET & PATCH /api/v1/settings"]
        TtsApi["POST /api/v1/tts\n(RAM LRU Cache + In-flight Dedupe + Rate Limit)"]
    end

    subgraph CoreLib["Lõi Xử lý Nghiệp vụ & Bảo mật (src/lib/*)"]
        ShieldLib["shield.ts\n(Brand Impersonation, Scam SMS Detector,\nManual Redirect Follower, IPv4/IPv6 SSRF Guard,\n7d Cache TTL, 10s Dedupe Alert)"]
        GeminiLib["gemini.ts\n(@google/genai Structured JSON Output)"]
        SerperLib["serper.ts\n(Google VN Search + lọc .apk/.exe)"]
        SupabaseLib["supabase.ts\n(Typed Browser Singleton & Server Client)"]
    end

    subgraph ExternalServices["Dịch vụ AI & Tìm kiếm Ngoài"]
        Gemini["Google Gemini API\ngemini-3.5-flash-lite -> gemini-3.1-flash-lite"]
        Serper["Serper.dev API\n(gl: vn, hl: vi)"]
        ElevenLabs["ElevenLabs TTS API\neleven_flash_v2_5 (vi)"]
    end

    subgraph DataLayer["Hạ tầng Dữ liệu & Thời gian thực (Supabase)"]
        PG[("PostgreSQL\nfamily_settings | url_cache | alerts")]
        RT["Supabase Realtime\n(postgres_changes: INSERT/UPDATE/DELETE)"]
    end

    SplitView --> ElderUI
    SplitView --> CompanionUI
    ElderStandalone --> ElderUI
    ElderUI <--> VoiceHook

    ElderUI --> UrlApi
    ElderUI --> SearchApi
    ElderUI --> HelpApi
    VoiceHook --> TtsApi
    CompanionUI --> AlertsApi
    CompanionUI --> SettingsApi
    SplitView --> SettingsApi
    ElderStandalone --> SettingsApi

    UrlApi --> RateLimit
    SearchApi --> RateLimit
    TtsApi --> RateLimit

    UrlApi --> ShieldLib
    UrlApi --> GeminiLib
    SearchApi --> ShieldLib
    SearchApi --> GeminiLib
    SearchApi --> SerperLib
    HelpApi --> SupabaseLib
    AlertsApi --> ShieldLib
    AlertsApi --> SupabaseLib
    SettingsApi --> SupabaseLib
    ShieldLib --> SupabaseLib

    GeminiLib --> Gemini
    SerperLib --> Serper
    TtsApi --> ElevenLabs
    SupabaseLib <--> PG
    PG --> RT
    RT -.->|"WebSocket Push cảnh báo tức thì"| CompanionUI
    RT -.->|"Đồng bộ Mở khóa / Giữ chặn 2 chiều"| ElderUI
    RT -.->|"Đồng bộ cấu hình gia đình"| SplitView
    RT -.->|"Đồng bộ cấu hình gia đình"| ElderStandalone
```

### 2.2. Sơ đồ tuần tự (Sequence Diagram) — Luồng Safe Gatekeeper & Đồng bộ 2 chiều khi xử lý link lạ

```mermaid
sequenceDiagram
    autonumber
    actor Elder as "Máy Bố/Mẹ (/elder hoặc Share từ Zalo)"
    participant API as "POST /api/v1/analyze-url"
    participant Shield as "Lớp 1A/1B & Unshortener (shield.ts)"
    participant DB as "Supabase (url_cache / alerts)"
    participant AI as "Gemini AI (3.5 -> 3.1 Flash Lite)"
    participant TTS as "POST /api/v1/tts (ElevenLabs)"
    participant RT as "Supabase Realtime"
    actor Comp as "Người đồng hành (MoMo Family Shield)"

    Elder->>Elder: Hiển thị FaceIDAssistant trạng thái "scanning"
    Elder->>API: POST { url, device_id, protection_level }
    API->>API: enforceRateLimit(40 req/phút/IP)
    API->>Shield: normalizeUrl() & evaluateLayer1Url()

    alt Lớp 1A (<5ms): Tệp .apk/.exe ngoài Google Play
        Shield-->>API: HIGH (98), source: RULE_LAYER_1
    else Lớp 1A (<5ms): Tên miền chính thống (Whitelist)
        Shield-->>API: LOW (5), source: WHITELIST
    else Lớp 1B (<5ms): Mạo danh Ngân hàng/MoMo/VNeID + Leetspeak
        Shield-->>API: HIGH (95), source: BRAND_IMPERSONATION
    else Chưa khớp Lớp 1 -> Tra cứu Cache & Giải mã Link rút gọn
        API->>DB: lookupUrlCache(normalizedUrl, TTL 7 ngày)
        alt Cache HIT (còn hạn <= 7 ngày)
            DB-->>API: Kết quả đã lưu (source: CACHE)
        else Cache MISS / Hết hạn
            API->>Shield: resolveAndExtractSafeUrl(manual 4 hops + IPv4/IPv6 SSRF Guard)
            alt Phát hiện chuyển hướng về IP nội bộ (Redirect-SSRF)
                Shield-->>API: HIGH (90), source: RULE_LAYER_1
            else URL đích hợp lệ (finalUrl)
                API->>Shield: Kiểm tra lại Lớp 1A/1B & Cache trên finalUrl
                opt Vẫn chưa có kết quả
                    API->>AI: analyzeWithGemini(finalUrl + redirectChain + brandHint + HTML)
                    AI-->>API: AIAnalysisResult (8 trường JSON chuẩn)
                    API->>DB: upsertUrlCache(normalizedUrl & finalUrl)
                end
            end
        end
    end

    opt Nếu risk_level === "HIGH"
        API->>DB: insertHighRiskAlert (chống trùng lặp 10 giây)
        DB-->>RT: Phát sự kiện INSERT / UPDATE trên bảng alerts
        RT-->>Comp: Đẩy thẻ cảnh báo khẩn cấp + Gợi ý trò chuyện + Nhắc kiểm tra OTP/MoMo
    end

    API-->>Elder: AnalyzeUrlResponse (risk_level, alert_id, final_url, latency_ms)

    alt Nếu LOW (An toàn)
        Elder->>Elder: FaceIDAssistant morph sang "safe" (tích xanh) -> Tự mở trang sau 1.2s
    else Nếu HIGH (Nguy hiểm cao)
        Elder->>Elder: Màn hình Zero-Scroll "danger" + Thông báo công khai đã báo con
        Elder->>TTS: POST /api/v1/tts { text: friendly_explanation_elder }
        TTS-->>Elder: audio/mpeg -> FaceIDAssistant chuyển sang "speaking"
    end

    opt Vòng lặp Học từ Người đồng hành (Human-in-the-Loop)
        Comp->>DB: POST /api/v1/companion/resolve { alert_id, status: MARKED_SAFE | CONFIRMED_SCAM }
        DB->>DB: Cập nhật alerts.status & đồng bộ ngược vào url_cache (nếu không phải .apk)
        DB-->>RT: Phát sự kiện UPDATE trên bảng alerts
        RT-->>Elder: Cập nhật tức thì trạng thái phản hồi của con ngay trên màn hình Bố/Mẹ
    end
```

---

## 3. Stack công nghệ & Thư viện sử dụng

Toàn bộ phiên bản dưới đây khớp chính xác với tệp [package.json](file:///f:/VibeCode/CleanTap_MOMO/package.json) hiện tại:

| Công nghệ / Thư viện | Phiên bản | Vai trò trong hệ thống | Lý do lựa chọn kỹ thuật |
| :--- | :--- | :--- | :--- |
| **Next.js** | `16.4.6` | Framework Fullstack (App Router, Turbopack, Cache Components, Metadata Route Manifest) | Gom Web UI, PWA Manifest (`/manifest.webmanifest`) và Backend API trong 1 codebase duy nhất, không gặp cold-sleep như server miễn phí truyền thống. |
| **React / React DOM** | `19.3.0` | Xây dựng giao diện tương tác thời gian thực | Phản hồi mượt, quản lý state đồng bộ đa luồng rõ ràng. |
| **TypeScript** | `^5` | Kiểm tra kiểu tĩnh chế độ `strict: true` | Khóa chặt hợp đồng dữ liệu từ Supabase Schema → AI Output → API DTO → React Props qua `src/types/index.ts`. |
| **TailwindCSS & `@tailwindcss/turbopack`** | `4.3.3` | Hệ thống CSS tokens (`@theme inline`) chuẩn WCAG AAA | Chuẩn hóa bảng màu Warm Utility (`#FAF9F6`, `#005A54`, `#9A3412`), đảm bảo tương phản `> 7:1` AAA. |
| **Framer Motion** | `^14.14.0` | Hoạt ảnh vi tương tác `60fps` cho `FaceIDAssistant` | Chuyển đổi mượt giữa 4 trạng thái SVG (`scanning`, `speaking`, `safe`, `danger`) và tôn trọng `useReducedMotion()`. |
| **Lucide React** | `^1.79.0` | Bộ biểu tượng trực quan độ nét cao | Giúp người lớn tuổi nhận diện nút hành động và lối tắt Vùng Xanh không cần đọc nhiều chữ. |
| **`@google/genai`** | `^3.6.1` | SDK chính thức gọi Google Gemini API | Hỗ trợ Structured JSON Output (`responseSchema`), chạy `gemini-3.5-flash-lite` và tự động fallback sang `gemini-3.1-flash-lite`. |
| **`@supabase/supabase-js`** | `^2.119.2` | Kết nối PostgreSQL & Supabase Realtime WebSocket | Đồng bộ 2 chiều tức thì giữa máy Bố/Mẹ và máy Người đồng hành trên cả `alerts` và `family_settings`. |
| **Serper.dev REST API** | Native `fetch` | Tìm kiếm Google tiếng Việt sạch (`gl: "vn"`, `hl: "vi"`) | Lọc bỏ liên kết tải `.apk`/`.exe`, trả về thẻ kết quả chữ lớn dễ đọc. |
| **ElevenLabs REST API** | Native `fetch` | Tổng hợp giọng nữ tiếng Việt tự nhiên (`eleven_flash_v2_5`) | Độ trễ thấp, phát âm `"Chạm Sạch"` chuẩn tiếng Việt, kết hợp bộ nhớ đệm 2 tầng tiết kiệm tối đa credit. |
| **CapacitorJS Config** | `capacitor.config.json` | Cấu hình đóng gói Android `.apk` (`vn.cleantap.elder`) | Bọc trực tiếp `/elder` kèm `Intent Filter` làm Trình duyệt mặc định (`ACTION_VIEW`) và Share Target (`ACTION_SEND`). |

---

## 4. Cấu trúc mã nguồn & Các module cốt lõi

### 4.1. Cây thư mục thực tế của dự án

```text
CleanTap_MOMO/
├── capacitor.config.json                       # Cấu hình đóng gói Capacitor Android APK trỏ vào /elder
├── mobile/
│   └── HUONG_DAN_DONG_GOI_APK.md               # Hướng dẫn AndroidManifest Intent Filter & MainActivity.java
├── public/
│   └── logo.png                                # Logo khiên Chạm Sạch 512x512 nền trong suốt chuẩn Retina
└── src/
    ├── types/
    │   └── index.ts                            # Kiểu dữ liệu Supabase, AIAnalysisResult, API DTOs, AnalysisSource
    ├── lib/
    │   ├── rate-limit.ts                       # Sliding-window IP Rate Limiter bảo vệ API AI & TTS
    │   ├── supabase.ts                         # Typed Supabase client (Browser Realtime singleton & Server client)
    │   ├── gemini.ts                           # @google/genai, System Prompt 10 kịch bản VN, JSON Schema, fallback model
    │   ├── shield.ts                           # Lớp 1A (.apk/Whitelist), Lớp 1B (Brand/Leetspeak), Unshortener 4-hop,
    │   │                                       # IPv4/IPv6 SSRF Guard, Scam SMS Detector, Cache TTL 7d, Dedupe 10s
    │   └── serper.ts                           # Client gọi Serper.dev VN, lọc link cài đặt lạ & nguồn báo dự phòng
    ├── app/
    │   ├── layout.tsx                          # RootLayout: lang="vi", font Be Vietnam Pro, icon & apple-touch-icon
    │   ├── manifest.ts                         # PWA Web App Manifest (/manifest.webmanifest) + Web Share Target
    │   ├── globals.css                         # Tailwind v4 tokens WCAG AAA (#FAF9F6, #005A54, #9A3412) & @layer base
    │   ├── icon.png                            # Favicon / PWA icon 192x192
    │   ├── apple-icon.png                      # Apple Touch Icon 180x180
    │   ├── page.tsx                            # Route `/` -> SplitViewWorkspace (Demo 2 vai trò & Companion UI)
    │   ├── elder/
    │   │   └── page.tsx                        # Route `/elder` -> StandaloneElderApp (Mobile App / PWA độc lập)
    │   └── api/v1/
    │       ├── analyze-url/route.ts            # POST: Rate Limit -> Lớp 1A/1B -> Cache -> Unshorten -> Gemini AI
    │       ├── analyze-search/route.ts         # POST: Rate Limit -> Scam SMS/OTP Check -> AI + Privacy -> Serper
    │       ├── settings/route.ts               # GET/PATCH: Đọc & đồng bộ hồ sơ gia đình (tên, mã ghép đôi, chế độ)
    │       ├── tts/route.ts                    # POST: ElevenLabs eleven_flash_v2_5 + RAM LRU Cache + Rate Limit
    │       └── companion/
    │           ├── alerts/route.ts             # GET: Lấy 30 cảnh báo mới nhất + family_settings
    │           ├── request-help/route.ts       # POST: Ghi ELDER_HELP_REQUEST khi bố mẹ chủ động bấm nhờ con
    │           └── resolve/route.ts            # POST: Xử lý cảnh báo + Human-in-the-Loop cập nhật ngược url_cache
    └── components/
        ├── SplitViewWorkspace.tsx              # Khung Split-View Desktop & Tab Mobile, đồng bộ family_settings Realtime
        ├── demo/
        │   ├── scenarios.ts                    # 7 kịch bản kiểm thử chuẩn theo PRD
        │   └── DemoScenarioBar.tsx             # Thanh chọn nhanh 7 kịch bản trên màn hình thuyết trình `/`
        ├── elder/
        │   ├── FaceIDAssistant.tsx             # Micro-interaction SVG + Framer Motion 60fps (scanning/speaking/safe/danger)
        │   ├── ElderPhoneView.tsx              # Giao diện Safe Gatekeeper (Zero Scroll 390x844, đồng bộ Realtime 2 chiều)
        │   ├── StandaloneElderApp.tsx          # Shell độc lập cho `/elder`: nhận ?url=, ?text=, ?title=, ?device_id=
        │   ├── useVietnameseTTS.ts             # Hook phát giọng đọc ElevenLabs + Client Blob URL LRU cache
        │   └── speech.ts                       # Wrapper Web Speech Recognition (vi-VN) cho nút "Nói để tìm"
        └── companion/
            ├── CompanionDashboard.tsx          # Bảng điều khiển MoMo Family Shield, Realtime INSERT/UPDATE/DELETE
            ├── FamilyPairingModal.tsx          # Hộp thoại Mã ghép đôi 6 số, chép link cài máy Bố/Mẹ, lưu SĐT gọi thật
            ├── AlertCard.tsx                   # Thẻ cảnh báo + Gợi ý trò chuyện + Nhắc kiểm tra OTP/MoMo + Hoàn tác
            ├── CallElderModal.tsx              # Hộp thoại gọi điện: Nút tel: gọi máy thật + AI Teleprompter + Focus Trap
            └── utils.ts                        # Chuẩn hóa hiển thị tên miền an toàn, thời gian tương đối & kịch bản mẫu
```

### 4.2. Phân tích chuyên sâu các module kỹ thuật trọng tâm

#### A. Lõi Phòng thủ Chống Lừa đảo Đa tầng (`src/lib/shield.ts` & `src/lib/rate-limit.ts`)
1. **Bảo vệ chống lạm dụng API (`src/lib/rate-limit.ts`):**
   - Triển khai bộ đếm cửa sổ trượt (*Sliding-Window Counter*) trên bộ nhớ theo địa chỉ IP thực (`x-forwarded-for` / `x-real-ip`), tự động dọn rác chu kỳ `60 giây`: giới hạn `40 req/phút` cho `/api/v1/analyze-url` và `/api/v1/analyze-search`, `25 req/phút` cho các lượt tổng hợp mới tại `/api/v1/tts` (các bản ghi âm trúng RAM cache vẫn trả về tức thì không tính hạn mức).
2. **Lớp 1B — Nhận diện Mạo danh Thương hiệu & Biến thể Leetspeak (`inspectBrandImpersonation`, `< 5ms`):**
   - Bảo vệ 9 nhóm thương hiệu tài chính & công vụ trọng yếu tại Việt Nam: **Vietcombank, BIDV, Techcombank, Agribank, VietinBank, MB Bank, Ví MoMo, Cổng Dịch vụ công / VNeID, Tập đoàn Điện lực EVN**.
   - Hàm `normalizeLeetspeakLabel()` tự quy đổi các ký tự số hóa chữ cái (`0→o`, `1→i`, `3→e`, `4→a`, `5→s`) kết hợp kiểm tra tiền tố/hậu tố nhãn ghép (`tok.length >= 4`). Khi phát hiện nhãn thương hiệu nằm ngoài `officialDomains` đi kèm TLD rủi ro cao (`.xyz`, `.top`, `.vip`, `.click`, `.icu`...) hoặc từ khóa dụ xác thực (`xacthuc`, `sinhtrac`, `otp`, `login`, `hoantien`...), hệ thống chặn tức thì ở mức `HIGH (95)` với `source: 'BRAND_IMPERSONATION'` mà không tốn token LLM.
3. **Giải mã Link rút gọn 4 bước & Chống Redirect-SSRF (`resolveAndExtractSafeUrl`):**
   - Thay vì dùng `redirect: 'follow'` mặc định (dễ bị kẻ tấn công lợi dụng link rút gọn chuyển hướng vào IP nội bộ `127.0.0.1`, `169.254.169.254` hoặc `::1`), hàm thực thi `redirect: 'manual'` tối đa `4` bước nhảy.
   - Ở **mỗi bước nhảy**, URL mới đều phải vượt qua `isPrivateOrLocalHost()` kiểm tra toàn diện cả dải IPv4 riêng tư (`10.x`, `172.16-31.x`, `192.168.x`, `127.x`, `169.254.x`) lẫn IPv6 (`::1`, `fc00::/7`, `fe80::/10`, IPv4-mapped `::ffff:127.x.x.x`). Nếu phát hiện chuyển hướng nội bộ, lập tức chặn ở mức `HIGH (90)`.
   - Sau khi bóc ra `finalUrl` thật phía sau link `bit.ly`/`tinyurl`, route `/api/v1/analyze-url` chạy lại Lớp 1A/1B và tra cứu `url_cache` ngay trên `finalUrl` trước khi gọi Gemini.
4. **Phát hiện Tin nhắn Văn bản Lừa đảo không kèm Link (`isLikelyScamMessageText`):**
   - Khi người lớn tuổi dán nguyên đoạn tin nhắn Zalo/SMS dài vào ô trung tâm (ví dụ tin nhắn mạo danh Công an quận dọa khóa tài khoản hoặc yêu cầu đọc mã OTP), hàm nhận diện tổ hợp tín hiệu thao túng khẩn cấp để đẩy ngữ cảnh `SCAM_MESSAGE` cho Gemini đánh giá rủi ro `HIGH`/`MEDIUM`, thay vì tìm kiếm Google thông thường.
5. **Quản lý vòng đời Cache & Chống nhiễu cảnh báo:**
   - `lookupUrlCache()` áp dụng hạn sử dụng **`7 ngày` (`CACHE_TTL_MS`)** để các tên miền từng sạch nhưng về sau bị mua lại phát tán mã độc luôn được đánh giá lại.
   - `insertHighRiskAlert()` kiểm tra cửa sổ **`10 giây` (`DUPLICATE_ALERT_GUARD_MS`)**: nếu bố mẹ hoảng hốt bấm kiểm tra liên tiếp cùng một đường link nguy hiểm, hệ thống chỉ cập nhật lại bản ghi `PENDING` vừa tạo thay vì làm ngập thông báo trên máy con.

#### B. Giao diện Máy Bố/Mẹ, `FaceIDAssistant` & PWA Share Target (`src/components/elder/**`, `src/app/manifest.ts`)
- **`FaceIDAssistant.tsx`:** Component vi tương tác bằng `SVG` + `framer-motion` (`60fps`), hiển thị gọn nhẹ trong thẻ trạng thái với 4 chế độ:
  - `scanning`: Khung 4 góc kiểu FaceID nhịp thở nhẹ, đôi mắt liếc trái–phải kèm tia quét ngọc bích.
  - `speaking`: Chuyển động miệng mềm mại kèm vòng sóng âm lan tỏa khi ElevenLabs đang phát giọng nói.
  - `safe`: Biến hình mượt thành dấu tích xanh tròn khi xác nhận trang sạch (kèm thanh đếm ngược tự mở sau `1.2 giây`).
  - `danger`: Chuyển sang màu cam đất ấm (`#9A3412`) và lắc nhẹ nghiêm túc khi chặn trang lừa đảo.
- **Đồng bộ Realtime 2 chiều ngay trên màn hình chặn (`ElderPhoneView.tsx`):** Khi đang hiển thị màn hình chặn `HIGH` có `alert_id`, máy Bố/Mẹ lắng nghe trực tiếp sự kiện `UPDATE` của dòng `alerts` tương ứng trên Supabase Realtime. Ngay khoảnh khắc người con ở máy xa bấm **"Mở khóa (An toàn)"** hoặc **"Giữ chặn (Lừa đảo)"**, màn hình Bố/Mẹ lập tức cập nhật thông báo phản hồi của con mà không cần tải lại trang.
- **PWA Web Share Target (`src/app/manifest.ts` + `StandaloneElderApp.tsx`):** Khi cài `/elder` ra màn hình chính Android, ứng dụng xuất hiện trực tiếp trong menu **Chia sẻ (Share)** của Zalo, Tin nhắn SMS và Chrome. Khi bác bấm *Chia sẻ → Chạm Sạch*, hệ điều hành mở `/elder?text=...`, `extractSharedPayload()` tự tách đường link ẩn bên trong tin nhắn để quét ngay lập tức.

#### C. Bảng điều khiển Người đồng hành — MoMo Family Shield (`src/components/companion/**`)
- **`FamilyPairingModal.tsx`:** Cung cấp mã ghép đôi 6 số (`886622`), nút sao chép đường link cài đặt kèm định danh thiết bị (`/elder?device_id=...`) để gửi qua Zalo cho Bố/Mẹ, cho phép cập nhật trực tiếp tên gọi thân mật (`PATCH /api/v1/settings`) và lưu số điện thoại của Bố/Mẹ trong `localStorage` riêng tư trên máy con.
- **`CallElderModal.tsx` & `AlertCard.tsx`:** Tích hợp song song nút **`tel:` ("Gọi máy thật")** để quay số điện thoại di động thực tế và thẻ **AI Empathy Script** + dòng nhắc kiểm tra nhanh xem Bố/Mẹ đã đọc mã OTP hay mở ứng dụng Ví MoMo / ngân hàng chưa; hỗ trợ **Hoàn tác quyết định** (*Đổi sang Mở khóa / Đổi sang Giữ chặn*) nếu người con bấm nhầm.
- **Vòng lặp Học từ Người đồng hành (`POST /api/v1/companion/resolve`):** Mỗi khi con cháu xác nhận `MARKED_SAFE` hoặc `CONFIRMED_SCAM` đối với một đường link (ngoại trừ link tải trực tiếp `.apk`/`.exe` luôn bị khóa cứng), kết quả được `upsertUrlCache` ngược trở lại bảng `url_cache` để từ lần thứ hai máy Bố/Mẹ nhận kết quả tức thì (`< 20ms`, `0` chi phí AI).

---

## 5. Thiết kế Cơ sở dữ liệu & Cơ chế Quyền riêng tư

### 5.1. Cấu trúc 3 bảng PostgreSQL trên Supabase

#### 1. Bảng `public.family_settings` (Hồ sơ gia đình & ghép đôi)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính bản ghi |
| `device_id` | `TEXT` | `UNIQUE NOT NULL` | Định danh thiết bị máy bố/mẹ (mặc định demo: `'demo-elder-device-01'`) |
| `elder_name` | `TEXT` | `DEFAULT 'Mẹ'` | Tên xưng hô hiển thị trên cả 2 giao diện |
| `companion_name` | `TEXT` | `DEFAULT 'Minh (Con trai)'` | Tên Người đồng hành hiển thị trên nút nhờ giúp & cảnh báo |
| `pairing_code` | `TEXT` | `DEFAULT '886622'` | Mã ghép đôi 6 số của hộ gia đình |
| `protection_level` | `TEXT` | `DEFAULT 'STRICT'`, `CHECK IN ('BASIC', 'STRICT')` | Chế độ bảo vệ: `BASIC` (chỉ chặn `HIGH`) / `STRICT` (lọc cả `MEDIUM`) |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Thời điểm cập nhật cấu hình gần nhất |

#### 2. Bảng `public.url_cache` (Bộ nhớ đệm phân tích AI & Học từ Người đồng hành — TTL 7 ngày)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính |
| `input_value` | `TEXT` | `UNIQUE NOT NULL` | URL đã chuẩn hóa hoặc nội dung truy vấn chữ thường |
| `input_type` | `TEXT` | `NOT NULL`, `CHECK IN ('URL', 'SEARCH')` | Phân loại đầu vào |
| `risk_score` | `INTEGER` | `NOT NULL` | Điểm rủi ro `0–100` |
| `risk_level` | `TEXT` | `NOT NULL`, `CHECK IN ('LOW', 'MEDIUM', 'HIGH')` | Mức độ rủi ro |
| `category` | `TEXT` | `NOT NULL` | Nhóm kịch bản (`FAKE_GOVERNMENT_APK`, `FAKE_BANK_PHISHING`, `SAFE`...) |
| `is_apk_or_malware` | `BOOLEAN` | `DEFAULT FALSE` | Đánh dấu liên kết tải tệp cài đặt/mã độc |
| `action` | `TEXT` | `NOT NULL`, `CHECK IN ('ALLOW', 'WARN_AND_OFFER_HELP', 'BLOCK_AND_NOTIFY_COMPANION')` | Hành động hệ thống bắt buộc |
| `friendly_explanation_elder` | `TEXT` | `NOT NULL` | Lời giải thích tối đa 2 câu dành cho người lớn tuổi |
| `companion_alert_title` | `TEXT` | Nullable | Tiêu đề cảnh báo ngắn gọn cho người đồng hành |
| `companion_empathy_tip` | `TEXT` | Nullable | Gợi ý cách trò chuyện giữ thể diện |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Mốc thời gian kiểm tra hạn TTL `7 ngày` |

#### 3. Bảng `public.alerts` (Trung tâm cảnh báo & đồng bộ 2 chiều Realtime)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính |
| `device_id` | `TEXT` | `NOT NULL`, `DEFAULT 'demo-elder-device-01'` | Liên kết logic tới `family_settings.device_id` |
| `alert_type` | `TEXT` | `NOT NULL`, `CHECK IN ('HIGH_RISK_BLOCKED', 'ELDER_HELP_REQUEST')` | Phân biệt cảnh báo chặn khẩn cấp và yêu cầu bố mẹ chủ động nhờ |
| `target_value` | `TEXT` | `NOT NULL` | URL đích bị chặn hoặc chuỗi ẩn danh với tìm kiếm rủi ro cao |
| `risk_score` | `INTEGER` | `DEFAULT 0` | Điểm rủi ro `0–100` |
| `risk_level` | `TEXT` | `NOT NULL`, `CHECK IN ('LOW', 'MEDIUM', 'HIGH')` | Mức độ rủi ro |
| `category` | `TEXT` | `NOT NULL` | Mã nhóm rủi ro |
| `title` | `TEXT` | `NOT NULL` | Tiêu đề hiển thị trên thẻ cảnh báo |
| `empathy_tip` | `TEXT` | Nullable | Gợi ý cách trò chuyện từ AI |
| `status` | `TEXT` | `DEFAULT 'PENDING'`, `CHECK IN ('PENDING', 'CONFIRMED_SCAM', 'MARKED_SAFE')` | Trạng thái xử lý (đồng bộ ngược về máy Bố/Mẹ qua Realtime) |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Thời điểm phát sinh cảnh báo (dùng kiểm tra chống trùng lặp `10 giây`) |

### 5.2. Bảo vệ quyền riêng tư ở tầng dữ liệu & Lộ trình bật RLS Production
- **Tuyệt đối không có bảng lịch sử duyệt web:** Cơ sở dữ liệu không lưu các lượt mở trang `LOW` hay tìm kiếm thông thường. Trong `POST /api/v1/analyze-search`, nếu từ khóa ở mức `HIGH`, cột `target_value` trong `alerts` được ẩn danh thành `"[Từ khóa tìm kiếm có dấu hiệu rủi ro cao — đã ẩn chi tiết riêng tư]"`.
- **Trạng thái RLS hiện tại & nâng cấp Production:** Bản Demo tắt RLS để Ban Giám Khảo kiểm thử tức thì không cần đăng nhập; khi lên Production sẽ bật `ENABLE ROW LEVEL SECURITY` trên cả 3 bảng, ghi dữ liệu qua `SUPABASE_SERVICE_ROLE_KEY` ở Backend và giới hạn quyền `SELECT / SUBSCRIBE` theo bảng liên kết `family_members(user_id, device_id)` xác thực qua JWT / MoMo OAuth.

---

## 6. Đặc tả API Endpoints & Metadata Routes

| Method | Endpoint / Route | Đầu vào chính | Đầu ra & Hành vi nổi bật | Cơ chế Bảo vệ & Fallback |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/analyze-url` | `{ url, device_id?, protection_level? }` | `AnalyzeUrlResponse` (`source`: `'RULE_LAYER_1' \| 'BRAND_IMPERSONATION' \| 'WHITELIST' \| 'CACHE' \| 'GEMINI_AI' \| 'FALLBACK_SAFE'`, `final_url?`, `redirect_hops?`, `alert_id?`, `latency_ms`) | Rate limit `40 req/phút/IP` (`429`). Chặn scheme lạ & SSRF IPv4/IPv6. Giải mã tối đa 4 bước redirect. Fallback heuristic tiếng Việt nếu Gemini lỗi. |
| `POST` | `/api/v1/analyze-search` | `{ query, device_id?, protection_level? }` | `AnalyzeSearchResponse` (`analysis`, `results`, `source`, `alert_created`, `latency_ms`) | Rate limit `40 req/phút/IP`. Tự phát hiện tin nhắn lừa đảo OTP / giả công an (`isLikelyScamMessageText`). Lọc sạch link `.apk` khỏi kết quả Serper. |
| `POST` | `/api/v1/companion/request-help` | `{ device_id?, target_value, input_type?, risk_score?, category?, ... }` | `201 Created`: `{ success: true, alert: AlertRow }` (`ELDER_HELP_REQUEST`) | Chỉ được gọi khi người lớn tuổi chủ động bấm nút nhờ con xem giúp. |
| `GET` | `/api/v1/companion/alerts` | `?device_id=...` | `{ alerts: AlertRow[] (30 mới nhất), settings: FamilySettingsRow \| null }` | `Cache-Control: no-store`. |
| `POST` | `/api/v1/companion/resolve` | `{ alert_id, status: 'CONFIRMED_SCAM' \| 'MARKED_SAFE' }` | `{ success: true, alert: AlertRow }` | **Human-in-the-Loop:** Tự động cập nhật ngược quyết định vào `url_cache` cho URL không phải tệp `.apk`/`.exe`. |
| `GET` / `PATCH` | `/api/v1/settings` | `?device_id=...` / `{ device_id?, protection_level?, elder_name?, companion_name?, pairing_code? }` | `FamilySettingsRow` | Tự khởi tạo cấu hình mặc định nếu `device_id` mới; ưu tiên `update()` để bắn sự kiện Realtime `UPDATE`. |
| `POST` | `/api/v1/tts` | `{ text }` (`<= 1.200` ký tự) | Binary `audio/mpeg` (`X-TTS-Cache: HIT \| MISS`) | RAM LRU Cache (100 mục) + gộp request đồng thời (`inFlightSyntheses`); chỉ tính rate limit `25 req/phút/IP` khi cache miss. |
| `GET` | `/manifest.webmanifest` | Sinh tự động từ `src/app/manifest.ts` | JSON chuẩn W3C Web App Manifest (`start_url: "/elder"`, `display: "standalone"`, `share_target`) | Cho phép cài PWA tràn màn hình và nhận chia sẻ trực tiếp từ Zalo/SMS trên Android. |

---

## 7. Hướng dẫn Cài đặt, Cấu hình & Triển khai

### 7.1. Bảng biến môi trường (`.env.local`)

> **Nguyên tắc bảo mật:** Không bao giờ đưa giá trị khóa bí mật vào mã nguồn hay tài liệu. File `.env.local` đã được loại trừ trong `.gitignore`.

| Tên biến môi trường | Bắt buộc | Phạm vi | Mục đích sử dụng |
| :--- | :---: | :---: | :--- |
| `GEMINI_API_KEY` | Có | Server-only | Khóa Google Gemini API gọi `gemini-3.5-flash-lite` (fallback `gemini-3.1-flash-lite`). |
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Client + Server | URL gốc của dự án Supabase (`https://<project-ref>.supabase.co`, không gắn `/rest/v1/`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Có* | Client + Server | Khóa công khai chuẩn mới của Supabase (`sb_publishable_...`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Dự phòng* | Client + Server | Tự động dùng làm fallback nếu không khai báo `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. |
| `SERPER_API_KEY` | Khuyến nghị | Server-only | Khóa API Serper.dev cho tìm kiếm Google tiếng Việt sạch. |
| `ELEVENLABS_API_KEY` | Có | Server-only | Khóa API ElevenLabs cho `POST /api/v1/tts` (`eleven_flash_v2_5`). |
| `ELEVENLABS_VOICE_ID` | Tùy chọn | Server-only | Mã giọng đọc ElevenLabs (mặc định: `EXAVITQu4vr4xnSDxMaL`). |
| `GOOGLE_GENAI_USE_VERTEXAI` | Tùy chọn | Server-only | Đặt `true` nếu chuyển SDK `@google/genai` sang Vertex AI. |

### 7.2. Lệnh chạy Local, Kiểm tra chất lượng & Đóng gói Mobile

```powershell
# 1. Cài đặt dependencies & chạy môi trường phát triển
npm install
npm run dev

# 2. Kiểm tra kiểu tĩnh TypeScript, ESLint & Build Production (14/14 routes)
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

Chi tiết quy trình bọc ứng dụng Android `.apk` (Default Browser `ACTION_VIEW` + Share Sheet `ACTION_SEND`) từ tệp [capacitor.config.json](file:///f:/VibeCode/CleanTap_MOMO/capacitor.config.json) được trình bày đầy đủ tại [HUONG_DAN_DONG_GOI_APK.md](file:///f:/VibeCode/CleanTap_MOMO/mobile/HUONG_DAN_DONG_GOI_APK.md).

---

## 8. Đích đến Kiến trúc Mobile App & Lộ trình Phát triển (18 tháng)

Điểm cốt lõi trong chiến lược sản phẩm của **Chạm Sạch** là **kiến trúc bất đối xứng 2 đầu (Asymmetric Dual-Endpoint Architecture)** — giải quyết triệt để bài toán phân phối ứng dụng thực tế tại Việt Nam:
- **Đầu Máy Bố/Mẹ (Android Default Browser `.apk` + PWA Share Target):** Bố mẹ không cần mở app trước khi bấm link. Nhờ cơ chế `Intent.ACTION_VIEW` (`http`/`https`) của Android được cấu hình sẵn trong `mobile/HUONG_DAN_DONG_GOI_APK.md`, Chạm Sạch tự động thức dậy đón chặn mọi đường link bấm từ Zalo/SMS mà **không cần xin quyền nhạy cảm** (*Accessibility Service* hay đọc trộm tin nhắn).
- **Đầu Máy Con/Cháu (MoMo Mini App — `MoMo Family Shield`):** Người trẻ rất ngại cài thêm một ứng dụng giám sát riêng lẻ. Việc đưa `CompanionDashboard` trở thành một **Mini App ngay bên trong siêu ứng dụng Ví MoMo** giúp tận dụng tệp hàng chục triệu người dùng sẵn có, kênh thông báo đẩy của MoMo và mở ra khả năng **liên kết bảo vệ giao dịch tài chính** (*Cooling-off Period* hoặc xác nhận kép gia đình khi Bố/Mẹ vừa chạm phải kịch bản giả mạo công an/ngân hàng).

```mermaid
flowchart LR
    subgraph G1["Giai đoạn 1 (0–3 tháng)\nAndroid Default Browser & Hybrid TTS"]
        APK["Đóng gói Android APK (Capacitor)\nACTION_VIEW Default Browser +\nACTION_SEND Share Sheet"]
        Pair["Ghép đôi QR / 6 số\n+ Supabase RLS + JWT"]
        HybTTS["Hybrid TTS (<200ms)\nStatic MP3 Offline + R2/Redis Cache"]
        Push["Push Notification\nFCM / APNs qua Webhook"]
    end

    subgraph G2["Giai đoạn 2 (3–9 tháng)\nMoMo Mini App & AI Đa phương thức"]
        MoMo["MoMo Mini App\n(MoMo Family Shield +\nTín hiệu trễ giao dịch lớn)"]
        Multi["Multimodal Vision AI\n(Quét ảnh chụp biên lai giả,\ngiấy triệu tập giả & VietQR độc hại)"]
        Crowd["Crowdsourced Threat DB\n(Đồng thuận CONFIRMED_SCAM ẩn danh)"]
    end

    subgraph G3["Giai đoạn 3 (9–18 tháng)\nQuy mô lớn, iOS & Tuân thủ NĐ 13"]
        TierAI["Tiered AI Pipeline\nTầng 1: Edge Rule/Cache\nTầng 2: Vietnamese SLM\nTầng 3: Frontier LLM (-90% phí)"]
        iOS["Mở rộng iOS\nSafari Web Extension +\nDNS Content Blocker"]
        Comp["Tuân thủ NĐ 13/2023/NĐ-CP\nE2EE + Tự xóa sau 30 ngày\n+ Open Anti-Scam API"]
    end

    G1 --> G2 --> G3
```

---

## 9. Hạn chế còn lại của bản Demo & Phương án nâng cấp lên Production

Sau đợt nâng cấp toàn diện vừa qua (đã giải quyết dứt điểm bài toán bóc link rút gọn chống Redirect-SSRF, chặn tên miền nhái Lớp 1B + leetspeak, kiểm tra tin nhắn OTP không link, Rate Limiting, PWA Share Target, TTL cache 7 ngày và học ngược từ Người đồng hành), hệ thống còn 4 điểm giới hạn môi trường Serverless/Demo đã có lộ trình xử lý rõ ràng:

| STT | Giới hạn hiện tại ở môi trường Demo | Ảnh hưởng thực tế | Phương án khắc phục khi lên Production |
| :---: | :--- | :--- | :--- |
| **1** | **Bộ nhớ đệm TTS & Rate Limiter lưu trên RAM (`globalThis`) của từng Serverless instance** | Khi Vercel mở rộng nhiều instance song song hoặc cold-start lại sau thời gian nghỉ, bộ đếm Rate Limit và cache âm thanh MP3 sẽ khởi tạo mới theo từng instance. | Chuyển Rate Limiter sang **Upstash Redis (`@upstash/ratelimit`)** và lưu file âm thanh MP3 đã tổng hợp lên **Supabase Storage / Cloudflare R2** (kết hợp gói âm thanh tĩnh offline trong APK). |
| **2** | **Đang tắt Supabase RLS để phục vụ Ban Giám Khảo trải nghiệm trực tuyến không cần đăng nhập** | Các trình duyệt dùng chung `DEFAULT_DEVICE_ID` (`demo-elder-device-01`) sẽ nhìn thấy chung luồng cảnh báo demo (trừ khi tạo mã riêng qua `?device_id=...`). | Kích hoạt **Supabase RLS Policies** gắn với xác thực MoMo OAuth / OTP số điện thoại và khóa ghi dữ liệu qua `SUPABASE_SERVICE_ROLE_KEY`. |
| **3** | **Trình trích xuất HTML (`resolveAndExtractSafeUrl`) không thực thi JavaScript phía client (CSR)** | Các trang phishing trắng hoàn toàn bằng SPA/obfuscated JS mà không có dấu hiệu ở URL/tên miền sẽ chủ yếu dựa vào đánh giá cấu trúc URL của Gemini. | Bổ sung worker chụp ảnh/render nhẹ (**Cloudflare Browser Rendering** hoặc **Playwright Worker**) cho nhóm URL mới chưa từng xuất hiện trong cache. |
| **4** | **Nhận diện giọng nói (`speech.ts`) dùng Web Speech API của trình duyệt** | Hoạt động rất tốt trên Chrome/Edge Android & Desktop nhưng phụ thuộc hỗ trợ của từng trình duyệt trên iOS cũ. | Khi đóng gói Capacitor Android/iOS, gắn plugin nhận diện giọng nói bản địa hoặc chuyển âm thanh ngắn về mô hình Speech-to-Text tiếng Việt chuyên biệt. |
