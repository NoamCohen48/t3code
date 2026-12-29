package expo.modules.t3nativecontrols

import com.t3tools.media.beginBackgroundDownload
import com.t3tools.media.endBackgroundDownload
import com.t3tools.media.showBackgroundDownloadProgress
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.delay

/** Keeps the app's network while a download runs in the app. See BackgroundDownloadJob. */
class T3BackgroundDownloadsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("T3BackgroundDownloads")

    // Before the download starts: Android only accepts the job while the app is on screen.
    Function("begin") { name: String ->
      appContext.reactContext?.let { beginBackgroundDownload(it, name) } ?: 0
    }

    Function("progress") { id: Int, percent: Int -> showBackgroundDownloadProgress(id, percent) }

    Function("end") { id: Int ->
      appContext.reactContext?.let { endBackgroundDownload(it, id) }
      Unit
    }

    // React Native stops JavaScript timers while the app is off screen.
    AsyncFunction("wait") Coroutine { milliseconds: Long -> delay(milliseconds) }
  }
}
