package hu.agrarmentor.android

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color
import hu.agrarmentor.android.ui.AgrarMentorApp
import hu.agrarmentor.android.ui.AgrarDesign

class MainActivity : ComponentActivity() {
 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  enableEdgeToEdge()
  setContent {
   MaterialTheme(colorScheme=lightColorScheme(
    primary=Color(0xFF12613F),onPrimary=Color.White,
    primaryContainer=Color(0xFFE7F3E8),onPrimaryContainer=Color(0xFF00543B),
    background=AgrarDesign.cream,onBackground=AgrarDesign.ink,surface=AgrarDesign.surface,onSurface=AgrarDesign.ink
   ),shapes=AgrarDesign.shapes,typography=AgrarDesign.typography) {
    Surface {
     AgrarMentorApp()
    }
   }
  }
 }
}
