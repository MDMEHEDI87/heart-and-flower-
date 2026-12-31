package com.example

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.ui.theme.MyApplicationTheme
import java.io.IOException
import kotlinx.coroutines.delay

private const val LOCAL_ORIGIN_HOST = "local.flowers"
private const val START_URL = "https://$LOCAL_ORIGIN_HOST/index.html"
private const val NEXT_PAGE_URL = "https://mdmehedi87.github.io/nur/"

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(Color.BLACK),
      navigationBarStyle = SystemBarStyle.dark(Color.BLACK),
    )
    hideSystemBars()

    setContent {
      MyApplicationTheme(darkTheme = true, dynamicColor = false) {
        Box(
          modifier = Modifier
            .fillMaxSize()
            .background(androidx.compose.ui.graphics.Color.Black)
        ) {
          FloralHeartExperience()
        }
      }
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) hideSystemBars()
  }

  private fun hideSystemBars() {
    val controller = WindowCompat.getInsetsController(window, window.decorView)
    controller.systemBarsBehavior =
      WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    controller.hide(WindowInsetsCompat.Type.systemBars())
  }
}

@Composable
private fun FloralHeartExperience() {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current

  var showNextPage by remember { mutableStateOf(false) }
  var veilActive by remember { mutableStateOf(false) }
  var nextPageUrl by remember { mutableStateOf(NEXT_PAGE_URL) }

  val heartWebView = remember {
    createHeartWebView(context) { url ->
      if (url.startsWith("https://")) {
        nextPageUrl = url
        veilActive = true
        showNextPage = true
      }
    }
  }

  val nextWebView = remember {
    createNextWebView(context)
  }

  // Warm up the second page softly after the intro WebGL scene compiles so transition is instant
  LaunchedEffect(Unit) {
    delay(4800L)
    nextWebView.loadUrl(NEXT_PAGE_URL)
  }

  // Once the user triggers transition, crossfade cleanly through the radiant cobalt-black veil
  LaunchedEffect(showNextPage) {
    if (showNextPage) {
      if (nextWebView.url != nextPageUrl) {
        nextWebView.loadUrl(nextPageUrl)
      }
      heartWebView.onPause()
      nextWebView.onResume()
      delay(220L)
      veilActive = false
    } else {
      heartWebView.onResume()
    }
  }

  // Smooth back gesture from the second page returns inside the heart cleanly
  BackHandler(enabled = showNextPage) {
    if (nextWebView.canGoBack()) {
      nextWebView.goBack()
    } else {
      showNextPage = false
      heartWebView.evaluateJavascript("window.__resetPortal?.();", null)
    }
  }

  DisposableEffect(lifecycleOwner, heartWebView, nextWebView) {
    val observer = LifecycleEventObserver { _, event ->
      when (event) {
        Lifecycle.Event.ON_RESUME -> {
          if (showNextPage) nextWebView.onResume() else heartWebView.onResume()
        }
        Lifecycle.Event.ON_PAUSE -> {
          heartWebView.onPause()
          nextWebView.onPause()
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
      heartWebView.destroy()
      nextWebView.destroy()
    }
  }

  Box(modifier = Modifier.fillMaxSize()) {
    // Primary Floral Heart WebGL2 canvas
    AndroidView(
      factory = { heartWebView },
      modifier = Modifier
        .fillMaxSize()
        .testTag("floral_heart_webview"),
    )

    // Preloaded destination page fades in smoothly with zero white flash or jump
    androidx.compose.animation.AnimatedVisibility(
      visible = showNextPage,
      enter = fadeIn(animationSpec = tween(durationMillis = 720)),
      exit = fadeOut(animationSpec = tween(durationMillis = 520)),
      modifier = Modifier.fillMaxSize(),
    ) {
      AndroidView(
        factory = { nextWebView },
        modifier = Modifier
          .fillMaxSize()
          .testTag("next_page_webview"),
      )
    }

    // Subtle cobalt-obsidian transition bridge veil
    androidx.compose.animation.AnimatedVisibility(
      visible = veilActive,
      enter = fadeIn(animationSpec = tween(durationMillis = 180)),
      exit = fadeOut(animationSpec = tween(durationMillis = 820)),
      modifier = Modifier.fillMaxSize(),
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(
            Brush.radialGradient(
              colors = listOf(
                androidx.compose.ui.graphics.Color(0xFF1A3C8A),
                androidx.compose.ui.graphics.Color(0xFF060B22),
                androidx.compose.ui.graphics.Color.Black,
              )
            )
          )
      )
    }
  }
}

private class FloralBridge(
  private val onOpenNext: (String) -> Unit,
) {
  @JavascriptInterface
  fun openNext(url: String) {
    onOpenNext(url)
  }
}

@SuppressLint("SetJavaScriptEnabled")
private fun createHeartWebView(
  context: Context,
  onOpenNext: (String) -> Unit,
): WebView {
  return WebView(context).apply {
    setBackgroundColor(Color.BLACK)
    setLayerType(View.LAYER_TYPE_HARDWARE, null)
    isHorizontalScrollBarEnabled = false
    isVerticalScrollBarEnabled = false
    overScrollMode = View.OVER_SCROLL_NEVER

    settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = false
      allowFileAccess = false
      allowContentAccess = false
      cacheMode = WebSettings.LOAD_NO_CACHE
      mediaPlaybackRequiresUserGesture = true
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
    }

    addJavascriptInterface(
      FloralBridge { url -> post { onOpenNext(url) } },
      "FloralBridge",
    )

    webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest,
      ): Boolean {
        val url = request.url.toString()
        if (url.startsWith("https://")) {
          post { onOpenNext(url) }
          return true
        }
        return true
      }

      override fun onRenderProcessGone(
        view: WebView,
        detail: android.webkit.RenderProcessGoneDetail,
      ): Boolean {
        return true
      }

      override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest,
      ): WebResourceResponse? {
        val uri = request.url
        if (uri.host != LOCAL_ORIGIN_HOST) return null
        val rawPath = uri.path?.trimStart('/').orEmpty()
        if (rawPath.contains("..")) {
          return WebResourceResponse("text/plain", "UTF-8", 400, "Bad Request", emptyMap(), null)
        }
        val assetPath = if (rawPath.isEmpty()) "web/index.html" else "web/$rawPath"
        return try {
          val stream = context.assets.open(assetPath)
          WebResourceResponse(
            mimeTypeFor(assetPath),
            "UTF-8",
            200,
            "OK",
            mapOf("Access-Control-Allow-Origin" to "*"),
            stream,
          )
        } catch (_: IOException) {
          WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), null)
        }
      }
    }

    loadUrl(START_URL)
  }
}

