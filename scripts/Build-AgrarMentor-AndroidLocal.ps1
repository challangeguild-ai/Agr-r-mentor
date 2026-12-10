# Local connected DEBUG APK only. No Actions, no release signing bypass.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js 22 szükséges.' }
if (-not (Get-Command java -ErrorAction SilentlyContinue)) { throw 'JDK szükséges.' }
if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT -and -not (Test-Path 'android/local.properties')) { throw 'Android SDK nincs beállítva. Android Studio SDK Manager szükséges.' }
if (-not $env:AGRAR_WEB_ORIGIN) { $env:AGRAR_WEB_ORIGIN = 'https://agr-r-mentor.vercel.app' }
node scripts/android-release-guards.mjs test-config
if ($LASTEXITCODE -ne 0) { throw 'Érvénytelen Android kapcsolati konfiguráció.' }
$env:ORG_GRADLE_PROJECT_AGRAR_SUPABASE_URL = $env:AGRAR_SUPABASE_URL
$env:ORG_GRADLE_PROJECT_AGRAR_SUPABASE_PUBLISHABLE_KEY = $env:AGRAR_SUPABASE_PUBLISHABLE_KEY
$env:ORG_GRADLE_PROJECT_AGRAR_WEB_ORIGIN = $env:AGRAR_WEB_ORIGIN
Push-Location android
try {
 & .\gradlew.bat --no-daemon clean :app:testDebugUnitTest :app:lintDebug :app:assembleDebug
 if ($LASTEXITCODE -ne 0) { throw 'Android teszt vagy build sikertelen. Ne telepíts korábbi APK-t.' }
 $apk = Get-Item 'app/build/outputs/apk/debug/app-debug.apk'
 $hash = (Get-FileHash $apk.FullName -Algorithm SHA256).Hash
 Write-Host "DEBUG APK: $($apk.FullName)"
 Write-Host "SHA256: $hash"
 Write-Host 'Helyi build sikeres. Ez tesztkiadás; éles migráció és készülékes ellenőrzés nélkül nem végleges.'
} finally { Pop-Location }
