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
Write-Host "Cloudflare Pages bundle ready: $outputPath"
