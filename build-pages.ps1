$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path $PSScriptRoot).Path
$outputPath = Join-Path $projectRoot "pages-dist"
$resolvedParent = (Resolve-Path (Split-Path $outputPath -Parent)).Path

if ($resolvedParent -ne $projectRoot) {
  throw "배포 폴더가 프로젝트 밖을 가리킵니다: $outputPath"
}

New-Item -ItemType Directory -Path $outputPath -Force | Out-Null
New-Item -ItemType Directory -Path (Join-Path $outputPath "icons") -Force | Out-Null

$files = @(
  "index.html",
  "styles.css",
  "app.js",
  "service-worker.js",
  "manifest.webmanifest",
  "_headers"
)

foreach ($file in $files) {
  Copy-Item -LiteralPath (Join-Path $projectRoot $file) -Destination (Join-Path $outputPath $file) -Force
}

Copy-Item -Path (Join-Path $projectRoot "icons\*") -Destination (Join-Path $outputPath "icons") -Force

# 미리 만든 Kokoro Heart 음성(audio/tts/af_heart). 목록 파일이 없으면 배포를 멈춘다.
$audioSource = Join-Path $projectRoot "audio\tts\af_heart"
if (-not (Test-Path (Join-Path $audioSource "manifest.json"))) {
  throw "음성 목록이 없습니다: $audioSource\manifest.json (node tools/tts/generate-kokoro.mjs 실행 필요)"
}
$audioTarget = Join-Path $outputPath "audio\tts\af_heart"
if (Test-Path $audioTarget) { Remove-Item -LiteralPath $audioTarget -Recurse -Force }
New-Item -ItemType Directory -Path $audioTarget -Force | Out-Null
Copy-Item -Path (Join-Path $audioSource "*") -Destination $audioTarget -Force
Write-Host "Cloudflare Pages bundle ready: $outputPath"
