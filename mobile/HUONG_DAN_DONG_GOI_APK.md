# Đóng gói Chạm An Tâm cho Android

Dự án Capacitor đã có trong `android/`. Ứng dụng mở `/elder` trên một máy chủ HTTPS cố định. APK này phục vụ trình diễn. Việc phân phối sản phẩm cần giao diện đóng gói tại máy, xác thực gia đình và quy trình ký phát hành.

## Chuẩn bị trên máy của bạn

1. Hoàn thành [nghiệm thu web trên hai thiết bị](../huong_dan_chay.md). Kiểm tra và chốt `https://<tên-miền-của-bạn>/elder` trước khi đưa địa chỉ này vào APK.
2. Cài **JDK 21** và **Android SDK Platform 36** qua Android Studio/SDK Manager. Nếu Android Studio đang dùng JDK 25, chọn JDK 21 trong **Settings → Build, Execution, Deployment → Build Tools → Gradle → Gradle JDK** khi build qua IDE.
3. Chạy tại thư mục gốc repo trên Windows PowerShell. Thay URL ví dụ bằng **origin HTTPS thật**, gồm giao thức và tên miền.

```powershell
npm.cmd ci
$env:CLEANTAP_MOBILE_ORIGIN = 'https://ten-du-an.vercel.app'
$env:JAVA_HOME = 'C:\JDKs\jdk-21'
$env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
npm.cmd run android:sync
Push-Location android
.\gradlew.bat :app:assembleDebug
Pop-Location
```

APK nằm ở `android/app/build/outputs/apk/debug/app-debug.apk`. Chạy lại **android:sync** và build mỗi khi đổi tên miền.

## Cài đặt và kiểm tra trên điện thoại

1. Cài APK bằng Android Studio hoặc `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` trên máy đã bật gỡ lỗi USB. Mở ứng dụng và xác nhận hiện trang Bố/Mẹ của đúng deployment.
2. Giữ một trình duyệt khác như Chrome trên thiết bị để đọc các trang đã được phép mở.
3. Vào **Cài đặt → Ứng dụng → Ứng dụng mặc định → Ứng dụng trình duyệt** và chọn **Chạm An Tâm**.
4. Mở `https://vnexpress.net` từ một ứng dụng gửi link ra hệ điều hành. Kiểm tra Chạm An Tâm nhận URL và chuyển trang được duyệt sang trình duyệt khác. Thử cả lúc app đang đóng và lúc app đang mở.
5. Chia sẻ văn bản mẫu sang Chạm An Tâm qua **Chia sẻ**. Thử chuỗi mẫu `https://cap-nhat-vneid.example/VNeID_v2.apk` để thấy cảnh báo chặn. Tạo lời mời từ APK và thử luồng `/companion` ở thiết bị còn lại.
6. Một số ứng dụng mở link trong trình duyệt tích hợp của chính chúng. Với trường hợp đó, chọn **Mở bằng trình duyệt ngoài** hoặc **Chia sẻ** nếu ứng dụng cung cấp.

## Luồng triển khai

`MainActivity` nhận `ACTION_VIEW` và `ACTION_SEND` (`text/*`). Dữ liệu đến `/elder` qua fragment, rồi giao diện xóa fragment sau khi đọc. Khi mất mạng hoặc không liên hệ được máy chủ, Capacitor tự chuyển sang trang ngoại tuyến đi kèm trong APK (`public/offline.html` qua `server.errorPath`) với logo SVG nội tuyến và nút **Thử lại kết nối** gọi `CleanTapNative.retryLoad()` để tải lại máy chủ cùng đường link/tin nhắn vừa chia sẻ trước đó (nếu có). `ApprovedLinksPlugin.open()` chuyển URL đã được phép sang gói trình duyệt khác để tránh tự mở lại Chạm An Tâm.

Để phát hành bản APK cài đặt nộp bài hoặc thử nghiệm dài hạn trên máy thật, hãy cấu hình signing key do đội quản lý trong Android Studio (**Build → Generate Signed App Bundle / APK**) hoặc Gradle (`assembleRelease`) từ cùng commit web đã nghiệm thu.

Phía người đồng hành có giao diện web `/companion`. Bản trình diễn `/` minh họa trải nghiệm Mini App và banner thông báo. Đóng gói và phát hành Mini App thực tế cần tài khoản, SDK và quy trình duyệt do MoMo cung cấp.

Tài liệu nền tảng có tại [Capacitor Android](https://capacitorjs.com/docs/v8/android), [Capacitor Configuration](https://capacitorjs.com/docs/v8/config) và [Android browser role](https://developer.android.com/reference/androidx/core/role/RoleManagerCompat#ROLE_BROWSER).
