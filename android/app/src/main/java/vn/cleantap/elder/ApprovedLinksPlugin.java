package vn.cleantap.elder;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ApprovedLinks")
public class ApprovedLinksPlugin extends Plugin {
    static boolean isSafeWebParts(String scheme, String host, String userInfo) {
        return scheme != null && host != null && !host.trim().isEmpty() &&
            (userInfo == null || userInfo.isEmpty()) &&
            ("https".equalsIgnoreCase(scheme) || "http".equalsIgnoreCase(scheme));
    }

    static boolean isWebUrl(Uri uri) {
        return uri != null && isSafeWebParts(uri.getScheme(), uri.getHost(), uri.getUserInfo());
    }

    @PluginMethod
    public void reloadApp(PluginCall call) {
        if (getBridge() == null || getBridge().getWebView() == null || getBridge().getAppUrl() == null) {
            call.reject("App bridge is unavailable");
            return;
        }
        String appUrl = getBridge().getAppUrl();
        getActivity().runOnUiThread(() -> {
            getBridge().getWebView().loadUrl(appUrl);
            call.resolve();
        });
    }

    @PluginMethod
    public void open(PluginCall call) {
        String rawUrl = call.getString("url");
        Uri destination = rawUrl == null ? null : Uri.parse(rawUrl);
        if (!isWebUrl(destination)) {
            call.reject("Invalid web address");
            return;
        }

        Intent view = new Intent(Intent.ACTION_VIEW, destination);
        view.addCategory(Intent.CATEGORY_BROWSABLE);
        String packageName = getContext().getPackageName();
        PackageManager packageManager = getContext().getPackageManager();

        // Prefer generic browsers first, omitting this gatekeeper package.
        Intent browserLookup = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER);
        if (tryStartOtherActivity(view, packageManager.queryIntentActivities(browserLookup, 0), packageName)) {
            call.resolve();
            return;
        }

        // Fallback to any non-self browsable handler matching the destination scheme.
        if (tryStartOtherActivity(view, packageManager.queryIntentActivities(view, PackageManager.MATCH_DEFAULT_ONLY), packageName)) {
            call.resolve();
            return;
        }

        call.reject("No other browser is available");
    }

    private boolean tryStartOtherActivity(Intent view, java.util.List<ResolveInfo> candidates, String selfPackage) {
        if (candidates == null) return false;
        for (ResolveInfo candidate : candidates) {
            if (candidate.activityInfo == null) continue;
            String targetPackage = candidate.activityInfo.packageName;
            if (targetPackage == null || selfPackage.equals(targetPackage)) continue;
            try {
                getActivity().startActivity(new Intent(view).setPackage(targetPackage));
                return true;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // Continue if the target browser cannot handle this URL.
            }
        }
        return false;
    }
}
