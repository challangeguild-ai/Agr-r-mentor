package hu.agrarmentor.android.ui

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.Surface
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import hu.agrarmentor.android.R

/** Shared layout and controls; each authenticated role retains its own colors. */
internal object AgrarDesign {
 val gold=Color(0xFFE5B64F)
 val cream=Color(0xFFF5F3ED)
 val surface=Color(0xFFFFFDF8)
 val ink=Color(0xFF1D3026)
 val subdued=Color(0xFF606E65)
 val cardRadius=13.dp
 val controlRadius=9.dp
 val gap=12.dp
 val touch=48.dp // native Android minimum touch target
 val cardShape=RoundedCornerShape(cardRadius)
 val controlShape=RoundedCornerShape(controlRadius)
 val shapes=Shapes(extraSmall=controlShape,small=controlShape,medium=cardShape,large=cardShape,extraLarge=cardShape)
 val typography=Typography().let{base->base.copy(titleLarge=base.titleLarge.copy(fontSize=23.sp,lineHeight=29.sp,fontWeight=FontWeight.Bold),titleMedium=base.titleMedium.copy(fontSize=17.sp,lineHeight=23.sp,fontWeight=FontWeight.SemiBold),bodyLarge=base.bodyLarge.copy(fontSize=16.sp,lineHeight=23.sp),bodyMedium=base.bodyMedium.copy(fontSize=14.sp,lineHeight=20.sp),bodySmall=base.bodySmall.copy(fontSize=13.sp,lineHeight=19.sp),labelLarge=base.labelLarge.copy(fontSize=14.sp,lineHeight=19.sp),labelMedium=base.labelMedium.copy(fontSize=12.sp,lineHeight=17.sp))}
}

@Composable
internal fun PortalHero(title:String,subtitle:String,colors:PortalPalette,onClick:(()->Unit)?=null){
 val shape=AgrarDesign.cardShape
 val base=Modifier.fillMaxWidth().clip(shape)
 Box(if(onClick==null)base else base.clickable(onClick=onClick)){
  Image(painterResource(R.drawable.agrar_fields_sunrise),contentDescription=null,modifier=Modifier.matchParentSize(),contentScale=ContentScale.Crop)
  Box(Modifier.matchParentSize().background(Brush.horizontalGradient(listOf(colors.drawer.copy(alpha=.98f),colors.drawer.copy(alpha=.90f),colors.drawer.copy(alpha=.68f)))))
  Column(Modifier.fillMaxWidth().heightIn(min=164.dp).padding(18.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){
   Text(title,color=Color.White,fontWeight=FontWeight.ExtraBold,fontSize=23.sp,lineHeight=29.sp)
   Text(subtitle,color=Color.White.copy(alpha=.93f),fontSize=12.sp,lineHeight=17.sp)
   if(onClick!=null)Text("Megnyitás  ›",color=AgrarDesign.gold,fontSize=12.sp,fontWeight=FontWeight.Bold)
  }
 }
}

@Composable
internal fun PortalMetric(label:String,value:String,colors:PortalPalette,onClick:()->Unit){
 Card(colors,onClick=onClick,minimumHeight=96.dp){
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.Top){
   Text(label,color=colors.muted,fontSize=13.sp,lineHeight=18.sp,modifier=Modifier.weight(1f))
   Icon(Icons.Default.ChevronRight,contentDescription="${label} megnyitása",tint=colors.accent,modifier=Modifier.size(18.dp))
  }
  Text(value,color=colors.accent,fontSize=22.sp,lineHeight=28.sp,fontWeight=FontWeight.ExtraBold)
 }
}

@Composable
internal fun PortalRouteTile(title:String,description:String,colors:PortalPalette,onClick:()->Unit){
 Card(colors,onClick=onClick){
  Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically){
   Column(Modifier.weight(1f),verticalArrangement=Arrangement.spacedBy(3.dp)){
    Text(title,color=colors.ink,fontWeight=FontWeight.Bold,fontSize=15.sp)
    Text(description,color=colors.muted,fontSize=13.sp,lineHeight=19.sp)
   }
   Icon(Icons.Default.ChevronRight,contentDescription="${title} megnyitása",tint=colors.accent)
  }
 }
}

/** Visual-only progress indicator; it does not advance or validate the workflow. */
@Composable
internal fun PortalSteps(labels:List<String>,current:Int){
 val scheme=MaterialTheme.colorScheme
 Column(Modifier.fillMaxWidth(),verticalArrangement=Arrangement.spacedBy(6.dp)){
  labels.forEachIndexed{index,label->
   val selected=index==current
   Surface(
    color=if(selected)scheme.primary else if(index<current)scheme.primaryContainer else scheme.surface,
    contentColor=if(selected)scheme.onPrimary else if(index<current)scheme.onPrimaryContainer else scheme.onSurface,
    shape=AgrarDesign.controlShape,
    modifier=Modifier.fillMaxWidth().semantics{stateDescription=if(selected)"Aktuális lépés" else if(index<current)"Befejezett lépés" else "Hátralévő lépés"}
   ){
    Text("${index+1}. $label",Modifier.padding(horizontal=12.dp,vertical=10.dp),fontSize=13.sp,lineHeight=18.sp,fontWeight=if(selected)FontWeight.Bold else FontWeight.Medium)
   }
  }
 }
}
