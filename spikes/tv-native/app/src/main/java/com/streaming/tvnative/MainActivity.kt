package com.streaming.tvnative

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.tv.material3.Border
import androidx.tv.material3.Card
import androidx.tv.material3.CardDefaults
import androidx.tv.material3.Text
import coil3.compose.AsyncImage

// Noir Cinema values from packages/ui-tokens.
private val Bg = Color(0xFF0F0D0C)
private val Fg = Color(0xFFF2EEE7)
private val Muted = Color(0xFF9E978E)
private val Gold = Color(0xFFDA9E3F)
private val Surface = Color(0xFF272320)
private val Shape = RoundedCornerShape(4.dp)

private data class RowData(val id: String, val title: String, val items: List<Int>)

private val TITLES = listOf(
  "Seguir viendo", "Películas populares", "Series", "Estrenos",
  "Acción", "Drama", "Comedia", "Documentales",
)

// Same content as the React Native spike: 8 rows x 24 posters, same image URLs and sizes.
private val ROWS = TITLES.mapIndexed { r, title ->
  RowData("row-$r", title, List(24) { r * 24 + it })
}

private fun posterUrl(n: Int) = "https://picsum.photos/id/${(n % 80) + 10}/176/264"

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setContent { Grid() }
  }
}

@Composable
private fun Grid() {
  LazyColumn(
    modifier = Modifier.fillMaxSize().background(Bg),
    contentPadding = PaddingValues(vertical = 40.dp),
  ) {
    items(ROWS, key = { it.id }) { row ->
      Column(Modifier.padding(bottom = 24.dp)) {
        Text(
          row.title,
          color = Fg,
          fontSize = 24.sp,
          fontWeight = FontWeight.SemiBold,
          modifier = Modifier.padding(start = 48.dp, bottom = 12.dp),
        )
        LazyRow(
          contentPadding = PaddingValues(horizontal = 48.dp),
          horizontalArrangement = Arrangement.spacedBy(20.dp),
        ) {
          items(row.items, key = { it }) { n -> Poster(n) }
        }
      }
    }
  }
}

@Composable
private fun Poster(n: Int) {
  Column(Modifier.width(176.dp)) {
    Card(
      onClick = {},
      shape = CardDefaults.shape(Shape),
      scale = CardDefaults.scale(focusedScale = 1.04f),
      border = CardDefaults.border(focusedBorder = Border(BorderStroke(3.dp, Gold), shape = Shape)),
      colors = CardDefaults.colors(containerColor = Surface),
    ) {
      AsyncImage(
        model = posterUrl(n),
        contentDescription = null,
        contentScale = ContentScale.Crop,
        modifier = Modifier.size(176.dp, 264.dp),
      )
    }
    Text(
      "Título ${n + 1}",
      color = Muted,
      fontSize = 16.sp,
      maxLines = 1,
      modifier = Modifier.padding(top = 6.dp),
    )
  }
}
