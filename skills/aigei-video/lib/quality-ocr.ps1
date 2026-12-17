param([Parameter(Mandatory=$true)][string]$Directory)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
$reader = Join-Path $PSScriptRoot 'app-ui/read.ps1'
$frames = foreach ($image in Get-ChildItem -LiteralPath $Directory -Filter '*.jpg' -File) {
  $raw = & $reader -ImagePath $image.FullName
  $lines = @((ConvertFrom-Json -InputObject $raw) | Where-Object { $_.text.Length -ge 2 -and $_.b-$_.t -ge 10 })
  $edges = @($lines | Where-Object { ($_.l -le 12 -or $_.r -ge 438 -or $_.t -le 12 -or $_.b -ge 788) } | Select-Object l,t,r,b)
  [PSCustomObject]@{second=([int]$image.BaseName-1); count=$lines.Count; edges=$edges}
}
ConvertTo-Json -InputObject @($frames) -Depth 5 -Compress
