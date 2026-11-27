# Hướng Dẫn Đóng Gói Hybrid Mobile App (Android Default Browser `.apk` & MoMo Mini App)

Tài liệu này trình bày **kiến trúc đích đến trên thiết bị di động** của **Chạm Sạch (CleanTap)** và hướng dẫn từng bước đóng gói route `/elder` thành ứng dụng Android `.apk` siêu nhẹ bằng **CapacitorJS**, kèm cấu hình đăng ký làm **Trình duyệt mặc định (Default Browser)** và **Menu Chia sẻ (Share Sheet)** để tự động đón chặn mọi đường link bấm từ Zalo, SMS, Messenger và Facebook trên máy Bố/Mẹ.

---

## 1. Chiến lược Đích đến Hybrid 2 Đầu (Asymmetric Dual-Endpoint Architecture)

Để giải quyết thực tế sử dụng tại Việt Nam mà không xin các quyền nhạy cảm dễ bị Google Play từ chối (*Accessibility Service* hay quyền đọc toàn bộ tin nhắn SMS), Chạm Sạch tách làm **2 đầu ứng dụng chuyên biệt** cùng dùng chung Backend Next.js & Supabase Realtime:

| Đối tượng | Hình thức triển khai | Lợi thế thực chiến |
| :--- | :--- | :--- |
| **1. Máy Bố/Mẹ (`/elder`)** | **Ứng dụng Android `.apk` (Capacitor Default Browser)** + **PWA Share Target** | Khi được con cái cài đặt và chọn làm *Ứng dụng trình duyệt mặc định* (1 lần duy nhất, dưới 30 giây), Bố/Mẹ **không cần nhớ mở app trước** — hễ bấm vào bất kỳ link `http`/`https` nào trong Zalo, SMS hay Facebook, hệ điều hành Android tự động gọi Chạm Sạch đứng ra kiểm tra trước. Với iOS hoặc khi chưa cài `.apk`, bản PWA (`/manifest.webmanifest`) vẫn cho phép nhận link/tin nhắn qua menu **Chia sẻ (Share)**. |
| **2. Máy Con/Cháu (`/`)** | **MoMo Mini App (`MoMo Family Shield`)** | Người trẻ đã có sẵn Ví MoMo trên máy, không cần tải thêm ứng dụng riêng lẻ. Bảng điều khiển Người đồng hành chạy gọn như một Mini App trong hệ sinh thái gia đình MoMo: tạo link ghép đôi gửi qua Zalo, nhận thông báo khẩn cấp, bấm gọi `tel:` kèm thẻ nhắc lời giữ thể diện và mở rộng sang cơ chế *tạm trễ xác nhận giao dịch lớn* khi Bố/Mẹ vừa gặp lừa đảo. |

---

## 2. Luồng hoạt động kỹ thuật trên Android

