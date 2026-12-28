package com.bostaurus.bostaurus_mobile

import android.content.ContentValues
import android.content.Intent
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "bostaurus/reports")
            .setMethodCallHandler { call, result ->
                val supplied = call.argument<String>("path")
                if (supplied.isNullOrBlank()) {
                    result.error("INVALID_PATH", "The report file path is missing.", null)
                    return@setMethodCallHandler
                }
                val file = privateReportFile(this, supplied)
                if (file == null) {
                    result.error("INVALID_PATH", "The report file is unavailable.", null)
                    return@setMethodCallHandler
                }
                when (call.method) {
                    "openPdf" -> {
                        try {
                            val intent = Intent(this, ReportViewerActivity::class.java).apply {
                                putExtra("reportPath", file.path)
                            }
                            startActivity(intent)
                            result.success(null)
                        } catch (_: Exception) {
                            result.error("OPEN_FAILED", "The report could not be opened.", null)
                        }
                    }
                    "savePdf" -> {
                        val fileName = call.argument<String>("fileName")
                            ?.takeIf { it.isNotBlank() }
                            ?: file.name
                        try {
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                                val values = ContentValues().apply {
                                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                                    put(MediaStore.Downloads.MIME_TYPE, "application/pdf")
                                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                                    put(MediaStore.Downloads.IS_PENDING, 1)
                                }
                                val resolver = applicationContext.contentResolver
                                val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                                    ?: throw IllegalStateException("Download destination unavailable")
                                resolver.openOutputStream(uri)?.use { out ->
                                    file.inputStream().use { input -> input.copyTo(out) }
                                } ?: throw IllegalStateException("Could not open output stream")
                                values.clear()
                                values.put(MediaStore.Downloads.IS_PENDING, 0)
                                resolver.update(uri, values, null, null)
                                result.success("Downloads/$fileName")
                            } else {
                                val uri = FileProvider.getUriForFile(
                                    this,
                                    "${applicationContext.packageName}.report_files",
                                    file,
                                )
                                val share = Intent(Intent.ACTION_SEND).apply {
                                    type = "application/pdf"
                                    putExtra(Intent.EXTRA_STREAM, uri)
                                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                }
                                startActivity(Intent.createChooser(share, "Save or share PDF report"))
                                result.success(fileName)
                            }
                        } catch (_: Exception) {
                            result.error("SAVE_FAILED", "The report could not be saved.", null)
                        }
                    }
                    else -> result.notImplemented()
                }
            }
    }
}
