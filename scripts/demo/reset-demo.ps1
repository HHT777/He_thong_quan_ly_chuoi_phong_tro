param([switch] $WhatIf)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
. (Join-Path $PSScriptRoot 'reset-plan.ps1')

$mutex = New-Object System.Threading.Mutex($false, 'qlpt-phongtro-demo-reset')
$locked = $false
try {
    try { $locked = $mutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'Một lượt reset demo khác đang chạy.' }
    if (!(Test-Path -LiteralPath $DemoConfig -PathType Leaf)) { throw 'Thiếu cấu hình demo cục bộ.' }
    $proof = Invoke-DemoCompose @('exec', '-T', 'demo-api', 'node', 'demo/marker.cjs') | ConvertFrom-Json
    $volumes = @('phongtro_demo_mysql-data', 'phongtro_demo_uploads')
    $plan = Get-DemoResetPlan -Project 'phongtro-demo' -Database $proof.database -ConfiguredDatabase 'phongtro_demo' -Marker $proof.marker -Volumes $volumes
    $metadata = & docker volume inspect @volumes
    if ($LASTEXITCODE -ne 0) { throw 'Không xác minh được volume demo.' }
    $labels = @{ 'phongtro_demo_mysql-data' = 'demo-db'; 'phongtro_demo_uploads' = 'demo-uploads' }
    foreach ($volume in ($metadata | ConvertFrom-Json)) {
        if ($volume.Name -cnotin $plan.Volumes -or
            $volume.Labels.'com.docker.compose.project' -cne $plan.Project -or
            $volume.Labels.'com.docker.compose.volume' -cne $labels[$volume.Name]) {
            throw 'Nhãn volume không khớp project demo.'
        }
    }
    foreach ($entry in @(
        @{ Service = 'demo-mysql'; Destination = '/var/lib/mysql'; Volume = 'phongtro_demo_mysql-data' },
        @{ Service = 'demo-api'; Destination = '/app/uploads'; Volume = 'phongtro_demo_uploads' }
    )) {
        $container = Invoke-DemoCompose @('ps', '-q', $entry.Service)
        if ($container -cnotmatch '^[a-f0-9]{64}$') { throw 'Không xác minh được container demo đang chạy.' }
        $mounts = & docker inspect --format '{{json .Mounts}}' $container
        if ($LASTEXITCODE -ne 0) { throw 'Không đọc được cấu hình gắn volume demo.' }
        $mount = @($mounts | ConvertFrom-Json | Where-Object { $_.Destination -ceq $entry.Destination })
        if ($mount.Count -ne 1 -or $mount[0].Type -cne 'volume' -or $mount[0].Name -cne $entry.Volume) {
            throw 'Volume gắn vào container demo không khớp danh sách trắng.'
        }
    }
    Invoke-DemoResetPlan -Plan $plan -WhatIf:$WhatIf -Apply {
        param($validated)
        Invoke-DemoCompose @('down')
        & docker volume rm @($validated.Volumes)
        if ($LASTEXITCODE -ne 0) { throw 'Không thể thay mới volume demo đã xác minh.' }
        Start-DemoStack -NewData
    }
} catch {
    Write-Error $_.Exception.Message -ErrorAction Continue
    exit 1
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
