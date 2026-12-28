package work.westerweel.luwte;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

/**
 * Luwte's one screen: the web app from the APK in Capacitor's WebView (docs/how-to/android.md). Three things are the
 * wrapper's own, because a player must never leave the play screen by accident:
 * the back button stays in the app, the system bars stay away, and the screen stays on while a session plays.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // before super.onCreate, which builds the bridge: the plugin's load() then runs before the page is loaded
        registerPlugin(KeepAwakePlugin.class);
        super.onCreate(savedInstanceState);

        // Back never closes the app. The web app keeps a guard entry in the WebView's history (web/js/main.js,
        // guardBack: pushed at the first touch or key) and decides what back means: it closes the carer screen or
        // the pincode, and on the play screen it does nothing (or asks the pincode when there is one). Before that
        // first touch there is no entry to go back to, and back does nothing at all. Without this callback the
        // activity would finish: Capacitor handles back only with its App plugin, which Luwte does not use.
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView != null && webView.canGoBack()) webView.goBack();
                }
            }
        );
        hideSystemBars();
    }

    // The bars come back when the window gets the focus again (after a dialog, the recent-apps view, a swipe from
    // the edge): hide them again, every time.
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    // Immersive: no status bar and no navigation bar over the scene. A swipe from the edge shows them for a moment,
    // over the scene (the scene does not move or resize), and they go away by themselves: that is the way out for
    // the carer (then Home), next to Android's own app pinning.
    private void hideSystemBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
