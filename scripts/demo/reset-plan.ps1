function Get-DemoResetPlan {
    param(
        [string] $Project,
        [string] $Database,
        [string] $ConfiguredDatabase,
        [string] $Marker,
        [string[]] $Volumes
    )
    $allowed = @('phongtro_demo_mysql-data', 'phongtro_demo_uploads')
    if ($Project -cne 'phongtro-demo') { throw 'Sai tên project demo.' }
    if ($Database -cnotmatch '^[a-z0-9][a-z0-9_]*_demo$' -or $Database -cne $ConfiguredDatabase) {
        throw 'Tên database demo không khớp cấu hình.'
    }
    if ($Marker -cne 'QLPT_DEMO_V1_COMPLETE') { throw 'Database thiếu marker hoàn tất demo hợp lệ.' }
    if ($Volumes.Count -ne $allowed.Count -or @($Volumes | Sort-Object -CaseSensitive -Unique).Count -ne $allowed.Count) {
        throw 'Thiếu hoặc lặp volume demo.'
    }
    foreach ($volume in $Volumes) {
        if ($volume -cnotin $allowed) { throw 'Volume ngoài danh sách trắng demo.' }
    }
    return @{ Project = $Project; Volumes = $allowed }
}

function Invoke-DemoResetPlan {
    param([hashtable] $Plan, [switch] $WhatIf, [scriptblock] $Apply)
    if ($WhatIf) {
        Write-Output ('WhatIf dừng project {0}, thay mới {1}, rồi dựng lại demo.' -f $Plan.Project, ($Plan.Volumes -join ', '))
        return
    }
    & $Apply $Plan
}
