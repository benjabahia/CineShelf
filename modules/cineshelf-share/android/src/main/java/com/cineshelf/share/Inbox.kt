package com.cineshelf.share

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Partilhas guardadas até o app recolhê-las. Só o próprio app escreve e lê. */
internal object Inbox {
  private const val PREFS = "cineshelf.inbox"
  private const val KEY = "entries"

  fun folder(context: Context) = File(context.filesDir, "incoming").apply { mkdirs() }

  @Synchronized
  fun save(context: Context, entry: Map<String, String>) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val entries = JSONArray(prefs.getString(KEY, "[]"))
    entries.put(JSONObject(entry))
    prefs.edit().putString(KEY, entries.toString()).commit()
  }

  @Synchronized
  fun drain(context: Context): List<Map<String, String>> {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val entries = JSONArray(prefs.getString(KEY, "[]"))
    if (entries.length() == 0) return emptyList()
    prefs.edit().remove(KEY).commit()
    return (0 until entries.length()).map { i ->
      val entry = entries.getJSONObject(i)
      entry.keys().asSequence().associateWith { entry.getString(it) }
    }
  }
}
