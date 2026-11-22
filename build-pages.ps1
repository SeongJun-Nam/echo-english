$ErrorActionPreference = "Stop"
# 경로는 "/"로 쓴다. Windows PowerShell과 GitHub Actions(Linux pwsh) 모두에서 동작한다.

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

Copy-Item -Path (Join-Path $projectRoot "icons/*") -Destination (Join-Path $outputPath "icons") -Force

# 미리 만든 Kokoro Heart 음성(audio/tts/af_heart). 목록 파일이 없으면 배포를 멈춘다.
$audioSource = Join-Path $projectRoot "audio/tts/af_heart"
if (-not (Test-Path (Join-Path $audioSource "manifest.json"))) {
  throw "음성 목록이 없습니다: $audioSource/manifest.json (node tools/tts/generate-kokoro.mjs 실행 필요)"
}
$audioTarget = Join-Path $outputPath "audio/tts/af_heart"
if (Test-Path $audioTarget) { Remove-Item -LiteralPath $audioTarget -Recurse -Force }
New-Item -ItemType Directory -Path $audioTarget -Force | Out-Null
Copy-Item -Path (Join-Path $audioSource "*") -Destination $audioTarget -Recurse -Force
# 생성 중 임시 파일은 배포하지 않는다. _formats.json(파일별 음성 형식)은 GitHub Actions가
# 운영 사이트에서 기존 음성을 되살릴 때 쓰므로 함께 배포한다.
Get-ChildItem -Path $audioTarget -Recurse -File | Where-Object { $_.Name -like "*.part.mp3" } | Remove-Item -Force

# 매일 만든 뉴스(content/news: catalog.json·articles·img). 없으면 내장 레슨만 배포한다.
$newsSource = Join-Path $projectRoot "content/news"
$newsTarget = Join-Path $outputPath "content/news"
if (Test-Path $newsTarget) { Remove-Item -LiteralPath $newsTarget -Recurse -Force }
if (Test-Path (Join-Path $newsSource "catalog.json")) {
  New-Item -ItemType Directory -Path $newsTarget -Force | Out-Null
  foreach ($item in @("catalog.json", "articles", "img")) {
    $from = Join-Path $newsSource $item
    if (Test-Path $from) { Copy-Item -Path $from -Destination $newsTarget -Recurse -Force }
  }
}

# 일상 회화 장면 그림(tools/art/generate-daily-art.mjs가 한 번만 만든다). 없으면 앱이 단어 썸네일을 쓴다.
$artSource = Join-Path $projectRoot "images/daily"
$artTarget = Join-Path $outputPath "images/daily"
if (Test-Path $artTarget) { Remove-Item -LiteralPath $artTarget -Recurse -Force }
if (Test-Path (Join-Path $artSource "manifest.json")) {
  New-Item -ItemType Directory -Path $artTarget -Force | Out-Null
  Copy-Item -Path (Join-Path $artSource "*") -Destination $artTarget -Force -Exclude "*.part"
}
Write-Host "Cloudflare Pages bundle ready: $outputPath"
