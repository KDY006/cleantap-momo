package vn.cleantap.elder;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private String pendingShareFragment = null;

    static String[] extractShareParts(
        String action,
        String type,
        String scheme,
        String host,
        String userInfo,
        String dataString,
        CharSequence extraText
    ) {
        String key;
        String target;
        if (Intent.ACTION_VIEW.equals(action) && ApprovedLinksPlugin.isSafeWebParts(scheme, host, userInfo)) {
            key = "url";
            target = dataString;
        } else if (Intent.ACTION_SEND.equals(action) && type != null && type.startsWith("text/")) {
            key = "text";
            target = extraText == null ? "" : extraText.toString().trim();
        } else {
            return null;
        }
        if (target == null || target.isEmpty() || target.length() > 4096) {
            return null;
        }
        return new String[] { key, target };
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApprovedLinksPlugin.class);
        if (savedInstanceState != null) setIntent(new Intent());
        super.onCreate(savedInstanceState);

        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageLoaded(WebView webView) {
                    if (webView == null || getBridge() == null) return;
                    String loadedUrl = webView.getUrl();
                    String appUrl = getBridge().getAppUrl();
                    String errorUrl = getBridge().getErrorUrl();
                    if (
                        loadedUrl != null &&
                        appUrl != null &&
                        loadedUrl.startsWith(appUrl) &&
                        (errorUrl == null || !loadedUrl.startsWith(errorUrl))
                    ) {
                        pendingShareFragment = null;
                    }
                }
            });

            if (getBridge().getWebView() != null) {
                getBridge().getWebView().addJavascriptInterface(new OfflineRetryBridge(), "CleanTapNative");
            }
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        forwardIncomingIntent(intent);
    }

    private void forwardIncomingIntent(Intent intent) {
        if (intent == null || getBridge() == null || getBridge().getServerUrl() == null) return;

        Uri data = intent.getData();
        String[] parts = extractShareParts(
            intent.getAction(),
            intent.getType(),
            data == null ? null : data.getScheme(),
            data == null ? null : data.getHost(),
            data == null ? null : data.getUserInfo(),
            intent.getDataString(),
            intent.getCharSequenceExtra(Intent.EXTRA_TEXT)
        );
        if (parts == null) return;

        String fragment = parts[0] + "=" + Uri.encode(parts[1]) + "&delivery=" + System.nanoTime();
        pendingShareFragment = fragment;
        getBridge().getWebView().loadUrl(getBridge().getAppUrl() + "#" + fragment);
    }

    private final class OfflineRetryBridge {
        @JavascriptInterface
        public void retryLoad() {
            runOnUiThread(() -> {
                if (getBridge() == null || getBridge().getWebView() == null || getBridge().getAppUrl() == null) {
                    return;
                }
                String currentUrl = getBridge().getWebView().getUrl();
                String errorUrl = getBridge().getErrorUrl();
                if (currentUrl != null && errorUrl != null && !currentUrl.startsWith(errorUrl)) {
                    return;
                }
                String targetUrl = pendingShareFragment != null
                    ? getBridge().getAppUrl() + "#" + pendingShareFragment
                    : getBridge().getAppUrl();
                getBridge().getWebView().loadUrl(targetUrl);
            });
        }
    }
}
