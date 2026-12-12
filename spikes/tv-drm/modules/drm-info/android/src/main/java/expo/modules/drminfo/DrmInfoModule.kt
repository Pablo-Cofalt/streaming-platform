package expo.modules.drminfo

import android.app.ActivityManager
import android.content.Context
import android.media.MediaDrm
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

private val WIDEVINE = UUID.fromString("edef8ba9-79d6-4ace-a3c8-27dcd51d21ed")

class DrmInfoModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DrmInfo")

    // Widevine properties: securityLevel is L1 (hardware) or L3 (software).
    Function("getWidevineInfo") {
      if (!MediaDrm.isCryptoSchemeSupported(WIDEVINE)) {
        return@Function mapOf("supported" to false)
      }
      val drm = MediaDrm(WIDEVINE)
      try {
        fun prop(key: String): String? = try { drm.getPropertyString(key) } catch (e: Exception) { null }
        mapOf(
          "supported" to true,
          "securityLevel" to prop("securityLevel"),
          "version" to prop("version"),
          "systemId" to prop("systemId"),
          "hdcpLevel" to prop("hdcpLevel"),
          "maxHdcpLevel" to prop("maxHdcpLevel"),
        )
      } finally {
        if (Build.VERSION.SDK_INT >= 28) drm.close() else @Suppress("DEPRECATION") drm.release()
      }
    }

    Function("getDeviceInfo") {
      val context = appContext.reactContext
      val memory = ActivityManager.MemoryInfo()
      (context?.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.getMemoryInfo(memory)
      mapOf(
        "manufacturer" to Build.MANUFACTURER,
        "model" to Build.MODEL,
        "sdk" to Build.VERSION.SDK_INT,
        "abis" to Build.SUPPORTED_ABIS.joinToString(","),
        "totalMemMb" to memory.totalMem / (1024 * 1024),
        "availMemMb" to memory.availMem / (1024 * 1024),
      )
    }
  }
}
