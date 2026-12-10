package hu.agrarmentor.android.data
import java.time.LocalDate

internal fun mobileTaskOpen(status:String?)=status !in setOf("done","cancelled")
internal fun mobileTaskPending(status:String?,review:String?)=
 mobileTaskOpen(status)&&(status=="submitted"||review=="pending")
internal fun mobileTaskActionable(status:String?,review:String?)=
 status in setOf("open","in_progress")&&!mobileTaskPending(status,review)
internal fun mobileDueDate(value:String?):LocalDate?=
 value?.let{runCatching{LocalDate.parse(it)}.getOrNull()}
internal fun confirmedMobileProof(status:String?,storedPath:String?,expectedPath:String):Boolean=
 status in setOf("submitted","done")&&expectedPath.isNotBlank()&&storedPath==expectedPath
