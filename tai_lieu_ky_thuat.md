# TÀI LIỆU ĐẶC TẢ KIẾN TRÚC & KỸ THUẬT HỆ THỐNG — CHẠM SẠCH (CLEANTAP)

> **Dự án:** Chạm Sạch (CleanTap) — Lá chắn mở link an toàn & Người đồng hành tin cậy dành cho người lớn tuổi tại Việt Nam  
> **Phiên bản tài liệu:** 1.0 (Khớp 100% với mã nguồn MVP hiện tại)  
> **Đối tượng đọc:** Ban Giám Khảo Kỹ Thuật (MoMo Hackathon) & Đội ngũ Kỹ sư phát triển  

---

## 1. Tổng quan sản phẩm & Bài toán kỹ thuật

### 1.1. Bài toán thực tế
Người lớn tuổi tại Việt Nam (55+ tuổi) thường ít tự duyệt web ngẫu nhiên mà chủ yếu bị tấn công lừa đảo qua 3 kênh phổ biến: cuộc gọi/tin nhắn Zalo (dụ cài tệp `.apk` giả mạo VNeID, Dịch vụ công, Công an, EVN), tin nhắn SMS giả ngân hàng yêu cầu nhập OTP/sinh trắc học, và quảng cáo mạng xã hội (dịch vụ thu hồi tiền treo, app đầu tư lãi suất cao theo ngày, thuốc gia truyền cam kết chữa khỏi 100%).

Dù kịch bản thao túng tâm lý đa dạng, **điểm nghẽn kỹ thuật chung** nằm ở hành động bấm vào một đường link lạ hoặc tìm kiếm một từ khóa rủi ro. Thay vì ép người lớn tuổi ghi nhớ hàng trăm dấu hiệu nhận diện, **Chạm Sạch (CleanTap)** đứng ra làm trạm kiểm soát 3 lớp ngay trước mắt họ bằng AI tiếng Việt theo thời gian thực.

### 1.2. Triết lý cốt lõi: Human-Centered & Privacy by Design
Hệ thống giải quyết bài toán tâm lý "sợ bị con cái kiểm soát" bằng 4 ràng buộc kỹ thuật trực tiếp trong mã nguồn:
1. **Không theo dõi lịch sử lướt web thông thường:** Mọi lượt truy cập `LOW` (an toàn) và tìm kiếm đời sống bình thường tuyệt đối không ghi vào bảng `alerts` và không đẩy sang máy người thân.
2. **Phân cấp cảnh báo 2 mức độ trao quyền:**
   - **Mức Trung bình (`MEDIUM` — điểm 40–74):** Tạm ẩn kết quả rủi ro, giải thích ngắn gọn tối đa 2 câu và hiện nút **"Gửi nhờ [Tên con] xem giúp"**. Hệ thống **không tự báo lén**; quyền chia sẻ nằm hoàn toàn ở người lớn tuổi.
   - **Mức Nguy hiểm Cao (`HIGH` — điểm 75–100):** Chặn cứng đường link/tệp `.apk`, tự động đọc cảnh báo bằng giọng nữ tiếng Việt và **hiển thị thông báo công khai ngay trên màn hình bố mẹ** rằng hệ thống đang báo cho người con gọi hỗ trợ. Nội dung gửi sang máy con chỉ nêu loại rủi ro (và ẩn từ khóa riêng tư đối với tìm kiếm rủi ro cao).
3. **Ngôn ngữ bảo vệ trung tính & giữ thể diện:** Mọi phản hồi AI dùng xưng hô ấm áp (`"bác"`), không dùng thuật ngữ kỹ thuật (*phishing, malware, domain*), không vu khống mà dùng cụm từ *"có dấu hiệu rủi ro tài chính cao"*, đồng thời sinh kèm **AI Empathy Script** gợi ý con cái gọi điện hỏi thăm khéo léo, tránh trách mắng.
4. **Thiết kế chuẩn Accessibility cho người cao tuổi:** Nền sáng dịu mắt (`#F8FAFC` / `#FAF9F6`), chữ tối thiểu `18px–23px`, vùng chạm nút bấm `>= 52px–60px`, màu Xanh Ngọc (`#0D9488`) & Cam Cảnh Báo (`#EA580C`), loại bỏ hoàn toàn Dark Mode và màu đỏ chói gây hoảng loạn.

### 1.3. Kiến trúc 2 giao diện song song trong cùng 1 Codebase
Dự án triển khai mô hình **Fullstack Next.js (1 codebase duy nhất)** với 2 route phục vụ 2 mục tiêu rõ ràng:

| Route | Component gốc | Mục đích & Đối tượng sử dụng |
| :--- | :--- | :--- |
| **`/`** | `src/app/page.tsx` → `SplitViewWorkspace.tsx` | **Giao diện Split-View Demo 2 vai trò** dành cho Ban Giám Khảo trải nghiệm trực tuyến trong 30 giây: gồm thanh trên cùng `DemoScenarioBar` (7 nút kịch bản test + công tắc Cơ bản/Nghiêm ngặt), cột trái `ElderPhoneView` (khung điện thoại mô phỏng) và cột phải `CompanionDashboard` (nhận cảnh báo Realtime). Trên màn hình di động (`< lg`), tự chuyển thành 2 tab chuyển đổi mà vẫn giữ cả 2 panel mounted để duy trì kết nối Realtime. |
| **`/elder`** | `src/app/elder/page.tsx` → `StandaloneElderApp.tsx` | **Giao diện ứng dụng di động độc lập dành cho Máy Bố/Mẹ**: hiển thị tràn màn hình (`min-h-dvh`), không khung điện thoại giả, không thanh kịch bản BGK, tự đồng bộ chế độ bảo vệ Realtime từ `family_settings` và hỗ trợ sẵn tham số deep-link **`/elder?url=...`** chuẩn bị cho bước bọc Android `.apk` (Intent Filter `ACTION_VIEW`). |

---

## 2. Kiến trúc hệ thống (System Architecture)

### 2.1. Sơ đồ kiến trúc tổng thể

```mermaid
flowchart TB
    subgraph ClientLayer["Lớp Giao diện Người dùng (Next.js Client Components)"]
        SplitView["Route / — SplitViewWorkspace\n(DemoScenarioBar + 2 cột song song)"]
        ElderStandalone["Route /elder — StandaloneElderApp\n(Tràn màn hình + nhận deep-link ?url=)"]
        ElderUI["ElderPhoneView\n(Smart Omni-bar, Safe Link Shield, Vùng Xanh)"]
        VoiceHook["useVietnameseTTS + speech.ts\n(HTML5 Audio Blob Cache + Web Speech STT)"]
        CompanionUI["CompanionDashboard\n(Realtime Feed, AlertCard, CallElderModal)"]
    end

    subgraph ApiLayer["Next.js 16 App Router API Layer (/api/v1/*)"]
        UrlApi["POST /api/v1/analyze-url\n(Lớp 1 Rule/Whitelist -> Cache -> HTML + AI)"]
        SearchApi["POST /api/v1/analyze-search\n(Cache -> AI + Privacy Policy -> Serper)"]
        HelpApi["POST /api/v1/companion/request-help"]
        AlertsApi["GET /api/v1/companion/alerts\nPOST /api/v1/companion/resolve"]
        SettingsApi["GET & PATCH /api/v1/settings"]
        TtsApi["POST /api/v1/tts\n(In-memory LRU Cache + In-flight Dedupe)"]
    end

    subgraph CoreLib["Lõi Xử lý Nghiệp vụ (src/lib/*)"]
        ShieldLib["shield.ts\n(normalizeUrl, Layer 1, SSRF-safe HTML Fetch,\nHeuristic Fallback, url_cache)"]
        GeminiLib["gemini.ts\n(@google/genai Structured JSON Output)"]
        SerperLib["serper.ts\n(Google VN Search + lọc .apk/.exe)"]
        SupabaseLib["supabase.ts\n(Typed Browser Singleton & Server Client)"]
    end

    subgraph ExternalServices["Dịch vụ AI & Tìm kiếm Ngoài"]
        Gemini["Google Gemini API\ngemini-3.5-flash-lite -> gemini-3.1-flash-lite"]
        Serper["Serper.dev API\n(gl: vn, hl: vi)"]
        ElevenLabs["ElevenLabs TTS API\neleven_flash_v2_5 (vi, Sarah)"]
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
    SplitView --> SettingsApi
    ElderStandalone --> SettingsApi

    UrlApi --> ShieldLib
    UrlApi --> GeminiLib
    SearchApi --> ShieldLib
    SearchApi --> GeminiLib
    SearchApi --> SerperLib
    HelpApi --> SupabaseLib
    AlertsApi --> SupabaseLib
    SettingsApi --> SupabaseLib
    ShieldLib --> SupabaseLib

    GeminiLib --> Gemini
    SerperLib --> Serper
    TtsApi --> ElevenLabs
    SupabaseLib <--> PG
    PG --> RT
    RT -.->|"WebSocket Push tức thì"| CompanionUI
    RT -.->|"Đồng bộ chế độ bảo vệ"| SplitView
    RT -.->|"Đồng bộ chế độ bảo vệ"| ElderStandalone
```

