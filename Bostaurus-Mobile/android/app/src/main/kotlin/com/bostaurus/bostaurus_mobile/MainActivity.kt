package com.bostaurus.bostaurus_mobile

import android.content.Intent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "bostaurus/reports")
            .setMethodCallHandler { call, result ->
                if (call.method != "openPdf") {
                    result.notImplemented()
                    return@setMethodCallHandler
                }
                val supplied = call.argument<String>("path")
                if (supplied.isNullOrBlank()) {
                    result.error("INVALID_PATH", "The report file path is missing.", null)
                    return@setMethodCallHandler
                }
                try {
                    val file = privateReportFile(this, supplied)
                    if (file == null) {
                        result.error("INVALID_PATH", "The report file is unavailable.", null)
                        return@setMethodCallHandler
                    }
                    val intent = Intent(this, ReportViewerActivity::class.java).apply {
                        putExtra("reportPath", file.path)
                    }
                    startActivity(intent)
                    result.success(null)
                } catch (_: Exception) {
                    result.error("OPEN_FAILED", "The report could not be opened.", null)
                }
            }
    }
}
