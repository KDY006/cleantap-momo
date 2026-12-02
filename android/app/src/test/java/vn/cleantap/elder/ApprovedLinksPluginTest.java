package vn.cleantap.elder;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.content.Intent;
import org.junit.Test;

public class ApprovedLinksPluginTest {

    @Test
    public void acceptsStandardHttpAndHttpsHosts() {
        assertTrue(ApprovedLinksPlugin.isSafeWebParts("https", "vnexpress.net", null));
        assertTrue(ApprovedLinksPlugin.isSafeWebParts("HTTP", "momo.vn", ""));
    }

    @Test
    public void rejectsUnsafeSchemesMissingHostOrUserInfo() {
        assertFalse(ApprovedLinksPlugin.isSafeWebParts("javascript", "alert(1)", null));
        assertFalse(ApprovedLinksPlugin.isSafeWebParts("file", "localhost", null));
        assertFalse(ApprovedLinksPlugin.isSafeWebParts("https", "", null));
        assertFalse(ApprovedLinksPlugin.isSafeWebParts("https", null, null));
        assertFalse(ApprovedLinksPlugin.isSafeWebParts("https", "evil.example", "bank@"));
    }

    @Test
    public void extractsSafeShareAndViewIntents() {
        assertArrayEquals(
            new String[] { "url", "https://vnexpress.net" },
            MainActivity.extractShareParts(Intent.ACTION_VIEW, null, "https", "vnexpress.net", null, "https://vnexpress.net", null)
        );
        assertArrayEquals(
            new String[] { "text", "Kiểm tra link https://example.vn" },
            MainActivity.extractShareParts(Intent.ACTION_SEND, "text/plain", null, null, null, null, "  Kiểm tra link https://example.vn  ")
        );
        assertArrayEquals(
            new String[] { "text", "https://momo.vn" },
            MainActivity.extractShareParts(Intent.ACTION_SEND, "text/x-uri", null, null, null, null, "https://momo.vn")
        );
        assertNull(MainActivity.extractShareParts(Intent.ACTION_VIEW, null, "javascript", "alert(1)", null, "javascript://alert(1)", null));
        assertNull(MainActivity.extractShareParts(Intent.ACTION_SEND, "text/plain", null, null, null, null, "   "));
    }
}
