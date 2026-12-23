package com.folio.notes;

import android.annotation.SuppressLint;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends AppCompatActivity {
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String GEMINI_API_HOST = "generativelanguage.googleapis.com";
    private static final String START_URL = "https://" + APP_HOST + "/index.html";
    private static final int LIGHT_BG_COLOR = Color.parseColor("#FFFBEB");
    private static final int DARK_BG_COLOR = Color.parseColor("#141210");

    private WebView webView;
    private ValueCallback<Uri[]> pendingFileCallback;
    private Uri pendingCameraUri;
    private ActivityResultLauncher<Intent> fileChooserLauncher;
    private OnBackPressedCallback backPressedCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        boolean systemDark = (getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        applySystemBarTheme(systemDark);

        fileChooserLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (pendingFileCallback == null) {
                        pendingCameraUri = null;
                        return;
                    }
                    Uri[] uris = null;
                    if (result.getResultCode() == RESULT_OK) {
                        Intent data = result.getData();
                        Uri picked = data != null ? data.getData() : null;
                        if (picked != null) {
                            uris = new Uri[]{picked};
                        } else if (pendingCameraUri != null) {
                            uris = new Uri[]{pendingCameraUri};
                        }
                    }
                    pendingFileCallback.onReceiveValue(uris);
                    pendingFileCallback = null;
                    pendingCameraUri = null;
                }
        );

        webView = new WebView(this);
        webView.setBackgroundColor(systemDark ? DARK_BG_COLOR : LIGHT_BG_COLOR);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(APP_HOST)
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView.setWebViewClient(new WebViewClient() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request
            ) {
                Uri uri = request.getUrl();
                String host = uri.getHost();
                if (APP_HOST.equals(host)) {
                    return assetLoader.shouldInterceptRequest(uri);
                }
                if (GEMINI_API_HOST.equals(host) && "https".equalsIgnoreCase(uri.getScheme())) {
                    return null;
                }
                return new WebResourceResponse(
                        "text/plain",
                        "utf-8",
                        403,
                        "Offline Only",
                        null,
                        new ByteArrayInputStream(new byte[0])
                );
            }

            @Override
            public boolean shouldOverrideUrlLoading(
                    @NonNull WebView view,
                    @NonNull WebResourceRequest request
            ) {
                Uri uri = request.getUrl();
                return !APP_HOST.equals(uri.getHost());
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams fileChooserParams
            ) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = filePathCallback;
                pendingCameraUri = null;

                boolean wantsImage = false;
                if (fileChooserParams != null && fileChooserParams.getAcceptTypes() != null) {
                    for (String type : fileChooserParams.getAcceptTypes()) {
                        if (type != null && type.toLowerCase().contains("image")) {
                            wantsImage = true;
                            break;
                        }
                    }
                }

                try {
                    if (wantsImage) {
                        boolean capturePreferred =
                                fileChooserParams != null && fileChooserParams.isCaptureEnabled();
                        Intent cameraIntent = createCameraIntent();
                        Intent galleryIntent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                        galleryIntent.addCategory(Intent.CATEGORY_OPENABLE);
                        galleryIntent.setType("image/*");

                        if (capturePreferred && cameraIntent != null) {
                            fileChooserLauncher.launch(cameraIntent);
                            return true;
                        }

                        if (cameraIntent != null) {
                            Intent chooser = Intent.createChooser(galleryIntent, null);
                            chooser.putExtra(
                                    Intent.EXTRA_INITIAL_INTENTS,
                                    new Intent[]{cameraIntent}
                            );
                            fileChooserLauncher.launch(chooser);
                        } else {
                            fileChooserLauncher.launch(galleryIntent);
                        }
                        return true;
                    }

                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "application/json",
                            "text/plain",
                            "application/octet-stream"
                    });
                    fileChooserLauncher.launch(intent);
                    return true;
                } catch (Exception e) {
                    pendingFileCallback = null;
                    pendingCameraUri = null;
                    return false;
                }
            }
        });

        webView.addJavascriptInterface(new FolioBridge(), "FolioAndroid");

        backPressedCallback = new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                webView.evaluateJavascript(
                        "(function(){return window.__folioHandleBack ? Boolean(window.__folioHandleBack()) : false;})()",
                        value -> {
                            if (!"true".equals(value)) {
                                setEnabled(false);
                                getOnBackPressedDispatcher().onBackPressed();
                                setEnabled(true);
                            }
                        }
                );
            }
        };
        getOnBackPressedDispatcher().addCallback(this, backPressedCallback);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    @Nullable
    private Intent createCameraIntent() {
        Intent cameraIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (cameraIntent.resolveActivity(getPackageManager()) == null) {
            return null;
        }
        try {
            File cameraDir = new File(getCacheDir(), "camera");
            if (!cameraDir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                cameraDir.mkdirs();
            }
            File photoFile = new File(cameraDir, "folio_" + System.currentTimeMillis() + ".jpg");
            Uri photoUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    photoFile
            );
            pendingCameraUri = photoUri;
            cameraIntent.putExtra(MediaStore.EXTRA_OUTPUT, photoUri);
            cameraIntent.addFlags(
                    Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION
            );
            return cameraIntent;
        } catch (Exception e) {
            pendingCameraUri = null;
            return null;
        }
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onDestroy() {
        if (pendingFileCallback != null) {
            pendingFileCallback.onReceiveValue(null);
            pendingFileCallback = null;
        }
        pendingCameraUri = null;
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void applySystemBarTheme(boolean isDark) {
        int bgColor = isDark ? DARK_BG_COLOR : LIGHT_BG_COLOR;
        getWindow().setStatusBarColor(bgColor);
        getWindow().setNavigationBarColor(bgColor);
        if (webView != null) {
            webView.setBackgroundColor(bgColor);
        }
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isDark);
            controller.setAppearanceLightNavigationBars(!isDark);
        }
    }

    private String sanitizeFilename(String rawName) {
        String name = rawName == null ? "folio-export.txt" : rawName.trim();
        name = name.replaceAll("[\\\\/:*?\"<>|]+", "-").replaceAll("^\\.+", "");
        return name.isEmpty() ? "folio-export.txt" : name;
    }

    private String normalizeMimeType(String mimeType) {
        if (mimeType == null || mimeType.trim().isEmpty()) {
            return "text/plain";
        }
        int semicolon = mimeType.indexOf(';');
        return semicolon >= 0 ? mimeType.substring(0, semicolon).trim() : mimeType.trim();
    }

    private final class FolioBridge {
        @JavascriptInterface
        public void setTheme(boolean isDark) {
            runOnUiThread(() -> applySystemBarTheme(isDark));
        }

        @JavascriptInterface
        public String exportFile(String rawFilename, String rawMimeType, String content) {
            String filename = sanitizeFilename(rawFilename);
            String mimeType = normalizeMimeType(rawMimeType);
            byte[] bytes = (content == null ? "" : content).getBytes(StandardCharsets.UTF_8);

            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, filename);
                    values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
                    values.put(
                            MediaStore.Downloads.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + File.separator + "Folio"
                    );
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        return "ERROR:MediaStore insert failed";
                    }
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out == null) {
                            return "ERROR:Output stream unavailable";
                        }
                        out.write(bytes);
                        out.flush();
                    }
                    return "OK:Downloads/Folio/" + filename;
                } else {
                    File baseDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (baseDir == null) {
                        baseDir = getFilesDir();
                    }
                    File outDir = new File(baseDir, "Folio");
                    if (!outDir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        outDir.mkdirs();
                    }
                    File outFile = new File(outDir, filename);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    return "OK:" + outFile.getAbsolutePath();
                }
            } catch (Exception e) {
                return "ERROR:" + e.getMessage();
            }
        }
    }
}
