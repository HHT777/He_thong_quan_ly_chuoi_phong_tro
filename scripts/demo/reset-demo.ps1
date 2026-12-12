param([switch] $WhatIf)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')
. (Join-Path $PSScriptRoot 'reset-plan.ps1')

try {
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
}
