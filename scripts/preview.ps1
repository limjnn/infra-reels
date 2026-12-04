# 컴포지션의 여러 시점을 반 크기 스틸로 뽑아 가로로 이어 붙인다: out/prev/<id>-strip.png
# 사용: ./scripts/preview.ps1 Cache 2,6,10,14,19
param([string]$Id, [double[]]$Seconds = @(2, 6, 10, 14, 19))
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
New-Item -ItemType Directory -Force out/prev | Out-Null
$files = @()
foreach ($s in $Seconds) {
  $frame = [int]($s * 30)
  $png = "out/prev/$Id-$frame.png"
  npx remotion still src/index.ts $Id $png --frame=$frame --scale=0.5 --log=error | Out-Null
  $files += $png
}
$inputs = $files | ForEach-Object { '-i'; $_ }
ffmpeg -y -loglevel error @inputs -filter_complex "hstack=inputs=$($files.Count)" "out/prev/$Id-strip.png"
$files | Remove-Item
"out/prev/$Id-strip.png"
