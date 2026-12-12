$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'reset-plan.ps1')

$valid = @{
    Project = 'phongtro-demo'
    Database = 'phongtro_demo'
    ConfiguredDatabase = 'phongtro_demo'
    Marker = 'QLPT_DEMO_V1_COMPLETE'
    Volumes = @('phongtro_demo_mysql-data', 'phongtro_demo_uploads')
}
foreach ($incorrect in @(
    @{ Project = 'phongtro' },
    @{ Project = '' },
    @{ Database = 'phongtro_dev'; ConfiguredDatabase = 'phongtro_dev' },
    @{ Database = 'phongtro' ; ConfiguredDatabase = 'phongtro' },
    @{ Database = 'other_demo' },
    @{ Marker = '' },
    @{ Marker = 'OTHER' },
    @{ Volumes = @('phongtro_mysql-data', 'phongtro_demo_uploads') },
    @{ Volumes = @('phongtro_demo_mysql-data', 'phongtro_demo_mysql-data') }
)) {
    $inputValues = $valid.Clone()
    foreach ($name in $incorrect.Keys) { $inputValues[$name] = $incorrect[$name] }
    $rejected = $false
    try { Get-DemoResetPlan @inputValues | Out-Null } catch { $rejected = $true }
    if (!$rejected) { throw ('Đã chấp nhận dữ liệu sai ' + ($incorrect.Keys -join ', ')) }
}
$plan = Get-DemoResetPlan @valid
if ($plan.Project -cne 'phongtro-demo' -or $plan.Volumes.Count -ne 2) { throw 'Sai danh sách đã xác minh.' }
Invoke-DemoResetPlan -Plan $plan -WhatIf -Apply { throw 'WhatIf đã gọi thao tác Docker.' } | Out-Null
if ((Invoke-DemoResetPlan -Plan $plan -Apply { param($proof) $proof.Project }) -cne 'phongtro-demo') {
    throw 'Kế hoạch hợp lệ chưa gọi thao tác mô phỏng.'
}
Write-Output '11/11 ca bảo vệ reset đạt.'
