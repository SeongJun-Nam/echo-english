# 매일 뉴스 콘텐츠 만들기 (Windows 작업 스케줄러가 하루 한 번 실행한다).
#   1) 새 기사 수집·번역·요약   2) 음성 텍스트 모으기   3) Kokoro Heart 음성 생성
#   4) 음성까지 끝난 기사만 목록에 공개   5) 빌드   6) Cloudflare Pages 배포
#   그림) 4단계 뒤에 일상 회화 문장 중 그림이 없는 것을 하루 20장까지 만들고 images/daily만 로컬 커밋한다.
# 뉴스 단계가 실패하면 배포하지 않는다. 운영 사이트는 이전 콘텐츠 그대로 남는다.
# 그림 단계는 실패해도 뉴스 배포를 막지 않는다(그림 없는 문장은 앱이 단어 썸네일로 보여 준다).
# 커밋하지 않은 코드 변경이 있으면 배포만 건너뛴다(작업 중인 코드가 운영에 나가지 않게).
$ErrorActionPreference = "Continue"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $root

$logDir = Join-Path $root "tools\news\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
Get-ChildItem $logDir -Filter *.log | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } | Remove-Item -Force
$log = Join-Path $logDir ("{0:yyyy-MM-dd_HHmm}.log" -f (Get-Date))
Start-Transcript -Path $log -Append | Out-Null

$lock = Join-Path $logDir "running.lock"
if ((Test-Path $lock) -and ((Get-Item $lock).LastWriteTime -gt (Get-Date).AddHours(-4))) {
  Write-Host "이미 실행 중이라 이번 실행은 건너뜁니다."
  Stop-Transcript | Out-Null
  exit 0
}
Set-Content -Path $lock -Value (Get-Date -Format o)

function Invoke-Step([string]$name, [scriptblock]$block) {
  Write-Host ""
  Write-Host ("== {0} ({1:HH:mm:ss})" -f $name, (Get-Date))
  & $block
  if ($LASTEXITCODE -ne 0) { throw "$name 실패 (종료 코드 $LASTEXITCODE)" }
}

$exitCode = 0
try {
  if (-not $env:FFMPEG) {
    $cmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
    if ($cmd) { $env:FFMPEG = $cmd.Source }
    else {
      $found = Get-ChildItem (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages") -Recurse -Filter ffmpeg.exe -ErrorAction SilentlyContinue | Select-Object -First 1
      if (-not $found) { throw "ffmpeg를 찾지 못했습니다. winget install Gyan.FFmpeg 로 설치하세요." }
      $env:FFMPEG = $found.FullName
    }
  }

  Invoke-Step "1/6 새 기사 수집·번역·요약" { node tools/news/update-news.mjs }

  $server = Start-Process python -ArgumentList "-m", "http.server", "8797", "--bind", "127.0.0.1" -WorkingDirectory $root -PassThru -WindowStyle Hidden
  try {
    Start-Sleep -Seconds 3
    $env:ECHO_URL = "http://127.0.0.1:8797/"
    Invoke-Step "2/6 음성 텍스트 모으기" { node tools/news/collect-news-texts.mjs }
  } finally {
    Stop-Process -Id $server.Id -Force -ErrorAction SilentlyContinue
  }

  $env:TEXTS = "content/news/tts-texts.json"
  $env:OUT = "audio/tts/af_heart/news"
  $env:SKIP_MANIFEST = "audio/tts/af_heart/manifest.json"
  Invoke-Step "3/6 Kokoro Heart 음성 생성" { node tools/tts/generate-kokoro.mjs }
  Invoke-Step "4/6 음성 완료 기사 공개 목록" { node tools/news/publish-catalog.mjs }

  # 일상 회화 그림: Workers AI 무료 한도를 뉴스와 함께 쓰므로 뉴스 뒤에, 하루 20장까지만 만든다.
  try {
    $artServer = Start-Process python -ArgumentList "-m", "http.server", "8797", "--bind", "127.0.0.1" -WorkingDirectory $root -PassThru -WindowStyle Hidden
    try {
      Start-Sleep -Seconds 3
      $env:ECHO_URL = "http://127.0.0.1:8797/"
      Invoke-Step "그림 1/2 일상 회화 문장 모으기" { node tools/art/collect-daily-sentences.mjs }
    } finally {
      Stop-Process -Id $artServer.Id -Force -ErrorAction SilentlyContinue
    }
    $env:LIMIT = "20"
    Invoke-Step "그림 2/2 그림 없는 문장 그리기" { node tools/art/generate-daily-art.mjs }
    if (git status --porcelain -- images/daily) {
      git add -- images/daily
      git commit -m "chore: 일상 회화 그림 자동 추가" -- images/daily
      if ($LASTEXITCODE -ne 0) { throw "그림 커밋 실패 (종료 코드 $LASTEXITCODE)" }
    }
  } catch {
    Write-Host "그림 단계를 건너뜁니다: $($_.Exception.Message)"
  }
  $global:LASTEXITCODE = 0

  $dirty = git status --porcelain --untracked-files=no
  if ($dirty) {
    Write-Host ""
    Write-Host "커밋하지 않은 코드 변경이 있어 배포를 건너뜁니다:"
    $dirty | ForEach-Object { Write-Host "  $_" }
  } else {
    # 코드(커밋)와 공개 목록이 지난 배포와 같으면 빌드·배포를 건너뛴다(새 기사가 없는 날 자원 절약).
    $stateFile = Join-Path $logDir "last-deploy.txt"
    $catalog = Join-Path $root "content\news\catalog.json"
    $state = "{0}|{1}" -f (git rev-parse HEAD), $(if (Test-Path $catalog) { (Get-FileHash $catalog -Algorithm SHA256).Hash } else { "none" })
    if ((Test-Path $stateFile) -and ((Get-Content $stateFile -Raw).Trim() -eq $state)) {
      Write-Host ""
      Write-Host "새 기사도 코드 변경도 없어 빌드·배포를 건너뜁니다."
    } else {
      Invoke-Step "5/6 빌드" { powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root "build-pages.ps1") }
      Invoke-Step "6/6 배포" { npx.cmd wrangler pages deploy pages-dist --project-name echo-english --branch main --commit-dirty=true }
      Set-Content -Path $stateFile -Value $state -Encoding UTF8
      # 배포용 복사본은 다음 빌드 때 다시 만든다. 디스크에 같은 음성이 두 벌 남지 않게 지운다.
      Remove-Item -LiteralPath (Join-Path $root "pages-dist") -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  Write-Host ""
  Write-Host ("완료 ({0:HH:mm:ss})" -f (Get-Date))
} catch {
  Write-Host ""
  Write-Host "실패: $($_.Exception.Message) - 배포하지 않았습니다. 운영 사이트는 이전 콘텐츠 그대로입니다."
  $exitCode = 1
} finally {
  Remove-Item $lock -Force -ErrorAction SilentlyContinue
  Stop-Transcript | Out-Null
}
exit $exitCode
