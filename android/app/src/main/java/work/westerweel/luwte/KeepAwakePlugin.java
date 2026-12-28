package work.westerweel.luwte;

import android.view.WindowManager;
import android.webkit.WebView;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * The screen stays on while a session plays, and may sleep again after its gentle end.
 *
 * The web app asks for that with the Screen Wake Lock API (web/js/main.js: navigator.wakeLock.request('screen') at a
 * touch or a switch press, release() when the session has faded out). An Android WebView may not have that API, or
 * refuse it, so the app brings its own: res/raw/keep_awake.js is run in the page before the page's own scripts and
 * puts a navigator.wakeLock there that calls set() below, which sets or clears the window's FLAG_KEEP_SCREEN_ON.
 * No permission is needed for that flag (WAKE_LOCK is for PowerManager's locks, which are not used).
 */
@CapacitorPlugin(name = "KeepAwake")
public class KeepAwakePlugin extends Plugin {

    // load() runs when the bridge registers its plugins, before it loads the page (Bridge: registerAllPlugins, then
    // loadWebView), so the script is in place for the first document.
    @Override
    public void load() {
        WebView webView = bridge.getWebView();
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            try {
                String origin = bridge.getScheme() + "://" + bridge.getHost();
                WebViewCompat.addDocumentStartJavaScript(webView, script(), Collections.singleton(origin));
                return;
            } catch (IOException | IllegalArgumentException ex) {
                Logger.warn("KeepAwake", "could not add the wake lock script: " + ex.getMessage());
            }
        }
        // A WebView too old for a document-start script (before 2021): the screen simply stays on while Luwte is in
        // front, also after a session's end.
        keepScreenOn(true);
    }

    /** { on: true } keeps the screen on while the app is in front; { on: false } lets it sleep again. */
    @PluginMethod
    public void set(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        keepScreenOn(on);
        call.resolve();
    }

    private void keepScreenOn(boolean on) {
        getActivity()
            .runOnUiThread(() -> {
                if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
    }

    private String script() throws IOException {
        try (InputStream in = getContext().getResources().openRawResource(R.raw.keep_awake)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            return out.toString(StandardCharsets.UTF_8.name());
        }
    }
}
