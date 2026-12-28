package com.bostaurus.bostaurus_mobile

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Bundle
import android.os.Build
import android.os.ParcelFileDescriptor
import android.view.Gravity
import android.view.WindowInsets
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.util.concurrent.Executors
import kotlin.math.min

/** Private, built-in PDF viewer: staff and customers do not need another app. */
class ReportViewerActivity : Activity() {
    private var descriptor: ParcelFileDescriptor? = null
    private var renderer: PdfRenderer? = null
    private var bitmap: Bitmap? = null
    private var pageIndex = 0
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var image: ImageView
    private lateinit var pageLabel: TextView
    private lateinit var previous: Button
    private lateinit var next: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.rgb(243, 248, 253))
            setPadding(18, 28, 18, 18)
        }
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener { view, insets ->
                val bars = insets.getInsets(WindowInsets.Type.systemBars())
                view.setPadding(18 + bars.left, 12 + bars.top, 18 + bars.right, 12 + bars.bottom)
                insets
            }
        }
        val header = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        header.addView(Button(this).apply { text = "Back"; setOnClickListener { finish() } })
        header.addView(TextView(this).apply { text = "Laboratory report"; textSize = 20f; setTextColor(Color.rgb(8, 59, 117)); setPadding(20, 0, 0, 0) })
        root.addView(header)
        image = ImageView(this).apply { adjustViewBounds = true; scaleType = ImageView.ScaleType.FIT_CENTER; contentDescription = "Laboratory report PDF page" }
        val scroll = ScrollView(this).apply { addView(image) }
        root.addView(scroll, LinearLayout.LayoutParams(-1, 0, 1f))
        val navigation = LinearLayout(this).apply { gravity = Gravity.CENTER }
        previous = Button(this).apply { text = "Previous"; setOnClickListener { pageIndex--; showPage() } }
        next = Button(this).apply { text = "Next"; setOnClickListener { pageIndex++; showPage() } }
        pageLabel = TextView(this).apply { textSize = 16f; setTextColor(Color.rgb(8, 59, 117)); setPadding(18, 12, 18, 12) }
        navigation.addView(previous)
        navigation.addView(pageLabel)
        navigation.addView(next)
        root.addView(navigation)
        setContentView(root)
        previous.isEnabled = false
        next.isEnabled = false
        pageLabel.text = "Opening report…"
        worker.execute { try {
            val supplied = intent.getStringExtra("reportPath") ?: error("Missing report")
            val file = privateReportFile(this, supplied) ?: error("Unavailable report")
            descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
            renderer = PdfRenderer(descriptor!!)
            val totalPages = renderer!!.pageCount
            if (totalPages <= 0) error("Empty report PDF")
            pageIndex = (savedInstanceState?.getInt("page") ?: 0).coerceIn(0, totalPages - 1)
            runOnUiThread { if (!isFinishing && !isDestroyed) showPage() }
        } catch (_: Exception) {
            runOnUiThread { pageLabel.text = "This report could not be opened. Download it again." }
        } }
    }

    private fun showPage() {
        val document = renderer ?: return
        val target = pageIndex
        previous.isEnabled = false
        next.isEnabled = false
        worker.execute { try { document.openPage(target).use { page ->
            val scale = min(min(resources.displayMetrics.widthPixels.toFloat(), 1400f) / page.width, 2400f / page.height)
            val rendered = Bitmap.createBitmap((page.width * scale).toInt().coerceAtLeast(1), (page.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
            rendered.eraseColor(Color.WHITE)
            page.render(rendered, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            runOnUiThread {
                if (isFinishing || isDestroyed) {
                    rendered.recycle()
                } else {
                    image.setImageBitmap(rendered)
                    bitmap?.recycle()
                    bitmap = rendered
                    pageLabel.text = "Page ${target + 1} of ${document.pageCount}"
                    previous.isEnabled = target > 0
                    next.isEnabled = target + 1 < document.pageCount
                }
            }
        }
        } catch (_: Exception) { runOnUiThread { pageLabel.text = "This page could not be rendered." } } }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putInt("page", pageIndex)
        super.onSaveInstanceState(outState)
    }

    override fun onDestroy() {
        image.setImageDrawable(null)
        bitmap?.recycle()
        worker.execute { renderer?.close(); descriptor?.close() }
        worker.shutdown()
        super.onDestroy()
    }
}