### 2.2. Sơ đồ tuần tự (Sequence Diagram) — Luồng xử lý khi người lớn tuổi mở/dán link lừa đảo

```mermaid
sequenceDiagram
    autonumber
    actor Elder as "Người lớn tuổi (ElderPhoneView)"
    participant API as "Next.js API (/api/v1/analyze-url)"
    participant Shield as "Lớp 1 & HTML Extractor (shield.ts)"
    participant DB as "Supabase PostgreSQL (url_cache / alerts)"
    participant AI as "Gemini API (3.5 -> 3.1 Flash Lite)"
    participant TTS as "TTS API (/api/v1/tts -> ElevenLabs)"
    participant RT as "Supabase Realtime"
    actor Comp as "Người đồng hành (CompanionDashboard)"

    Elder->>API: POST /api/v1/analyze-url { url, device_id, protection_level }
    API->>Shield: normalizeUrl(url) & evaluateLayer1Url()

    alt Khớp Lớp 1 (.apk/.exe ngoài Google Play)
        Shield-->>API: HIGH (98), RULE_LAYER_1 (<10ms)
    else Khớp Lớp 1 (Whitelist chính thống)
        Shield-->>API: LOW (5), WHITELIST (<10ms)
    else Không khớp Lớp 1
        API->>DB: SELECT * FROM url_cache WHERE input_value = normalizedUrl
        alt Cache HIT
            DB-->>API: Trả kết quả đã lưu (source: CACHE)
        else Cache MISS
            API->>Shield: extractSafeHtmlText(url, timeout <= 3000ms, cap 100KB)
            Shield-->>API: Văn bản trang đích (hoặc undefined nếu lỗi mạng/DNS)
            API->>AI: analyzeWithGemini(URL + extractedText, JSON Schema)
            alt Gemini thành công
                AI-->>API: AIAnalysisResult (8 trường JSON chuẩn)
                API->>DB: UPSERT url_cache (onConflict: input_value)
            else Gemini lỗi/quá tải 503
                API->>Shield: buildHeuristicFallbackAnalysis() (FALLBACK_SAFE)
                Shield-->>API: AIAnalysisResult dự phòng theo quy tắc tiếng Việt
            end
        end
    end

    opt Nếu risk_level === "HIGH"
        API->>DB: INSERT INTO alerts (alert_type: HIGH_RISK_BLOCKED, status: PENDING)
        DB-->>RT: Phát sự kiện postgres_changes (INSERT)
        RT-->>Comp: Đẩy AlertRow tức thì (Toast + thẻ cảnh báo + AI Empathy Script)
    end

    API-->>Elder: Trả về AnalyzeUrlResponse (risk_score, explanation, latency_ms)

    opt Nếu kết quả là HIGH (Chặn cứng)
        Elder->>Elder: Hiển thị Tấm khiên Cam + thông báo công khai đã báo con
        Elder->>TTS: POST /api/v1/tts { text: friendly_explanation_elder }
        alt Server RAM Cache HIT
            TTS-->>Elder: audio/mpeg ngay lập tức (0 credit)
        else Server RAM Cache MISS
            TTS->>TTS: Gọi ElevenLabs eleven_flash_v2_5 (vi) & lưu Map<string, Buffer>
            TTS-->>Elder: audio/mpeg
        end
        Elder->>Elder: Phát giọng đọc trấn an qua new Audio(objectUrl)
    end

    opt Người đồng hành xử lý cảnh báo
        Comp->>DB: POST /api/v1/companion/resolve { alert_id, status: CONFIRMED_SCAM | MARKED_SAFE }
        DB-->>RT: Phát sự kiện UPDATE đồng bộ đa thiết bị
    end
```

---

## 3. Stack công nghệ & Thư viện sử dụng

Toàn bộ phiên bản dưới đây được trích xuất chính xác từ tệp `package.json` hiện tại của dự án:

| Công nghệ / Thư viện | Phiên bản (`package.json`) | Vai trò trong dự án | Lý do lựa chọn |
| :--- | :--- | :--- | :--- |
| **Next.js** | `16.4.6` | Framework Fullstack (App Router, Turbopack, API Routes, Cache Components) | Gom Frontend + Backend API trong 1 codebase duy nhất, deploy tức thì lên Vercel không bị server ngủ đông. |
| **React / React DOM** | `19.3.0` | Thư viện xây dựng giao diện tương tác Client & Server Components | Tối ưu khả năng phản hồi UI và tương thích chuẩn với Next.js 16. |
| **TypeScript** | `^5` | Kiểm tra kiểu dữ liệu tĩnh chế độ `strict: true` | Đồng bộ hợp đồng dữ liệu xuyên suốt từ Database Supabase → API DTO → AI Schema → React Props thông qua `src/types/index.ts`. |
| **TailwindCSS & `@tailwindcss/turbopack`** | `4.3.3` | Hệ thống styling utility-first & CSS `@theme inline` tokens | Thiết kế nhanh phong cách tối giản Apple Health / MoMo, dễ chuẩn hóa màu sắc Accessibility (`#0D9488`, `#EA580C`, `#F8FAFC`). |
| **Lucide React** | `^1.79.0` | Bộ biểu tượng vector chuẩn Accessibility | Biểu tượng rõ nét, đồng nhất, nhẹ bundle, giúp người lớn tuổi nhận diện chức năng trực quan không cần đọc nhiều chữ. |
| **`@google/genai`** | `^3.6.1` | SDK chính thức gọi Google Gemini API | Hỗ trợ Structured JSON Output (`responseSchema` + `Type` enum), tương thích khóa Gemini Developer API mới nhất và model `gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`. |
| **`@supabase/supabase-js`** | `^2.119.2` | Client kết nối PostgreSQL & Supabase Realtime WebSocket | Cung cấp cơ sở dữ liệu quan hệ + kênh Realtime `postgres_changes` miễn phí, độ trễ thấp (Region Singapore). |
| **Serper.dev REST API** | Native `fetch` | Tìm kiếm Google tiếng Việt sạch (`gl: "vn"`, `hl: "vi"`) | Trả về kết quả Google thực tế, nhanh, miễn phí 2.500 lượt, dễ lọc sạch kết quả `.apk`/`.exe`. |
| **ElevenLabs REST API** | Native `fetch` | Tổng hợp giọng nữ tiếng Việt tự nhiên (`eleven_flash_v2_5`) | Độ trễ thấp, phát âm tiếng Việt tự nhiên và nhẹ nhàng hơn hẳn Web Speech API mặc định trên trình duyệt. |
| **ESLint & `eslint-config-next`** | `^9` / `16.4.6` | Kiểm tra chất lượng mã nguồn & quy tắc React Hooks/Compiler | Phát hiện sớm lỗi render không ổn định (như `Date.now()` khi prerender với `cacheComponents: true`). |

