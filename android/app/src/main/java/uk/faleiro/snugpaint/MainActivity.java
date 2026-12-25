package uk.faleiro.snugpaint;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.MediaScannerConnection;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * Ultra-lightweight, crash-proof native Android wrapper for SnugPaint.
 * Works smoothly across Android 7-16 (including Pixel 6 & tablets) with hardware-accelerated
 * Canvas 2D, finger touch, active stylus Pointer Events, offline IndexedDB/cache support,
 * native Android Gallery PNG saving (Scoped Storage), and native Android PrintManager support.
 */
public class MainActivity extends Activity {
    private static final String APP_URL = "https://colouring.faleiro.uk/";
    private static final String APP_HOST = "colouring.faleiro.uk";
    private WebView webView;
    private WebView activePrintWebView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#FFF8F0"));
        window.setNavigationBarColor(Color.parseColor("#FFF8F0"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#FFF8F0"));
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK);

        webView.addJavascriptInterface(new SnugPaintBridge(), "SnugPaintNative");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri != null && APP_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if (uri != null) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                }
                return true;
            }
        });

        setContentView(webView);

        String targetUrl = APP_URL;
        Intent intent = getIntent();
        if (intent != null && intent.getData() != null && APP_HOST.equalsIgnoreCase(intent.getData().getHost())) {
            targetUrl = intent.getData().toString();
        }
        webView.loadUrl(targetUrl);
    }

    private class SnugPaintBridge {
        @JavascriptInterface
        public void saveImage(String base64Png, String rawFilename) {
            if (base64Png == null || base64Png.isEmpty()) return;
            String cleanBase64 = base64Png;
            int comma = cleanBase64.indexOf(',');
            if (comma >= 0) {
                cleanBase64 = cleanBase64.substring(comma + 1);
            }
            String safeName = (rawFilename == null || rawFilename.trim().isEmpty())
                ? "snugpaint-drawing.png"
                : rawFilename.replaceAll("[^a-zA-Z0-9._-]", "-");
            if (!safeName.toLowerCase().endsWith(".png")) {
                safeName = safeName + ".png";
            }

            try {
                byte[] bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
                boolean saved = false;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/SnugPaint");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);

                    Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out != null) {
                                out.write(bytes);
                                out.flush();
                                saved = true;
                            }
                        }
                        values.clear();
                        values.put(MediaStore.Images.Media.IS_PENDING, 0);
                        resolver.update(uri, values, null, null);
                    }
                } else {
                    File pictures = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
                    File dir = new File(pictures, "SnugPaint");
                    if (!dir.exists() && !dir.mkdirs()) {
                        dir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                    }
                    if (dir != null) {
                        File outFile = new File(dir, safeName);
                        try (FileOutputStream fos = new FileOutputStream(outFile)) {
                            fos.write(bytes);
                            fos.flush();
                            saved = true;
                        }
                        MediaScannerConnection.scanFile(
                            MainActivity.this,
                            new String[]{outFile.getAbsolutePath()},
                            new String[]{"image/png"},
                            null
                        );
                    }
                }

                final String msg = saved
                    ? "Saved to Pictures/SnugPaint!"
                    : "Could not save picture. Please try again.";
                runOnUiThread(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "Could not save picture on this device.",
                    Toast.LENGTH_SHORT
                ).show());
            }
        }

        @JavascriptInterface
        public void printImage(String base64Png, String rawTitle) {
            if (base64Png == null || base64Png.isEmpty()) return;
            final String cleanDataUrl = base64Png.startsWith("data:")
                ? base64Png
                : "data:image/png;base64," + base64Png;
            final String jobName = (rawTitle == null || rawTitle.trim().isEmpty())
                ? "SnugPaint Colouring Page"
                : "SnugPaint - " + rawTitle.trim();

            runOnUiThread(() -> {
                try {
                    WebView printView = new WebView(MainActivity.this);
                    printView.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (printManager != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(jobName);
                                    PrintAttributes attrs = new PrintAttributes.Builder()
                                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                                        .build();
                                    printManager.print(jobName, adapter, attrs);
                                }
                            } catch (Exception e) {
                                Toast.makeText(
                                    MainActivity.this,
                                    "Printing is not available on this device.",
                                    Toast.LENGTH_SHORT
                                ).show();
                            }
                            activePrintWebView = null;
                        }
                    });
                    activePrintWebView = printView;
                    String html = "<!doctype html><html><head><style>"
                        + "@page { size: auto; margin: 8mm; }"
                        + "html, body { margin: 0; padding: 0; height: 100%; display: flex; "
                        + "align-items: center; justify-content: center; background: #fff; }"
                        + "img { max-width: 100%; max-height: 100vh; object-fit: contain; display: block; }"
                        + "</style></head><body><img src=\"" + cleanDataUrl + "\" /></body></html>";
                    printView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
                } catch (Exception e) {
                    Toast.makeText(
                        MainActivity.this,
                        "Could not open Android Print dialog.",
                        Toast.LENGTH_SHORT
                    ).show();
                }
            });
        }
    }

    private boolean isOnline() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            Network net = cm.getActiveNetwork();
            if (net == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(net);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) {
            return true;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.getSettings().setCacheMode(
                isOnline() ? WebSettings.LOAD_DEFAULT : WebSettings.LOAD_CACHE_ELSE_NETWORK
            );
            webView.onResume();
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) {
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        activePrintWebView = null;
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