@SuppressLint("SetJavaScriptEnabled")
private fun createNextWebView(context: Context): WebView {
  return WebView(context).apply {
    setBackgroundColor(Color.BLACK)
    setLayerType(View.LAYER_TYPE_HARDWARE, null)
    isHorizontalScrollBarEnabled = false
    isVerticalScrollBarEnabled = false
    overScrollMode = View.OVER_SCROLL_NEVER

    settings.apply {
      javaScriptEnabled = true
      domStorageEnabled = true
      allowFileAccess = false
      allowContentAccess = false
      mediaPlaybackRequiresUserGesture = false
      useWideViewPort = true
      loadWithOverviewMode = true
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
    }

    webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(
        view: WebView,
        request: WebResourceRequest,
      ): Boolean {
        val scheme = request.url.scheme?.lowercase()
        return !(scheme == "https" || scheme == "http")
      }

      override fun onRenderProcessGone(
        view: WebView,
        detail: android.webkit.RenderProcessGoneDetail,
      ): Boolean {
        return true
      }
    }
  }
}

private fun mimeTypeFor(path: String): String {
  return when (path.substringAfterLast('.', "").lowercase()) {
    "html" -> "text/html"
    "css" -> "text/css"
    "js", "mjs" -> "application/javascript"
    "glsl", "vert", "frag" -> "text/plain"
    "json" -> "application/json"
    "svg" -> "image/svg+xml"
    "png" -> "image/png"
    "jpg", "jpeg" -> "image/jpeg"
    else -> "application/octet-stream"
  }
}