> **Ghi chú về cấu hình dự án hiện tại:**
> - `next.config.ts`: Đang bật `cacheComponents: true`, `partialPrefetching: true`, và loader `@tailwindcss/turbopack` cho tệp `.css`.
> - `tsconfig.json`: Bật `strict: true`, path alias `@/*` trỏ vào `./src/*`.
> - **Capacitor / Android Native:** Hiện **chưa** cài gói `@capacitor/*` hay thư mục `android/` trong codebase MVP; tuy nhiên route `/elder` (hỗ trợ `?url=`) và `.gitignore` (`/android/...`, `*.apk`, `*.aab`) đã được chuẩn bị sẵn cho Giai đoạn 1.

---

## 4. Cấu trúc mã nguồn & Các module cốt lõi

### 4.1. Cây thư mục thực tế của `src/`

```text
src/
├── types/
│   └── index.ts                                # Toàn bộ kiểu dữ liệu: Supabase Database, AIAnalysisResult, API DTOs, DemoScenario
├── lib/
│   ├── supabase.ts                             # Typed Supabase client (Browser Realtime singleton & Server stateless client)
│   ├── gemini.ts                               # Cấu hình @google/genai, System Prompt, JSON Schema, chuỗi fallback model
│   ├── shield.ts                               # Chuẩn hóa URL, Lớp 1 (.apk/Whitelist), HTML Extractor, url_cache, Heuristic fallback
│   └── serper.ts                               # Client gọi Serper.dev VN, lọc link .apk/.exe & fallback nguồn báo chính thống
├── app/
│   ├── layout.tsx                              # RootLayout: lang="vi", font Be Vietnam Pro, metadata ứng dụng
│   ├── globals.css                             # Tailwind v4 @theme inline tokens (#0D9488, #EA580C, #FAF9F6)
│   ├── page.tsx                                # Trang chủ `/` -> render SplitViewWorkspace
│   ├── elder/
│   │   └── page.tsx                            # Route độc lập `/elder` -> render StandaloneElderApp
│   └── api/v1/
│       ├── analyze-url/route.ts                # POST: Phân tích URL 3 lớp & ghi cảnh báo HIGH
│       ├── analyze-search/route.ts             # POST: Kiểm duyệt từ khóa + Privacy Policy + Serper.dev
│       ├── settings/route.ts                   # GET/PATCH: Đọc & đồng bộ cấu hình gia đình (BASIC/STRICT)
│       ├── tts/route.ts                        # POST: ElevenLabs eleven_flash_v2_5 + RAM LRU cache
│       └── companion/
│           ├── alerts/route.ts                 # GET: Lấy 30 cảnh báo mới nhất + family_settings
│           ├── request-help/route.ts           # POST: Ghi yêu cầu ELDER_HELP_REQUEST khi bố mẹ bấm nhờ con
│           └── resolve/route.ts                # POST: Cập nhật CONFIRMED_SCAM hoặc MARKED_SAFE
└── components/
    ├── SplitViewWorkspace.tsx                  # Khung Split-View Desktop (412px | 1fr) & Tab Mobile, sync family_settings Realtime
    ├── demo/
    │   ├── scenarios.ts                        # Mảng DEMO_SCENARIOS khớp 7 kịch bản test mẫu PRD Mục 7.3
    │   └── DemoScenarioBar.tsx                 # Thanh 7 nút kịch bản nhanh + công tắc Cơ bản/Nghiêm ngặt
    ├── elder/
    │   ├── ElderPhoneView.tsx                  # Toàn bộ UI Máy Bố/Mẹ (Onboarding 10s, Home Smart Omni-bar, Scanning, Cảnh báo)
    │   ├── StandaloneElderApp.tsx              # Wrapper tràn màn hình cho `/elder`, đọc `?url=` & đồng bộ Realtime
    │   ├── useVietnameseTTS.ts                 # Hook gọi /api/v1/tts, phát HTML5 Audio & Blob URL cache
    │   └── speech.ts                           # Wrapper Web Speech Recognition (`vi-VN`) cho nút Micro tìm kiếm
    └── companion/
        ├── CompanionDashboard.tsx              # Bảng điều khiển Người đồng hành, Supabase Realtime INSERT/UPDATE/DELETE
        ├── AlertCard.tsx                       # Thẻ cảnh báo + hộp "Gợi ý cách trò chuyện" (#F0FDFA) + nút xử lý
        ├── CallElderModal.tsx                  # Modal cuộc gọi mô phỏng có đồng hồ MM:SS + Teleprompter AI Empathy Script
        └── utils.ts                            # Ánh xạ danh mục tiếng Việt, thời gian tương đối, làm sạch target_value
```

### 4.2. Phân tích trách nhiệm các nhóm module cốt lõi

#### A. Nhóm Giao diện Máy Bố/Mẹ (`src/components/elder/**`)
- **`ElderPhoneView.tsx`:** Quản lý máy trạng thái 5 màn hình (`HOME`, `SCANNING`, `URL_RESULT`, `SEARCH_RESULT`, `ERROR`) cộng lớp phủ **Voice Onboarding 10 giây** (`showOnboarding`).
  - Hỗ trợ prop `standalone?: boolean` để tái sử dụng 100% logic cho cả khung điện thoại `400px` trên `/` lẫn giao diện tràn màn hình trên `/elder`.
  - **Thanh Trợ lý Thông minh hợp nhất (`detectSmartInput`):** Gộp tìm kiếm và kiểm tra link vào 1 ô nhập duy nhất. Hàm `detectSmartInput()` tự trích xuất `https?://...` ngay cả khi người lớn tuổi dán nguyên tin nhắn Zalo/SMS, nhận diện tên miền (`.com`, `.vn`, `.xyz`, `.net`, `.gov`...) và đuôi `.apk`/`.exe` để tự định tuyến sang `/api/v1/analyze-url`; ngược lại chạy `/api/v1/analyze-search`.
  - **Tối ưu hiển thị không cuộn ở màn hình Nguy hiểm Cao:** Rút gọn địa chỉ hiển thị chỉ còn tên miền chính (`extractDisplayDomain`), gói gọn Icon khiên + 2 câu giải thích + nút Nghe lại + thông báo công khai đã báo cho con + nút **"Quay về an toàn"** trong đúng 1 khung màn hình (`scrollHeight <= clientHeight`).
  - **Chống race condition:** Dùng `AbortController` + biến đếm tuần tự `requestSeqRef` để hủy ngay kết quả cũ nếu người dùng bấm liên tiếp nhiều kịch bản.
- **`StandaloneElderApp.tsx`:** Khi mở `/elder?url=<link>`, đọc `window.location.search` và đẩy `externalTrigger` vào `ElderPhoneView` để tự động quét ngay; đồng thời subscribe Realtime trên `family_settings` để nhận cập nhật chế độ `BASIC`/`STRICT` từ máy con.
- **`speech.ts`:** Bao bọc `SpeechRecognition` / `webkitSpeechRecognition` (`lang = 'vi-VN'`) cho nút Micro **"Bấm để nói"** với thông báo lỗi tiếng Việt thân thiện khi chưa cấp quyền micro hoặc trình duyệt chưa hỗ trợ.

#### B. Nhóm Hệ thống Giọng đọc (`useVietnameseTTS.ts` & `src/app/api/v1/tts/route.ts`)
- **Kiến trúc Cache 2 tầng tiết kiệm tối đa chi phí ElevenLabs:**
  1. **Tầng Client (`useVietnameseTTS.ts`):** Lưu `Map<string, string>` (tối đa 30 `Blob URL` dạng LRU ở module scope). Khi bấm nghe lại cùng một đoạn thông báo trong phiên làm việc, trình duyệt phát lại tức thì (`< 5ms`) mà **không gọi mạng**.
  2. **Tầng Server (`src/app/api/v1/tts/route.ts`):** Lưu `Map<string, Buffer>` trên `globalThis.__cleantapElevenLabsCache` (tối đa 100 mục, khóa `${voiceId}:${normalizedText}`) kèm `inFlightSyntheses` gộp các request đồng thời cho cùng một văn bản.
- **Điều phối phát âm thanh sạch:** Mỗi lần gọi `speak(text)` sẽ lập tức gọi `stop()` để dừng thẻ `HTMLAudioElement` đang phát và abort request cũ; tự động bỏ qua `NotAllowedError` nếu trình duyệt chặn autoplay khi chưa có tương tác người dùng.

