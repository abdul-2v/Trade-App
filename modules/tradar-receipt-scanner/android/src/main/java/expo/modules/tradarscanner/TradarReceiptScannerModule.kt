package expo.modules.tradarscanner

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min

class TradarReceiptScannerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TradarReceiptScanner")
    AsyncFunction("recognize") { uri: String, isPDF: Boolean, promise: Promise ->
      Thread {
        try {
          val context = appContext.reactContext ?: error("The scanner is not ready.")
          val local = Uri.parse(uri)
          require(local.scheme == "file" && local.path != null) { "Select a local document." }
          val file = File(local.path!!)
          require(file.isFile && file.length() in 1L..(15L * 1024 * 1024)) { "Choose a file up to 15 MB." }
          val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
          try {
            val output = mutableListOf<Map<String, Any>>()
            if (isPDF) {
              ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
                PdfRenderer(descriptor).use { pdf ->
                  require(pdf.pageCount in 1..5) { "Choose a PDF with at most five pages." }
                  for (index in 0 until pdf.pageCount) {
                    pdf.openPage(index).use { page ->
                      val ratio = min(2400.0 / max(page.width, page.height), 3.0)
                      val bitmap = Bitmap.createBitmap(max(1, (page.width * ratio).toInt()), max(1, (page.height * ratio).toInt()), Bitmap.Config.ARGB_8888)
                      try {
                        bitmap.eraseColor(Color.WHITE)
                        page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        output.addAll(read(recognizer, InputImage.fromBitmap(bitmap, 0), index))
                      } finally { bitmap.recycle() }
                    }
                  }
                }
              }
            } else {
              output.addAll(read(recognizer, InputImage.fromFilePath(context, local), 0))
            }
            promise.resolve(output)
          } finally { recognizer.close() }
        } catch (error: Exception) {
          promise.reject("ERR_DOCUMENT_SCAN", error.message ?: "This document could not be read.", error)
        }
      }.start()
    }
  }

  private fun read(recognizer: TextRecognizer, image: InputImage, page: Int): List<Map<String, Any>> {
    val result = Tasks.await(recognizer.process(image), 45, TimeUnit.SECONDS)
    val rotated = image.rotationDegrees == 90 || image.rotationDegrees == 270
    val width = (if (rotated) image.height else image.width).toDouble()
    val height = (if (rotated) image.width else image.height).toDouble()
    return result.textBlocks.flatMap { block -> block.lines.mapNotNull { line ->
      val box = line.boundingBox ?: return@mapNotNull null
      mapOf("text" to line.text, "page" to page, "x" to box.left / width, "y" to box.top / height,
        "width" to box.width() / width, "height" to box.height() / height)
    } }
  }
}
