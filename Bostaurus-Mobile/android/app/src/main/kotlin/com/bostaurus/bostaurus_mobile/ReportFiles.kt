package com.bostaurus.bostaurus_mobile

import android.content.Context
import java.io.File

/** Flutter's Directory.systemTemp uses codeCacheDir on current Android engines. */
internal fun privateReportFile(context: Context, supplied: String): File? {
    val file = File(supplied).canonicalFile
    val roots = listOf(context.cacheDir, context.codeCacheDir)
        .flatMap { base ->
            listOf("bostaurus_reports", "bostaurus_staff_reports")
                .map { File(base, it).canonicalFile }
        }
    return file.takeIf {
        it.isFile && roots.any { root -> it.path.startsWith(root.path + File.separator) }
    }
}
