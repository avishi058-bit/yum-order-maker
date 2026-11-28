package com.habikta.pos;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;

import com.sunmi.peripheral.printer.InnerPrinterCallback;
import com.sunmi.peripheral.printer.InnerPrinterException;
import com.sunmi.peripheral.printer.InnerPrinterManager;
import com.sunmi.peripheral.printer.InnerResultCallback;
import com.sunmi.peripheral.printer.SunmiPrinterService;

/**
 * Register app for the Sunmi T2 Mini.
 * Shows the /pos page of the site full screen and gives it window.SunmiPOS:
 *   openDrawer()        - kicks the cash drawer connected to the device
 *   printImage(base64)  - prints a PNG receipt on the built-in 80mm printer, then cuts
 *   isPrinterReady()    - true once the Sunmi printer service is connected
 *   deviceName()        - device model, saved with the till opening
 */
public class MainActivity extends Activity {

    private static final String PREFS = "pos";
    private static final String KEY_URL = "url";

    private WebView webView;
    private volatile SunmiPrinterService printer;
    private int cornerTaps = 0;
    private long lastCornerTap = 0;

    private final InnerResultCallback quiet = new InnerResultCallback() {
        @Override public void onRunResult(boolean isSuccess) { }
        @Override public void onReturnString(String result) { }
        @Override public void onRaiseException(int code, String msg) { }
        @Override public void onPrintResult(int code, String msg) { }
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));

        // Hidden corner (top-left): 5 quick taps open the "page address" setting.
        View corner = new View(this);
        corner.setOnTouchListener((v, e) -> {
            if (e.getAction() == MotionEvent.ACTION_DOWN) onCornerTap();
            return false;
        });
        FrameLayout.LayoutParams cornerLp = new FrameLayout.LayoutParams(90, 90, Gravity.TOP | Gravity.LEFT);
        root.addView(corner, cornerLp);
        setContentView(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setUserAgentString(s.getUserAgentString() + " HabiktaPOS/" + BuildConfig.VERSION_NAME);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.addJavascriptInterface(new Bridge(), "SunmiPOS");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    view.loadData(
                        "<html dir='rtl'><body style='background:#111;color:#eee;font-family:sans-serif;text-align:center;padding-top:20%'>"
                            + "<h2>אין חיבור לאינטרנט</h2><p>בודק שוב בעוד כמה שניות…</p>"
                            + "<script>setTimeout(function(){location.href='" + currentUrl() + "'},5000)</script></body></html>",
                        "text/html; charset=utf-8", "UTF-8");
                }
            }
        });

        bindPrinter();
        webView.loadUrl(currentUrl());
    }

    private String currentUrl() {
        return getSharedPreferences(PREFS, MODE_PRIVATE).getString(KEY_URL, BuildConfig.POS_URL);
    }

    private void onCornerTap() {
        long now = System.currentTimeMillis();
        cornerTaps = (now - lastCornerTap < 800) ? cornerTaps + 1 : 1;
        lastCornerTap = now;
        if (cornerTaps < 5) return;
        cornerTaps = 0;
        final EditText input = new EditText(this);
        input.setText(currentUrl());
        new AlertDialog.Builder(this)
            .setTitle("כתובת דף הקופה")
            .setView(input)
            .setPositiveButton("שמור", (d, w) -> {
                String url = input.getText().toString().trim();
                if (url.startsWith("https://")) {
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putString(KEY_URL, url).apply();
                    webView.loadUrl(url);
                } else {
                    Toast.makeText(this, "הכתובת חייבת להתחיל ב-https://", Toast.LENGTH_LONG).show();
                }
            })
            .setNeutralButton("ברירת מחדל", (d, w) -> {
                getSharedPreferences(PREFS, MODE_PRIVATE).edit().remove(KEY_URL).apply();
                webView.loadUrl(BuildConfig.POS_URL);
            })
            .setNegativeButton("ביטול", null)
            .show();
    }

    private void bindPrinter() {
        try {
            InnerPrinterManager.getInstance().bindService(this, new InnerPrinterCallback() {
                @Override protected void onConnected(SunmiPrinterService service) { printer = service; }
                @Override protected void onDisconnected() { printer = null; }
            });
        } catch (InnerPrinterException e) {
            printer = null;
        }
    }

    // ESC p 0 25 250 - standard drawer kick (pin 2), and Sunmi's own DLE DC4 drawer pulse.
    private static final byte[] DRAWER_ESC_P = new byte[]{0x1B, 0x70, 0x00, 0x19, (byte) 0xFA};
    private static final byte[] DRAWER_DLE_DC4 = new byte[]{0x10, 0x14, 0x00, 0x00, 0x00};

    private class Bridge {
        @JavascriptInterface
        public boolean openDrawer() {
            SunmiPrinterService p = printer;
            if (p == null) { bindPrinter(); return false; }
            try {
                p.openDrawer(quiet);
                return true;
            } catch (Throwable first) {
                try {
                    p.sendRAWData(DRAWER_ESC_P, quiet);
                    p.sendRAWData(DRAWER_DLE_DC4, quiet);
                    return true;
                } catch (Throwable second) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public boolean printImage(String base64Png) {
            SunmiPrinterService p = printer;
            if (p == null) { bindPrinter(); return false; }
            try {
                byte[] bytes = Base64.decode(base64Png, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                if (bmp == null) return false;
                p.printerInit(quiet);
                p.setAlignment(1, quiet);
                p.printBitmap(bmp, quiet);
                p.lineWrap(4, quiet);
                try { p.cutPaper(quiet); } catch (Throwable ignored) { /* no cutter */ }
                return true;
            } catch (Throwable e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean isPrinterReady() {
            return printer != null;
        }

        @JavascriptInterface
        public String deviceName() {
            return Build.MANUFACTURER + " " + Build.MODEL;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
    }

    @Override
    protected void onDestroy() {
        try { InnerPrinterManager.getInstance().unBindService(this, null); } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
