package hu.agrarmentor.android.data

import hu.agrarmentor.android.auth.AuthorizedSession
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

data class MobileTask(
 val id:String,
 val title:String,
 val fieldName:String,
 val dueDate:String?,
 val priority:String,
 val status:String,
 val description:String?,
 val taskKind:String="general",
 val fieldId:String?=null,
 val assignedTo:String?=null,
 val reviewStatus:String?=null
){
 val awaitingReview:Boolean get()=mobileTaskPending(status,reviewStatus)
 val actionable:Boolean get()=mobileTaskActionable(status,reviewStatus)
}

data class MobileOperation(
 val id:String,
 val fieldId:String,
 val fieldName:String,
 val date:String,
 val type:String,
 val product:String?,
 val quantity:String?,
 val approvalStatus:String?
)

data class MobileFieldDetail(
 val name:String,
 val farmName:String,
 val areaHa:String,
 val crop:String,
 val status:String,
 val settlement:String?,
 val parcelNumber:String?,
 val meparBlockId:String?,
 val cropYear:String?,
 val sowingDate:String?,
 val notes:String?,
 val geometrySource:String?,
 val condition:String?,
 val inspectedAt:String?,
 val recommendation:String?,
 val tasks:List<MobileTask>,
 val operations:List<MobileOperation>
)

/** Read-only native views of the existing farmer schema. All queries carry the user's RLS token. */
class FarmerWorkspaceRepository(private val baseUrl:String,private val publishableKey:String){
 suspend fun tasks(session:AuthorizedSession):List<MobileTask> = withContext(Dispatchers.IO){
  // RLS permits the farm owner to see their farm's tasks, including those
  // assigned to colleagues. The previous assigned_to filter hid these tasks.
  val rows=fetchAll("tasks?select=id,title,field_id,due_date,priority,status,description,task_kind,assigned_to,review_status&order=updated_at.desc,id.desc",session.accessToken)
  val fieldNames=fieldNames(session.accessToken)
  rows.map{row->task(row,fieldNames)}
 }

 suspend fun operations(session:AuthorizedSession):List<MobileOperation> = withContext(Dispatchers.IO){
  val fieldNames=fieldNames(session.accessToken)
  if(fieldNames.isEmpty())return@withContext emptyList()
  val rows=fetchAll("field_operations?select=id,field_id,operation_date,operation_type,product_name,subtype,dose,dose_unit,quantity,quantity_unit,approval_status&order=operation_date.desc,id.desc",session.accessToken)
  rows.filter{it.optString("field_id") in fieldNames}.map{row->operation(row,fieldNames)}
 }

 /** Detail pages fetch exactly one authorized operation and its visible field. */
 suspend fun operation(session:AuthorizedSession,operationId:String):MobileOperation? = withContext(Dispatchers.IO){
  require(validMapFieldId(operationId)){"Érvénytelen műveletazonosító."}
  val row=fetch("field_operations?select=id,field_id,operation_date,operation_type,product_name,subtype,dose,dose_unit,quantity,quantity_unit,approval_status&id=eq.$operationId&limit=1",session.accessToken)
   .optJSONObject(0)?:return@withContext null
  val fieldId=row.optString("field_id")
  require(validMapFieldId(fieldId)){"Érvénytelen földtábla-azonosító."}
  val field=fetch("fields?select=id,name&id=eq.$fieldId&limit=1",session.accessToken)
   .optJSONObject(0)?:return@withContext null
  operation(row,mapOf(fieldId to field.optString("name","Földtábla")))
 }