#### C. Nhóm Giao diện Người đồng hành (`src/components/companion/**`)
- **`CompanionDashboard.tsx`:**
  - Thiết kế tinh gọn tối đa 2 dòng Header (trạng thái bảo vệ + chấm xanh Realtime + mã ghép đôi copy được + công tắc `Cơ bản`/`Nghiêm ngặt` + dòng Cam kết Quyền riêng tư) và 1 hàng chỉ số ngang (`Chờ xử lý`, `Đã chặn`, `Đã mở khóa`) đóng vai trò bộ lọc trực tiếp, dành ~70% diện tích cho danh sách cảnh báo.
  - Quản lý trạng thái xử lý lạc quan (*Optimistic UI*) khi bấm **"Giữ chặn (Lừa đảo)"** hoặc **"Mở khóa (An toàn)"**, tự hoàn tác (*rollback*) nếu API trả lỗi.
- **`AlertCard.tsx` & `utils.ts`:** Phân biệt trực quan `HIGH_RISK_BLOCKED` vs `ELDER_HELP_REQUEST`; làm sạch `target_value` bằng `formatTargetSnippet()` (loại bỏ ký tự điều khiển, cắt query string nhạy cảm và **không render thẻ `<a>` bấm trực tiếp** để tránh người con vô tình bấm nhầm link lừa đảo); hiển thị nổi bật hộp **"Gợi ý cách trò chuyện"** nền xanh ngọc nhạt `#F0FDFA`.
- **`CallElderModal.tsx`:** Mô phỏng cuộc gọi kèm đồng hồ đếm thời gian `MM:SS`, nút bật/tắt mic & loa ngoài, và ghim thẻ **Teleprompter AI Empathy Script** cùng 3 nguyên tắc vàng (Hỏi thăm bình tĩnh — Không trách mắng — Trấn an đã an toàn).

#### D. Lớp Kết nối Supabase & Realtime (`src/lib/supabase.ts`)
- **Định kiểu an toàn với `@supabase/supabase-js` v2.119:** Sử dụng mapped type `SupabaseDatabase` chuyển đổi từ `Database` trong `src/types/index.ts` giúp `.from().select()/insert()/update()/upsert()` suy diễn chính xác kiểu dữ liệu dưới TypeScript strict.
- **Chuẩn hóa URL & linh hoạt biến môi trường:** `normalizeSupabaseUrl()` tự động cắt bỏ đuôi `/rest/v1/` hoặc dấu `/` thừa phòng trường hợp cấu hình nhầm làm hỏng WebSocket Realtime; ưu tiên đọc `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` và tự động fallback sang `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Quản lý kênh Realtime:** `CompanionDashboard` lắng nghe `INSERT`, `UPDATE`, `DELETE` trên `public.alerts` (lọc `device_id=eq.${effectiveDeviceId}`); `SplitViewWorkspace` và `StandaloneElderApp` lắng nghe `UPDATE`/`INSERT` trên `public.family_settings`. Toàn bộ kênh đều dọn dẹp bằng `supabaseClient.removeChannel(channel)` khi unmount.

---

## 5. Thiết kế Cơ sở dữ liệu & Cơ chế Quyền riêng tư

### 5.1. Cấu trúc 3 bảng PostgreSQL trên Supabase

> **Lưu ý hiện trạng:** Các lệnh DDL SQL được lưu chuẩn hóa trong `PRD.md` (Mục 8.2) và `README.md` (Mục 6), đã triển khai trực tiếp trên Supabase PostgreSQL (không lưu file `.sql` rời trong thư mục gốc).

#### 1. Bảng `public.family_settings` (Cấu hình gia đình & ghép đôi)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính bản ghi |
| `device_id` | `TEXT` | `UNIQUE NOT NULL` | Định danh thiết bị máy bố/mẹ (mặc định bản demo: `'demo-elder-device-01'`) |
| `elder_name` | `TEXT` | `DEFAULT 'Mẹ'` | Tên xưng hô hiển thị trên giao diện và cảnh báo |
| `companion_name` | `TEXT` | `DEFAULT 'Minh (Con trai)'` | Tên Người đồng hành hiển thị trên nút nhờ giúp & thông báo công khai |
| `pairing_code` | `TEXT` | `DEFAULT '886622'` | Mã ghép đôi 6 số giữa máy bố mẹ và máy con |
| `protection_level` | `TEXT` | `DEFAULT 'STRICT'`, `CHECK IN ('BASIC', 'STRICT')` | Chế độ bảo vệ: `BASIC` (chỉ chặn `HIGH`) / `STRICT` (lọc cả `MEDIUM`) |
| `updated_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Thời điểm cập nhật cấu hình gần nhất |

#### 2. Bảng `public.url_cache` (Bộ nhớ đệm phân tích AI dùng chung)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính |
| `input_value` | `TEXT` | `UNIQUE NOT NULL` | URL đã chuẩn hóa hoặc từ khóa tìm kiếm chữ thường |
| `input_type` | `TEXT` | `NOT NULL`, `CHECK IN ('URL', 'SEARCH')` | Phân loại đầu vào |
| `risk_score` | `INTEGER` | `NOT NULL` | Điểm rủi ro `0–100` |
| `risk_level` | `TEXT` | `NOT NULL`, `CHECK IN ('LOW', 'MEDIUM', 'HIGH')` | Mức độ rủi ro |
| `category` | `TEXT` | `NOT NULL` | Nhóm kịch bản (vd: `FAKE_GOVERNMENT_APK`, `FAKE_BANK_PHISHING`, `SAFE`...) |
| `is_apk_or_malware` | `BOOLEAN` | `DEFAULT FALSE` | Đánh dấu liên kết tải tệp cài đặt/mã độc |
| `action` | `TEXT` | `NOT NULL`, `CHECK IN ('ALLOW', 'WARN_AND_OFFER_HELP', 'BLOCK_AND_NOTIFY_COMPANION')` | Hành động hệ thống bắt buộc |
| `friendly_explanation_elder` | `TEXT` | `NOT NULL` | Lời giải thích tối đa 2 câu dành cho người lớn tuổi |
| `companion_alert_title` | `TEXT` | Nullable | Tiêu đề cảnh báo ngắn gọn cho người đồng hành |
| `companion_empathy_tip` | `TEXT` | Nullable | Gợi ý cách trò chuyện thấu cảm |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Thời điểm ghi cache |