1. Backend AI (`/api/v1/*`) và giao diện `/elder` được triển khai trên **Vercel** (`https://<ten-du-an>.vercel.app`).
2. File cấu hình [capacitor.config.json](file:///f:/VibeCode/CleanTap_MOMO/capacitor.config.json) ở thư mục gốc bọc trực tiếp đường dẫn `/elder` thành ứng dụng Android (`vn.cleantap.elder`).
3. Khi người con cài file `.apk` lên máy Bố/Mẹ, ghép đôi 1 lần qua `?device_id=...` (tự động lưu bền vững trong `localStorage` của WebView với khóa `cleantap_elder_device_id`) và đặt **Chạm Sạch** làm *Trình duyệt mặc định*:
   - Mọi đường link bấm từ Zalo/SMS bắn `Intent.ACTION_VIEW` (`http`/`https`) sẽ mở thẳng vào `/elder?url=<link_vua_bam>`.
   - Mọi tin nhắn được chọn **Chia sẻ (Share)** sang Chạm Sạch bắn `Intent.ACTION_SEND` sẽ mở vào `/elder?text=<noi_dung_tin_nhan>` (tự động bóc URL ẩn hoặc kiểm tra tin nhắn lừa đảo đòi mã OTP).

---

## 3. Các bước khởi tạo dự án Android bằng Capacitor

Sau khi đã deploy dự án lên Vercel, mở [capacitor.config.json](file:///f:/VibeCode/CleanTap_MOMO/capacitor.config.json) và cập nhật trường `"server.url"` thành địa chỉ thật (`https://<ten-du-an>.vercel.app/elder`), sau đó chạy:

```powershell
# 1. Cài đặt Capacitor Core, CLI và nền tảng Android
npm install @capacitor/core @capacitor/app
npm install -D @capacitor/cli @capacitor/android

# 2. Khởi tạo thư mục dự án Android Native
npx cap add android
```

---

## 4. Khai báo Default Browser & Share Target trong `AndroidManifest.xml`

Mở file `android/app/src/main/AndroidManifest.xml`, bên trong thẻ `<activity android:name=".MainActivity" ...>`, thêm `android:launchMode="singleTask"` và 2 khối `<intent-filter>` sau:

```xml
<!-- 1. Đăng ký làm Trình duyệt mặc định (Safe Gatekeeper đón mọi link http/https) -->
<intent-filter>
    <action android:name="android.intent.action.VIEW" />
    <category android:name="android.intent.category.DEFAULT" />
    <category android:name="android.intent.category.BROWSABLE" />
    <data android:scheme="http" />
    <data android:scheme="https" />
</intent-filter>

<!-- 2. Đăng ký nhận tin nhắn / đường link từ nút "Chia sẻ" (Share) của Zalo, SMS -->
<intent-filter>
    <action android:name="android.intent.action.SEND" />
    <category android:name="android.intent.category.DEFAULT" />
    <data android:mimeType="text/plain" />
</intent-filter>
```

---

## 5. Chuyển tiếp URL / Tin nhắn từ Android Intent vào `/elder` (`MainActivity.java`)

Mở `android/app/src/main/java/vn/cleantap/elder/MainActivity.java` và ghi đè hàm nhận Intent để nối tham số `?url=` hoặc `?text=` vào WebView của Capacitor (giữ nguyên `device_id` gia đình đã lưu trong `localStorage` của ứng dụng):

```java
package vn.cleantap.elder;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

public class MainActivity extends BridgeActivity {
    private static final String ELDER_BASE_URL = "https://your-cleantap-domain.vercel.app/elder";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        forwardIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        forwardIncomingIntent(intent);
    }

    private void forwardIncomingIntent(Intent intent) {
        if (intent == null || getBridge() == null || getBridge().getWebView() == null) {
            return;
        }
        String action = intent.getAction();
        try {
            if (Intent.ACTION_VIEW.equals(action) && intent.getData() != null) {
                Uri data = intent.getData();
                String encoded = URLEncoder.encode(data.toString(), StandardCharsets.UTF_8.name());
                getBridge().getWebView().loadUrl(ELDER_BASE_URL + "?url=" + encoded);
            } else if (Intent.ACTION_SEND.equals(action) && "text/plain".equals(intent.getType())) {
                String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
                if (sharedText != null && !sharedText.trim().isEmpty()) {
                    String encoded = URLEncoder.encode(sharedText.trim(), StandardCharsets.UTF_8.name());
                    getBridge().getWebView().loadUrl(ELDER_BASE_URL + "?text=" + encoded);
                }
            }
        } catch (Exception ignored) {
        }
    }
}
```

> **Lưu ý chống vòng lặp mở lại chính mình khi mở trang an toàn (`LOW`):** Trong bản Android hoàn chỉnh, khi Chạm Sạch xác nhận trang sạch (`LOW`) và chuyển mở ra ngoài, có thể dùng `CustomTabsIntent` trỏ đích danh sang gói `com.android.chrome` (Chrome Custom Tabs) để trang báo đọc mượt mà mà không kích hoạt lại `Intent.ACTION_VIEW` của chính Chạm Sạch.

---

## 6. Xuất file `.apk` cài đặt thử nghiệm & Đặt làm Trình duyệt mặc định

```powershell
# Mở dự án trong Android Studio để Build -> Build Bundle(s) / APK(s) -> Build APK(s)
npx cap open android
```

Hoặc build trực tiếp bằng dòng lệnh (khi máy đã cài JDK 17+ & Android SDK):

```powershell
cd android
.\gradlew assembleDebug
```

Sau khi cài tệp `android/app/build/outputs/apk/debug/app-debug.apk` lên điện thoại Android của Bố/Mẹ:
1. Vào **Cài đặt (Settings)** → **Ứng dụng (Apps)** → **Ứng dụng mặc định (Default apps)**.
2. Chọn **Ứng dụng trình duyệt (Browser app)** → tích chọn **Chạm Sạch**.
3. Thử bấm vào bất kỳ đường link nào trong Zalo hoặc Tin nhắn SMS để quay video Demo thực tế!