 suspend fun field(session:AuthorizedSession,fieldId:String):MobileFieldDetail = withContext(Dispatchers.IO){
  // Never interpolate an untrusted path or query fragment into PostgREST filters.
  require(validMapFieldId(fieldId)){"Érvénytelen táblaazonosító."}
  val field=fetch("fields?select=id,name,farm_id,area_ha,current_crop,status,settlement,parcel_number,mepar_block_id,crop_year,sowing_date,notes,geometry_source&id=eq.$fieldId&limit=1",session.accessToken)
   .optJSONObject(0)?:error("A földtábla nem érhető el.")
  val farmId=field.getString("farm_id")
  require(validMapFieldId(farmId)){"Érvénytelen gazdaságazonosító."}
  val farm=fetch("farms?select=id,name,settlement&id=eq.$farmId&limit=1",session.accessToken).optJSONObject(0)
  val latest=fetch("inspections?select=condition,inspected_at,recommendation&field_id=eq.$fieldId&order=inspected_at.desc,id.desc&limit=1",session.accessToken).optJSONObject(0)
  val names=mapOf(fieldId to field.optString("name","Földtábla"))
  val tasks=fetchAll("tasks?select=id,title,field_id,due_date,priority,status,description,task_kind,assigned_to,review_status&field_id=eq.$fieldId&order=created_at.desc,id.desc",session.accessToken)
   .map{row->task(row,names)}
  val operations=fetchAll("field_operations?select=id,field_id,operation_date,operation_type,product_name,subtype,dose,dose_unit,quantity,quantity_unit,approval_status&field_id=eq.$fieldId&order=operation_date.desc,id.desc",session.accessToken)
   .map{row->operation(row,names)}
  MobileFieldDetail(
   name=field.optString("name","Földtábla"),
   farmName=farm?.optString("name","Gazdaság")?:"Gazdaság",
   areaHa=if(field.isNull("area_ha"))"—" else field.optString("area_ha"),
   crop=field.optString("current_crop").ifBlank{"Nincs kultúra"},
   status=field.optString("status","active"),
   settlement=field.optNullable("settlement")?:farm?.optNullable("settlement"),
   parcelNumber=field.optNullable("parcel_number"),
   meparBlockId=field.optNullable("mepar_block_id"),
   cropYear=field.optNullable("crop_year"),
   sowingDate=field.optNullable("sowing_date"),
   notes=field.optNullable("notes"),
   geometrySource=field.optNullable("geometry_source"),
   condition=latest?.optString("condition"),
   inspectedAt=latest?.optNullable("inspected_at"),
   recommendation=latest?.optNullable("recommendation"),
   tasks=tasks,
   operations=operations
  )
 }

 private fun task(row:JSONObject,names:Map<String,String>)=MobileTask(
  id=row.getString("id"),
  title=row.optString("title","Teendő"),
  fieldName=names[row.optString("field_id")]?:"Teljes gazdaság",
  dueDate=row.optNullable("due_date"),
  priority=row.optString("priority","normal"),
  status=row.optString("status","open"),
  description=row.optNullable("description"),
  taskKind=row.optString("task_kind","general"),
  fieldId=row.optNullable("field_id"),
  assignedTo=row.optNullable("assigned_to"),
  reviewStatus=row.optNullable("review_status")
 )

 private fun operation(row:JSONObject,names:Map<String,String>):MobileOperation{
  val amount=when{
   !row.isNull("dose")->"${row.optString("dose")} ${row.optString("dose_unit")}".trim()
   !row.isNull("quantity")->"${row.optString("quantity")} ${row.optString("quantity_unit")}".trim()
   else->null
  }
  return MobileOperation(
   id=row.getString("id"),
   fieldId=row.optString("field_id"),
   fieldName=names[row.optString("field_id")]?:"Földtábla",
   date=row.optString("operation_date",""),
   type=row.optString("operation_type","other"),
   product=row.optNullable("product_name")?:row.optNullable("subtype"),
   quantity=amount,
   approvalStatus=row.optNullable("approval_status")
  )
 }

 private fun fieldNames(token:String):Map<String,String> = collectPostgrestPages(
  "fields?select=id,name&order=id.asc"
 ){pagePath->fetch(pagePath,token).objects()}
  .associate{it.getString("id") to it.optString("name","Földtábla")}

 private fun fetchAll(path:String,token:String):List<JSONObject> =
  collectPostgrestPages(path){pagedPath->fetch(pagedPath,token).objects()}

 private fun fetch(path:String,token:String):JSONArray{
  val conn=(URL("${baseUrl.trimEnd('/')}/rest/v1/$path").openConnection() as HttpURLConnection).apply{
   requestMethod="GET";connectTimeout=12000;readTimeout=12000
   setRequestProperty("apikey",publishableKey)
   setRequestProperty("Authorization","Bearer $token")
  }
  return try{
   if(conn.responseCode !in 200..299)error("Adatlekérés sikertelen (${conn.responseCode}).")
   JSONArray(conn.inputStream.bufferedReader().use{it.readText()})
  }finally{conn.disconnect()}
 }
}

private fun JSONArray.objects():List<JSONObject> = (0 until length()).map{getJSONObject(it)}
private fun JSONObject.optNullable(key:String):String? = if(isNull(key))null else optString(key).ifBlank{null}
