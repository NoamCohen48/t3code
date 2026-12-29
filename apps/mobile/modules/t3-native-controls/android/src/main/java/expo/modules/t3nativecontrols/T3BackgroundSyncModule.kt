package expo.modules.t3nativecontrols

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Schedules the thread catch-up that runs while the app is closed. See ThreadSyncWorker. */
class T3BackgroundSyncModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("T3BackgroundSync")

    AsyncFunction("schedule") {
      appContext.reactContext?.let { ThreadSyncWorker.schedule(it.applicationContext) }
      Unit
    }
  }
}