#### 3. Bảng `public.alerts` (Trung tâm cảnh báo & yêu cầu hỗ trợ Realtime)
| Cột | Kiểu dữ liệu | Ràng buộc / Mặc định | Vai trò |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY`, `gen_random_uuid()` | Khóa chính |
| `device_id` | `TEXT` | `NOT NULL`, `DEFAULT 'demo-elder-device-01'` | Liên kết logic tới `family_settings.device_id` |
| `alert_type` | `TEXT` | `NOT NULL`, `CHECK IN ('HIGH_RISK_BLOCKED', 'ELDER_HELP_REQUEST')` | Phân biệt cảnh báo chặn khẩn cấp và yêu cầu bố mẹ chủ động nhờ |
| `target_value` | `TEXT` | `NOT NULL` | URL bị chặn hoặc chuỗi đã ẩn danh với tìm kiếm rủi ro cao |
| `risk_score` | `INTEGER` | `DEFAULT 0` | Điểm rủi ro `0–100` |
| `risk_level` | `TEXT` | `NOT NULL`, `CHECK IN ('LOW', 'MEDIUM', 'HIGH')` | Mức độ rủi ro |
| `category` | `TEXT` | `NOT NULL` | Mã nhóm rủi ro |
| `title` | `TEXT` | `NOT NULL` | Tiêu đề hiển thị trên thẻ cảnh báo |
| `empathy_tip` | `TEXT` | Nullable | Gợi ý cách trò chuyện từ AI |
| `status` | `TEXT` | `DEFAULT 'PENDING'`, `CHECK IN ('PENDING', 'CONFIRMED_SCAM', 'MARKED_SAFE')` | Trạng thái xử lý của Người đồng hành |
| `created_at` | `TIMESTAMPTZ` | `DEFAULT NOW()` | Thời điểm phát sinh cảnh báo |

### 5.2. Cơ chế liên kết không cần đăng nhập & Supabase Realtime
- **Không bắt người lớn tuổi tạo tài khoản/mật khẩu:** Thay vì luồng đăng ký email/OTP dễ gây lúng túng, mỗi thiết bị máy bố mẹ được gán một `device_id` gắn với một `pairing_code` 6 số (`886622` ở bản demo). Con cái chỉ cần nhập mã 6 số để liên kết gia đình.
- **Kích hoạt Realtime:** Hai bảng `public.alerts` và `public.family_settings` đã được đưa vào publication `supabase_realtime` (`ALTER PUBLICATION supabase_realtime ADD TABLE ...`). Bảng `url_cache` không bật Realtime để tránh phát sinh lưu lượng không cần thiết.
- **Bảo vệ quyền riêng tư ở tầng dữ liệu:** Không có bất kỳ bảng `browsing_history` hay `search_history` nào trong cơ sở dữ liệu. Đặc biệt trong `POST /api/v1/analyze-search`, nếu từ khóa ở mức `HIGH`, giá trị `target_value` ghi vào `alerts` bị che thành chuỗi cố định `"[Từ khóa tìm kiếm có dấu hiệu rủi ro cao — đã ẩn chi tiết riêng tư]"`.

### 5.3. Trạng thái RLS hiện tại & Phương án siết chặt lên Production
- **Hiện trạng bản MVP Demo:** Row Level Security (RLS) đang được **tắt** trên 3 bảng để Ban Giám Khảo truy cập và kiểm thử trực tiếp không vướng rào cản đăng nhập.
- **Phương án siết chặt cho Production:**
  1. Bật `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` trên cả 3 bảng.
  2. Chuyển toàn bộ thao tác ghi `url_cache` và `alerts` sang sử dụng **Supabase Service Role Key** ở phía Next.js Backend (không cho client ghi trực tiếp).
  3. Tạo bảng `family_members(user_id, device_id, role)` gắn với Supabase Auth JWT (hoặc MoMo OAuth token) và áp dụng RLS policy cho phép client chỉ `SELECT` / `SUBSCRIBE` các bản ghi `alerts` và `family_settings` thuộc `device_id` mà tài khoản `auth.uid()` đã ghép đôi hợp lệ:
     ```sql
     CREATE POLICY "Companion reads paired device alerts"
     ON public.alerts FOR SELECT
     USING (
       EXISTS (
         SELECT 1 FROM public.family_members fm
         WHERE fm.device_id = alerts.device_id
           AND fm.user_id = auth.uid()
       )
     );
     ```

---

## 6. Đặc tả API Endpoints & Luồng xử lý AI

### 6.1. Bảng tổng hợp toàn bộ 7 API Route hiện có (`src/app/api/v1/**`)

Tất cả các API dữ liệu đều gắn header `Cache-Control: no-store` để tương thích với `cacheComponents: true` của Next.js 16 và đảm bảo dữ liệu thời gian thực luôn mới nhất.

| Method | Endpoint | Input JSON / Query | Output chính | Mã lỗi & Cơ chế Fallback |
| :---: | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/analyze-url` | `{ url: string, device_id?: string, protection_level?: 'BASIC' \| 'STRICT' }` | `AnalyzeUrlResponse` (8 trường AI + `normalized_url`, `source`, `model_used?`, `alert_created`, `alert_id?`, `latency_ms`) | `400` nếu URL sai định dạng/scheme lạ (`javascript:`, `data:`). HTML fetch lỗi/timeout 3s vẫn tiếp tục phân tích URL. Nếu cả 2 model Gemini lỗi → fallback `buildHeuristicFallbackAnalysis()` (`source: 'FALLBACK_SAFE'`, không lưu đè cache). |
| `POST` | `/api/v1/analyze-search` | `{ query: string, device_id?: string, protection_level?: 'BASIC' \| 'STRICT' }` | `AnalyzeSearchResponse` (`query`, `analysis`, `results: SearchResultItem[]`, `source`, `model_used?`, `alert_created`, `alert_id?`, `latency_ms`) | `400` nếu query rỗng. Gemini lỗi → `FALLBACK_SAFE`. Serper.dev lỗi/timeout 5s → fallback 3 nguồn tra cứu tin cậy (`VnExpress`, `Tuổi Trẻ`, `Wikipedia`). |
| `POST` | `/api/v1/companion/request-help` | `{ device_id?, target_value, input_type?, risk_score?, risk_level?, category?, title?, empathy_tip? }` | `201 Created`: `{ success: true, alert: AlertRow }` (`alert_type: 'ELDER_HELP_REQUEST'`) | `400` nếu thiếu `target_value`; `500` nếu lỗi ghi DB. Tự điền `title` và `empathy_tip` mẫu thân thiện nếu thiếu. |
| `GET` | `/api/v1/companion/alerts` | Query `?device_id=...` (mặc định `demo-elder-device-01`) | `{ alerts: AlertRow[] (30 mới nhất), settings: FamilySettingsRow \| null }` | `500` nếu truy vấn `alerts` thất bại; lỗi đọc `settings` chỉ ghi warn và trả `settings: null`. |
| `POST` | `/api/v1/companion/resolve` | `{ alert_id: string, status: 'CONFIRMED_SCAM' \| 'MARKED_SAFE' }` | `{ success: true, alert: AlertRow }` | `400` nếu thiếu `alert_id` hoặc `status` không hợp lệ; `404` nếu không tìm thấy bản ghi; `500` nếu lỗi DB. |
| `GET` | `/api/v1/settings` | Query `?device_id=...` | `FamilySettingsRow` | Tự động khởi tạo bản ghi mặc định (`Mẹ`, `Minh (Con trai)`, `886622`, `STRICT`) bằng `upsert` nếu `device_id` chưa tồn tại. |
| `PATCH` | `/api/v1/settings` | `{ device_id?, protection_level?, elder_name?, companion_name?, pairing_code? }` | `FamilySettingsRow` đã cập nhật | `400` nếu `protection_level` khác `BASIC`/`STRICT`. Ưu tiên `update()` trước để kích hoạt sự kiện `UPDATE` trên Supabase Realtime, fallback `upsert()` nếu chưa có dòng. |
| `POST` | `/api/v1/tts` | `{ text: string }` (tối đa 1.200 ký tự) | Binary `audio/mpeg` + headers `X-TTS-Provider`, `X-TTS-Model`, `X-TTS-Voice`, `X-TTS-Cache` (`HIT`/`MISS`) | `400` nếu `text` rỗng; `500` nếu thiếu `ELEVENLABS_API_KEY`; `502` nếu ElevenLabs lỗi/timeout 12s (không fallback sang Google Translate TTS). |

### 6.2. Cơ chế tối ưu chi phí, độ trễ & độ chính xác AI

1. **Quy trình lọc 3 lớp cho URL (`src/lib/shield.ts` + `analyze-url/route.ts`):**
   - **Lớp 1 tức thì (`< 10ms`, chi phí 0đ):**
     - `isDirectInstallerUrl()`: Chặn mọi URL tải `.apk`/`.exe` ngoài `play.google.com` (kể cả tham số `?file=VNeID.apk`) → trả ngay `risk_score: 98`, `risk_level: 'HIGH'`, phân loại `FAKE_GOVERNMENT_APK` hoặc `MALWARE_APK_DOWNLOAD`.
     - `isWhitelistedHostname()`: Chỉ khớp chính xác tên miền gốc hoặc tên miền con hợp lệ (`hostname === domain || hostname.endsWith('.' + domain)`) cho 5 tên miền chính thống (`vnexpress.net`, `tuoitre.vn`, `momo.vn`, `vietcombank.com.vn`, `dichvucong.gov.vn`) — miễn nhiễm với tên miền nhái như `dichvucong-vneid-capnhat.xyz` hay `vcb-xacthuc-sinhtrachoc.com`.
     - `lookupUrlCache()`: Tra cứu bảng `url_cache` trên Supabase cho các URL/từ khóa đã từng phân tích.
   - **Lớp 2 & 3 (HTML Extraction + Gemini AI):**
     - `extractSafeHtmlText()` có lớp chống SSRF (`isPrivateOrLocalHost` chặn `localhost`, `127.x`, `10.x`, `192.168.x`, `172.16-31.x`, `169.254.x`), timeout cứng `<= 3000ms`, giới hạn đọc `100KB` và cắt gọn văn bản `<= 3.000` ký tự sau khi loại `<script>/<style>/<svg>`.
     - `analyzeWithGemini()` gọi **`gemini-3.5-flash-lite`** với timeout `6500ms` (`AbortSignal.timeout(6500)`), tự động fallback sang **`gemini-3.1-flash-lite`**, `temperature: 0.1`, ép kiểu JSON nghiêm ngặt bằng `AI_ANALYSIS_RESPONSE_SCHEMA` (8 trường bắt buộc).
2. **Phân cấp rủi ro & Guardrail bảo vệ quyền riêng tư (`normalizeAIAnalysisResult` & `applySearchRiskPolicy`):**
   - Mọi kết quả AI đều đi qua `normalizeAIAnalysisResult()` để ánh xạ nhất quán điểm `0–39` → `LOW`/`ALLOW`, `40–74` → `MEDIUM`/`WARN_AND_OFFER_HELP`, `75–100` → `HIGH`/`BLOCK_AND_NOTIFY_COMPANION`.
   - Với luồng tìm kiếm (`analyze-search/route.ts`), hàm **`applySearchRiskPolicy()`** đảm bảo các từ khóa mang tính tìm hiểu nhạy cảm (`MIRACLE_MEDICINE_SCAM`, `HIGH_YIELD_INVESTMENT_SCAM`, `FAKE_JOB_TASK_SCAM`, `FAKE_PRIZE_SUBSIDY_SCAM`, `CHEAP_TRAVEL_DEPOSIT_SCAM`) khi chưa có yếu tố `.apk`/malware luôn được giữ ở ngưỡng `MEDIUM` (`60` hoặc `65`) để giữ nguyên cam kết *không tự báo lén* dù mô hình LLM có dao động điểm.
3. **Sinh gợi ý giao tiếp thấu cảm (AI Empathy Script):**
   - `CLEANTAP_SYSTEM_PROMPT` yêu cầu mô hình đồng thời xuất trường `companion_empathy_tip` theo bối cảnh từng kịch bản cụ thể (ví dụ: nhắc con hỏi thăm nhẹ xem có ai gọi mạo danh công an/điện lực không, hoặc rủ bố mẹ đi khám cùng khi thấy bố mẹ tìm thuốc tiểu đường), kết hợp lớp fallback mẫu trong `getEmpathyScript()` để giao diện luôn đầy đủ nội dung ấm áp.
4. **Tối ưu chi phí TTS ElevenLabs:**
   - Model `eleven_flash_v2_5` (`language_code: "vi"`, `speed: 0.92`, `stability: 0.65`, `similarity_boost: 0.75`) có chi phí ký tự bằng một nửa dòng Multilingual v2 và độ trễ thấp.
   - Cache 2 tầng (Client Blob URL + Server RAM LRU + `inFlightSyntheses` dedupe) giúp các câu lặp lại (Voice Onboarding 10s, cảnh báo Lớp 1, các kịch bản Demo) chỉ tốn credit **duy nhất 1 lần** trong vòng đời instance.

---

## 7. Hướng dẫn Cài đặt, Cấu hình & Triển khai

### 7.1. Bảng biến môi trường (`.env.local`)

> **Lưu ý bảo mật:** Không bao giờ đưa giá trị khóa bí mật vào mã nguồn hay tài liệu. File `.env.local` đã được loại trừ trong `.gitignore`.

| Tên biến môi trường | Bắt buộc | Phạm vi | Mục đích & Ghi chú |
| :--- | :---: | :---: | :--- |
| `GEMINI_API_KEY` | Có | Server-only | Khóa API Google Gemini để gọi `gemini-3.5-flash-lite` và `gemini-3.1-flash-lite`. |
| `NEXT_PUBLIC_SUPABASE_URL` | Có | Client + Server | URL gốc của dự án Supabase (`https://<project-ref>.supabase.co`, không gắn `/rest/v1/`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Có* | Client + Server | Khóa công khai chuẩn mới của Supabase (`sb_publishable_...`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Dự phòng* | Client + Server | Tự động dùng làm fallback nếu không khai báo `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. |
| `SERPER_API_KEY` | Khuyến nghị | Server-only | Khóa API Serper.dev cho tìm kiếm Google tiếng Việt sạch (nếu thiếu sẽ dùng nguồn dự phòng). |
| `ELEVENLABS_API_KEY` | Có | Server-only | Khóa API ElevenLabs (chỉ cần quyền Text-to-Speech) cho `POST /api/v1/tts`. |
| `ELEVENLABS_VOICE_ID` | Tùy chọn | Server-only | Mã giọng nói ElevenLabs (mặc định Sarah: `EXAVITQu4vr4xnSDxMaL`; có thể đổi sang giọng Việt khác từ Voice Library). |
| `GOOGLE_GENAI_USE_VERTEXAI` | Tùy chọn | Server-only | Chỉ đặt `true` nếu muốn chuyển SDK `@google/genai` sang endpoint Enterprise / Vertex AI. |

### 7.2. Lệnh chạy Local & Kiểm tra chất lượng

Yêu cầu môi trường: **Node.js `>= 22.0.0`** (khuyến nghị `24.x`) và **npm `>= 10.x`**.

```bash
# 1. Cài đặt dependencies
npm install

# 2. Khởi chạy server phát triển (http://localhost:3000 và http://localhost:3000/elder)
npm run dev

# 3. Kiểm tra TypeScript strict & ESLint
npx tsc --noEmit
npm run lint

# 4. Build và chạy thử bản Production cục bộ
npm run build
npm run start
```

### 7.3. Quy trình Deploy lên Vercel
1. Đẩy mã nguồn lên GitHub (đảm bảo `.env.local` không nằm trong commit).
2. Trên **Vercel Dashboard**, chọn **Add New Project** → Import repository (Framework Preset tự nhận diện `Next.js`).
3. Khai báo toàn bộ biến môi trường ở mục 7.1 trong **Settings → Environment Variables**.
4. Nhấn **Deploy**. Sau khi triển khai thành công:
   - `https://<domain>.vercel.app/` là đường dẫn gửi Ban Giám Khảo trải nghiệm trực tuyến 2 vai trò.
   - `https://<domain>.vercel.app/elder` là điểm vào ứng dụng Máy Bố/Mẹ dùng làm đích cho bản đóng gói Android `.apk`.

---

## 8. HƯỚNG PHÁT TRIỂN & LỘ TRÌNH MỞ RỘNG

Lộ trình kỹ thuật được thiết kế theo **3 giai đoạn trong 18 tháng**, đi từ sản phẩm MVP Hackathon đến nền tảng bảo vệ người cao tuổi quy mô hàng trăm nghìn gia đình trong hệ sinh thái tài chính số tại Việt Nam.

```mermaid
flowchart LR
    subgraph G1["Giai đoạn 1 (0–3 tháng)\nProduction & Android Native"]
        APK["Android App (Capacitor)\nDefault Browser Intent Filter\n(ACTION_VIEW http/https)"]
        Pair["Ghép đôi 6 số / QR\n+ Supabase RLS + JWT"]
        HybTTS["Hybrid TTS\n(Static Audio + Cloud TTS\n<200ms, giảm 80% chi phí)"]
        Push["Push Notification\nFCM / APNs"]
    end

    subgraph G2["Giai đoạn 2 (3–9 tháng)\nHệ sinh thái MoMo & Đa phương thức"]
        MoMo["MoMo Mini App\n(Companion Dashboard +\nCảnh báo giao dịch bất thường)"]
        Multi["Multimodal AI\n(Vision OCR ảnh chụp,\nQR Code, SMS/Call Scam)"]
        Crowd["Crowdsourced Threat DB\n(Ẩn danh từ CONFIRMED_SCAM)"]
    end

    subgraph G3["Giai đoạn 3 (9–18 tháng)\nQuy mô lớn & Pháp lý"]
        TierAI["Tiered AI Pipeline\nTầng 1: Rule/Blacklist <10ms\nTầng 2: SLM / Edge AI\nTầng 3: Cloud LLM (-90% chi phí)"]
        iOS["Mở rộng iOS\nSafari Web Extension +\nDNS Content Blocker"]
        Comp["Tuân thủ NĐ 13/2023/NĐ-CP\nE2EE + Data Retention\n+ Tích hợp B2B2C"]
    end

    G1 --> G2 --> G3
```

---

### Giai đoạn 1 — Hoàn thiện Production & Đóng gói Mobile Native (0–3 tháng)

**Mục tiêu:** Đưa Chạm Sạch từ web demo sang sản phẩm cài đặt thực tế hằng ngày trên điện thoại Android của người lớn tuổi mà không đòi hỏi quyền nhạy cảm (*Accessibility Service* hay đọc toàn bộ màn hình).

1. **Đóng gói route `/elder` thành ứng dụng Android (Capacitor / Native) & Đặt làm Trình duyệt mặc định (Default Browser):**
   - Sử dụng **CapacitorJS** bọc trực tiếp giao diện tối giản `/elder` thành tệp `.apk` / `.aab`.
   - Khai báo **`Intent Filter`** trong `AndroidManifest.xml` với hành động `ACTION_VIEW`, danh mục `DEFAULT` và `BROWSABLE` cho scheme `http` và `https`:
     ```xml
     <intent-filter>
         <action android:name="android.intent.action.VIEW" />
         <category android:name="android.intent.category.DEFAULT" />
         <category android:name="android.intent.category.BROWSABLE" />
         <data android:scheme="http" />
         <data android:scheme="https" />
     </intent-filter>
     ```
   - Khi người thân cài đặt và chọn Chạm Sạch làm **Default Browser** trên Android (mất dưới 1 phút), **mọi đường link người lớn tuổi bấm từ Zalo, SMS, Messenger, Facebook** đều tự động chuyển về `/elder?url=<link_đích>` để Lá chắn 3 lớp kiểm tra trước khi cho phép hiển thị — không cần xin quyền đọc tin nhắn hay quyền Trợ năng nhạy cảm.
   - Tích hợp **Custom Tabs / In-App Safe WebView** để các trang an toàn (`LOW`) mở trực tiếp mượt mà kèm thanh trạng thái Xanh ở phía trên.

2. **Hoàn thiện luồng Ghép đôi thiết bị (Pairing Flow) & Bảo mật Supabase RLS:**
   - Xây dựng luồng tạo cặp khóa gia đình: máy con đăng nhập (số điện thoại/OTP hoặc MoMo OAuth), tạo mã ghép đôi 6 số hoặc **QR Code** có hiệu lực 5 phút; máy bố mẹ chỉ cần quét QR hoặc nhập 6 số 1 lần duy nhất để nhận `device_token` lưu trong Android EncryptedSharedPreferences.
   - Bật **Supabase RLS Policies** chặt chẽ trên `family_settings` và `alerts` theo `device_id` + `auth.uid()`, tách hoàn toàn quyền đọc/ghi qua JWT đã xác thực.

3. **Tối ưu hệ thống Giọng nói theo kiến trúc Hybrid TTS (giảm 80% chi phí API, độ trễ `< 200ms`):**
   - **Tầng 1 — Bộ âm thanh tĩnh thu sẵn / tiền tổng hợp (Static Audio Pack trên CDN & đóng gói offline trong APK):** Chứa sẵn file MP3 chất lượng cao cho Voice Onboarding 10 giây và 10 kịch bản cảnh báo cốt lõi (giả VNeID `.apk`, giả ngân hàng, thu hồi tiền treo, thuốc chữa bệnh 100%, app lãi suất ngày...). Khi khớp nhóm rủi ro chuẩn, phát **tức thì `< 200ms`**, tốn **0 đồng** chi phí API và hoạt động ngay cả khi mạng 4G yếu.
   - **Tầng 2 — Cloud TTS + Persistent Cache (Supabase Storage / Cloudflare R2 + Redis):** Chỉ gọi ElevenLabs (hoặc mô hình TTS tiếng Việt chuyên biệt) cho câu giải thích động hoàn toàn mới, sau đó lưu tệp MP3 lên Object Storage theo khóa hash nội dung để tái sử dụng xuyên suốt các Serverless instance.

4. **Hệ thống Push Notification chuẩn (FCM / APNs):**
   - Kết nối **Firebase Cloud Messaging (FCM)** và **Apple Push Notification Service (APNs)** kích hoạt qua Supabase Database Webhook / Edge Function mỗi khi bảng `alerts` có bản ghi mới (`HIGH_RISK_BLOCKED` hoặc `ELDER_HELP_REQUEST`).
   - Đảm bảo con cái nhận thông báo rung/chuông tức thì ngay cả khi tắt màn hình hoặc đã đóng ứng dụng (thay vì phụ thuộc vào việc mở sẵn trình duyệt nhận Supabase Realtime).

---

### Giai đoạn 2 — Tích hợp Hệ sinh thái MoMo & AI Đa phương thức (3–9 tháng)

**Mục tiêu:** Biến Chạm Sạch thành "ứng dụng vệ tinh" bảo vệ tài chính gia đình trong hệ sinh thái MoMo và mở rộng khả năng phòng thủ sang hình ảnh, mã QR và cuộc gọi lừa đảo.

1. **Tích hợp Mini App trên Ví MoMo (MoMo Family Shield):**
   - Đưa `CompanionDashboard` trở thành **Mini App chính thức ngay trong Ví MoMo**: con cái (vốn đã dùng MoMo hằng ngày) chỉ cần mở Mini App → tạo mã QR mời bố mẹ cài Chạm Sạch → nhận cảnh báo trực tiếp qua kênh thông báo MoMo mà không cần cài thêm app phụ.
   - **Liên kết bảo vệ giao dịch tài chính bất thường:** Khi Chạm Sạch vừa chặn một đường link `HIGH` (như giả công an/VNeID hoặc giả ngân hàng) trên máy bố mẹ, hệ thống có thể gửi tín hiệu rủi ro tạm thời (*Risk Signal*, đã được bố mẹ đồng ý lúc thiết lập) sang lớp bảo vệ giao dịch gia đình để bật **thời gian trễ xác nhận (Cooling-off Period 15 phút)** hoặc yêu cầu xác nhận kép cùng người đồng hành đối với các giao dịch chuyển tiền giá trị lớn sang tài khoản lạ.

2. **AI Đa phương thức (Multimodal Scam Detection):**
   - **Quét ảnh chụp màn hình & Mã QR (Vision AI + OCR):** Cho phép người lớn tuổi bấm 1 nút **"Chụp ảnh kiểm tra"** hoặc chia sẻ ảnh chụp tin nhắn, hóa đơn chuyển khoản, giấy triệu tập công an giả, hoặc **VietQR/QR Code lạ** trực tiếp vào Chạm Sạch. Mô hình đa phương thức (Gemini Vision) trích xuất văn bản, phát hiện dấu hiệu chỉnh sửa giả mạo con dấu/văn bản cơ quan nhà nước và giải thích bằng giọng nói tiếng Việt.
   - **Cảnh báo kịch bản SMS & Cuộc gọi giả mạo:** Tích hợp tính năng "Kiểm tra nhanh cuộc gọi/tin nhắn vừa nhận" — người lớn tuổi chỉ cần bấm Micro kể lại ngắn gọn (*"Có chú tự xưng công an bảo tải VNeID cập nhật CCCD"*), AI nhận diện ngay kịch bản thao túng tâm lý và phát giọng nói trấn an + gợi ý gọi ngay cho người đồng hành.

3. **Cơ sở dữ liệu lừa đảo cộng đồng ẩn danh (Crowdsourced Threat Intelligence):**
   - Xây dựng pipeline tự động tổng hợp các trường hợp được nhiều Người đồng hành bấm **`CONFIRMED_SCAM`** (đạt ngưỡng đồng thuận, ví dụ `>= 3` gia đình độc lập + qua bước kiểm duyệt tự động tránh báo cáo sai).
   - Hệ thống trích xuất **chỉ tên miền/chữ ký URL độc hại** (tuyệt đối loại bỏ `device_id`, query string chứa thông tin cá nhân) đẩy vào **Blacklist cộng đồng (Redis / Edge KV)** dùng chung cho toàn mạng lưới. Nhờ đó, một đường link lừa đảo mới xuất hiện tại Hà Nội bị chặn ở gia đình đầu tiên sẽ lập tức bảo vệ hàng nghìn gia đình khác ở TP.HCM trong `< 10ms` mà không cần gọi lại LLM.

---

### Giai đoạn 3 — Quy mô lớn, Tối ưu Chi phí & Tuân thủ Pháp lý (9–18 tháng)

**Mục tiêu:** Sẵn sàng phục vụ hàng trăm nghìn đến hàng triệu người dùng với chi phí đơn vị cực thấp, phủ sóng đa nền tảng (Android + iOS) và tuân thủ đầy đủ pháp luật Việt Nam.

1. **Kiến trúc AI phân tầng (Tiered AI Pipeline — giảm ~90% chi phí vận hành):**
   - **Tầng 1 — Rule Engine & Global Edge Cache (`< 10ms`, ~70% lưu lượng, chi phí ~0đ):** Chặn `.apk`/`.exe`, đối chiếu Whitelist quốc gia (ngân hàng, báo chí, cổng `.gov.vn`, MoMo), Blacklist cộng đồng và Bloom Filter / Redis Edge Cache phân tán.
   - **Tầng 2 — Mô hình phân loại nhẹ / SLM & Edge AI (`< 80ms`, ~25% lưu lượng, chi phí rất thấp):** Huấn luyện / tinh chỉnh (fine-tune) mô hình phân loại nhỏ (như PhoBERT / DistilBERT tiếng Việt hoặc Small Language Model chạy tự host trên GPU inference / ONNX trên thiết bị) chuyên nhận diện tên miền nhái (*typosquatting*, độ tương đồng Levenshtein/homoglyph) và từ khóa thao túng tâm lý tiếng Việt.
   - **Tầng 3 — Cloud Frontier LLM (`~5%` lưu lượng khó nhất):** Chỉ các trang web mới tinh, nội dung tinh vi chưa rõ ràng ở Tầng 2 mới chuyển tiếp lên Cloud LLM để đọc sâu HTML và sinh lời giải thích ngữ cảnh mới.

2. **Mở rộng nền tảng iOS phù hợp cơ chế bảo mật Apple:**
   - Do iOS hạn chế quyền đặt Default Browser tự do như Android, phát triển bộ đôi:
     - **Safari Web Extension** kiểm tra URL và hiển thị Tấm khiên Chạm Sạch ngay trong trình duyệt Safari.
     - **Network Extension / DNS Content Blocker (DoH — DNS-over-HTTPS)** ở cấp hệ thống để chặn tên miền phishing/mã độc trong danh sách nguy hiểm cao ngay cả khi người lớn tuổi mở link từ in-app WebView của Zalo hoặc Facebook trên iPhone.

3. **Tuân thủ pháp lý & Bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP):**
   - Triển khai **Cơ chế đồng thuận rõ ràng & có thể thu hồi** (Consent Management): người lớn tuổi có nút tạm dừng hoặc hủy liên kết Người đồng hành bất cứ lúc nào.
   - **Mã hóa đầu cuối (E2EE)** cho payload sự kiện cảnh báo gửi giữa máy bố mẹ và máy con bằng cặp khóa thiết lập lúc ghép đôi QR; máy chủ chỉ lưu ciphertext đối với thông tin nhạy cảm.
   - **Chính sách lưu giữ dữ liệu tự động (Data Retention Policy):** Tự động xóa các bản ghi `alerts` đã xử lý sau 30 ngày bằng cron job PostgreSQL (`pg_cron`), tuân thủ nguyên tắc tối thiểu hóa dữ liệu của Nghị định 13/2023/NĐ-CP.

4. **Định hướng tích hợp B2B2C (Lá chắn tài chính đa lớp):**
   - Cung cấp bộ **CleanTap Threat Intelligence & Anti-Scam API** (chuẩn OpenAPI/Webhook) cho các ngân hàng thương mại, ví điện tử (MoMo) và nhà mạng viễn thông (Viettel, VNPT, MobiFone) để chia sẻ dữ liệu tên miền giả mạo mới phát sinh tại Việt Nam theo thời gian thực, góp phần xây dựng hạ tầng phòng chống lừa đảo số cộng đồng.

---

## 9. Hạn chế hiện tại của bản MVP & Phương án khắc phục

Là bản MVP xây dựng cho Hackathon, hệ thống tồn tại 5 giới hạn kỹ thuật cụ thể đã được đội ngũ nhận diện rõ cùng lộ trình xử lý tương ứng:

| STT | Hạn chế kỹ thuật hiện tại (MVP) | Ảnh hưởng thực tế | Phương án khắc phục cụ thể |
| :---: | :--- | :--- | :--- |
| **1** | **In-memory cache TTS (`globalThis`) trên Serverless bị reset khi cold start** | Khi deploy lên Vercel Serverless, mỗi lambda instance giữ RAM riêng và tự giải phóng sau vài phút nhàn rỗi, khiến `/api/v1/tts` phải gọi lại ElevenLabs nhiều hơn dự kiến. | Chuyển tầng cache âm thanh sang **Persistent Cache** dùng **Upstash Redis / Cloudflare R2 / Supabase Storage** (key theo SHA-256 của `voiceId + text`) kết hợp bộ file tĩnh offline (Hybrid TTS ở Giai đoạn 1). |
| **2** | **Giới hạn hạn mức & độ ổn định gói miễn phí của API bên thứ 3** | Gemini (`503 UNAVAILABLE` cục bộ khi cao điểm), Serper.dev (2.500 lượt miễn phí) và ElevenLabs (giới hạn ký tự) có thể chạm quota khi nhiều người dùng thử đồng thời. | Đã có sẵn lớp fallback `FALLBACK_SAFE` (cho Gemini) và nguồn báo chính thống (cho Serper). Khi lên Production sẽ nâng cấp gói trả phí có SLA, kết hợp **Tiered AI Pipeline** và **Hybrid TTS** để giảm 80–90% số lượt gọi API ngoài. |
| **3** | **Chưa đóng gói Native Android `.apk` (Default Browser Intent Filter) & chưa có Push Notification** | Trên bản web hiện tại, người dùng phải tự dán link hoặc bấm 7 nút kịch bản giả lập thay vì tự động đón chặn link bấm từ Zalo/SMS thật; máy con cần mở sẵn tab để nhận Supabase Realtime. | Đóng gói route `/elder` đã tách sẵn bằng **CapacitorJS** kèm `ACTION_VIEW` Intent Filter trong `AndroidManifest.xml`, và gắn **FCM/APNs Push Notification** qua Supabase Webhook ở Giai đoạn 1. |
| **4** | **Chưa bật Supabase RLS & đang dùng `device_id` mặc định (`demo-elder-device-01`)** | Phù hợp cho Ban Giám Khảo test nhanh không cần đăng nhập, nhưng chưa cô lập dữ liệu giữa nhiều hộ gia đình độc lập trên môi trường thật. | Triển khai luồng **Ghép đôi mã 6 số / QR Code** kết hợp Supabase Auth/JWT và kích hoạt **RLS Policies** chặt chẽ cho từng `device_id` trước khi mở rộng người dùng đại trà. |
| **5** | **Phạm vi kiểm tra dừng ở URL/HTML văn bản & từ khóa; Web Speech STT phụ thuộc trình duyệt** | Các trang web lừa đảo ẩn hoàn toàn nội dung trong ảnh chụp (không có text HTML) hoặc đòi hỏi thực thi JavaScript phức tạp (CSR nặng) chỉ mới phân tích được theo URL/tên miền; nút Micro STT chưa hỗ trợ đồng đều trên Firefox/iOS Safari cũ. | Giai đoạn 2 tích hợp **Headless Browser / Screenshot + Multimodal Vision AI** đọc cả hình ảnh lẫn trang render JS, và dùng **Native Android SpeechRecognizer / Whisper API** trong bản mobile app để nhận diện giọng nói 3 miền chính xác trên mọi thiết bị. |
