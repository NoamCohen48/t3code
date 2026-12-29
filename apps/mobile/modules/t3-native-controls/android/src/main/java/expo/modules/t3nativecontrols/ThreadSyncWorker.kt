package expo.modules.t3nativecontrols

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.jstasks.HeadlessJsTaskEventListener
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Lets the app's JavaScript catch up on finished threads while the app is closed. A headless task
 * is what keeps JavaScript timers running off screen, and the connection depends on them.
 */
class ThreadSyncWorker(context: Context, parameters: WorkerParameters) :
  CoroutineWorker(context, parameters) {

  override suspend fun doWork(): Result = withContext(Dispatchers.Main) {
    val host = (applicationContext as? ReactApplication)?.reactHost
    val context = host?.let { withTimeoutOrNull(START_LIMIT_MS) { it.awaitContext() } }
    if (context != null) {
      withTimeoutOrNull(TASK_LIMIT_MS) { HeadlessJsTaskContext.getInstance(context).runTask() }
    }
    Result.success()
  }

  private suspend fun ReactHost.awaitContext(): ReactContext =
    currentReactContext ?: suspendCancellableCoroutine { continuation ->
      val listener = object : ReactInstanceEventListener {
        override fun onReactContextInitialized(context: ReactContext) {
          removeReactInstanceEventListener(this)
          if (continuation.isActive) continuation.resume(context)
        }
      }
      addReactInstanceEventListener(listener)
      continuation.invokeOnCancellation { removeReactInstanceEventListener(listener) }
      start()
    }

  private suspend fun HeadlessJsTaskContext.runTask() =
    suspendCancellableCoroutine { continuation ->
      var startedId = 0
      val listener = object : HeadlessJsTaskEventListener {
        override fun onHeadlessJsTaskStart(taskId: Int) = Unit

        override fun onHeadlessJsTaskFinish(finishedId: Int) {
          if (finishedId != startedId) return
          removeTaskEventListener(this)
          if (continuation.isActive) continuation.resume(Unit)
        }
      }
      addTaskEventListener(listener)
      continuation.invokeOnCancellation { removeTaskEventListener(listener) }
      startedId = startTask(
        HeadlessJsTaskConfig(TASK, Arguments.createMap(), TASK_LIMIT_MS, true),
      )
    }

  companion object {
    private const val TASK = "T3ThreadSync"
    private const val START_LIMIT_MS = 30_000L
    private const val TASK_LIMIT_MS = 90_000L

    /** 15 minutes is the shortest interval Android allows. */
    private const val INTERVAL_MINUTES = 15L

    fun schedule(context: Context) {
      val request = PeriodicWorkRequestBuilder<ThreadSyncWorker>(INTERVAL_MINUTES, TimeUnit.MINUTES)
        .setInitialDelay(INTERVAL_MINUTES, TimeUnit.MINUTES)
        .setConstraints(
          Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .setRequiresBatteryNotLow(true)
            .build(),
        )
        .build()
      WorkManager.getInstance(context)
        .enqueueUniquePeriodicWork(TASK, ExistingPeriodicWorkPolicy.KEEP, request)
    }
  }
}
