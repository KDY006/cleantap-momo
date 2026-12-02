package vn.cleantap.elder;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ApprovedLinksPlugin.class);
        if (savedInstanceState != null) setIntent(new Intent());
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        forwardIncomingIntent(intent);
    }

    private void forwardIncomingIntent(Intent intent) {
        if (intent == null || getBridge() == null || getBridge().getServerUrl() == null) return;

        String key;
        String target;
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && ApprovedLinksPlugin.isWebUrl(intent.getData())) {
            key = "url";
            target = intent.getDataString();
        } else if (Intent.ACTION_SEND.equals(intent.getAction()) && "text/plain".equals(intent.getType())) {
            key = "text";
            CharSequence sharedText = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            target = sharedText == null ? "" : sharedText.toString().trim();
        } else {
            return;
        }
        if (target == null || target.isEmpty() || target.length() > 4096) return;

        String fragment = key + "=" + Uri.encode(target) + "&delivery=" + System.nanoTime();
        getBridge().getWebView().loadUrl(getBridge().getAppUrl() + "#" + fragment);
    }
}
