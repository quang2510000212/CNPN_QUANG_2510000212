<#
.SYNOPSIS
  Đo thời gian tra cứu sách có từ khóa (NFR-07): gọi API 30 lần, in số lần dưới 1 giây.

.DESCRIPTION
  Chạy sau khi nạp dữ liệu bằng seed-books.sql. API tra cứu là công khai nên không cần token.
  Thoát với mã 1 nếu số lần dưới 1 giây ít hơn -Required (mặc định 29/30, ngưỡng NFR-07). Lần gọi đầu gồm cả thời gian làm nóng JVM và
  bộ nhớ đệm của PostgreSQL; dùng -Warmup để làm nóng trước khi đo.

.EXAMPLE
  ./measure-search.ps1
  ./measure-search.ps1 -BaseUrl http://localhost:8081 -Keyword "tô hoài" -Warmup 3
#>
param(
    [string]$BaseUrl = 'http://localhost:8081',
    [string]$Keyword = 'dat rung phuong nam',
    [int]$Runs = 30,
    [int]$Warmup = 0,
    [int]$LimitMs = 1000,
    [int]$Required = 29
)

$ErrorActionPreference = 'Stop'
$url = "$BaseUrl/api/books?q=$([uri]::EscapeDataString($Keyword))"

function Invoke-Search {
    $timer = [System.Diagnostics.Stopwatch]::StartNew()
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing
    $timer.Stop()
    if ($response.StatusCode -ne 200) { throw "API trả $($response.StatusCode)" }
    return [pscustomobject]@{
        Ms    = $timer.Elapsed.TotalMilliseconds
        Items = ($response.Content | ConvertFrom-Json).totalItems
    }
}

if ($Warmup -gt 0) { 1..$Warmup | ForEach-Object { $null = Invoke-Search } }
$results = 1..$Runs | ForEach-Object { Invoke-Search }

$times = $results | ForEach-Object { $_.Ms }
$fast = @($times | Where-Object { $_ -lt $LimitMs }).Count
$sorted = $times | Sort-Object
$p95 = $sorted[[math]::Min($sorted.Count - 1, [math]::Ceiling($sorted.Count * 0.95) - 1)]

Write-Output "Từ khóa: '$Keyword', kết quả: $($results[0].Items) sách"
Write-Output ("Dưới {0} ms: {1}/{2} lần (cần ít nhất {3})" -f $LimitMs, $fast, $Runs, $Required)
Write-Output ("Trung bình {0:N0} ms, p95 {1:N0} ms, chậm nhất {2:N0} ms" -f ($times | Measure-Object -Average).Average, $p95, ($times | Measure-Object -Maximum).Maximum)
if ($fast -lt $Required) { exit 1 }
