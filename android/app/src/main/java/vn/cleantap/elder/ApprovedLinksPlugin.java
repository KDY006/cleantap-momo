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
    static boolean isWebUrl(Uri uri) {
        return uri != null && uri.getHost() != null && uri.getUserInfo() == null &&
            ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme()));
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

        // Resolve generic browsers with the same scheme and omit this gatekeeper.
        Intent browserLookup = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER);
        for (ResolveInfo browser : packageManager.queryIntentActivities(browserLookup, 0)) {
            String browserPackage = browser.activityInfo.packageName;
            if (packageName.equals(browserPackage)) continue;
            try {
                getActivity().startActivity(new Intent(view).setPackage(browserPackage));
                call.resolve();
                return;
            } catch (ActivityNotFoundException | SecurityException ignored) {
                // Continue if the browser cannot open this URL.
            }
        }
        call.reject("No other browser is available");
    }
}
