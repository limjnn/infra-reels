# 한 파일로 녹음한 내레이션을 정리하고 문장별 wav로 자른다.
#   content/<slug>/voice-raw.<ext>  → content/<slug>/voice-clean.wav (잡음 제거, -16 LUFS)
#   → public/voice/<prefix>0.wav ... (무음 구간 기준으로 분리, 앞 0.12초·뒤 0.2초 여유)
# 사용: ./scripts/split-voice.ps1 -Raw "녹음.m4a" -Slug cache -Prefix ca [-Db -30] [-MinSilence 0.5]
param([string]$Raw, [string]$Slug, [string]$Prefix, [int]$Db = -30, [double]$MinSilence = 0.5)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$dir = "content/$Slug"
New-Item -ItemType Directory -Force $dir | Out-Null
$rawCopy = "$dir/voice-raw$([IO.Path]::GetExtension($Raw))"
Copy-Item -LiteralPath $Raw $rawCopy -Force
$clean = "$dir/voice-clean.wav"
ffmpeg -y -loglevel error -i $rawCopy -af "highpass=f=80,afftdn=nf=-42:nr=14,acompressor=threshold=-20dB:ratio=3:attack=5:release=80,loudnorm=I=-16:TP=-1.5:LRA=7" -ac 1 -ar 48000 $clean

$total = [double](ffprobe -v error -show_entries format=duration -of csv=p=0 $clean)
$log = ffmpeg -hide_banner -i $clean -af "silencedetect=noise=$($Db)dB:d=$MinSilence" -f null - 2>&1 | Out-String
$starts = [regex]::Matches($log, 'silence_start: ([\d.]+)') | ForEach-Object { [double]$_.Groups[1].Value }
$ends = [regex]::Matches($log, 'silence_end: ([\d.]+)') | ForEach-Object { [double]$_.Groups[1].Value }

# 말소리 구간 = 무음이 끝난 지점 ~ 다음 무음이 시작하는 지점
$segs = @()
$cursor = 0.0
for ($i = 0; $i -lt $starts.Count; $i++) {
  if ($starts[$i] - $cursor -gt 0.3) { $segs += , @($cursor, $starts[$i]) }
  $cursor = if ($i -lt $ends.Count) { $ends[$i] } else { $total }
}
if ($total - $cursor -gt 0.3) { $segs += , @($cursor, $total) }

$i = 0
foreach ($s in $segs) {
  $a = [math]::Max(0, $s[0] - 0.12)
  $b = [math]::Min($total, $s[1] + 0.2)
  $len = $b - $a
  $out = "public/voice/$Prefix$i.wav"
  ffmpeg -y -loglevel error -ss $a -t $len -i $clean -af "afade=t=in:d=0.03,afade=t=out:st=$([math]::Max(0,$len-0.08)):d=0.08" -ac 1 -ar 48000 $out
  '{0}  {1,6:N2}s ~ {2,6:N2}s  길이 {3:N2}s' -f $out, $a, $b, $len
  $i++
}
"구간 $($segs.Count)개 (전체 $([math]::Round($total,1))초)"
