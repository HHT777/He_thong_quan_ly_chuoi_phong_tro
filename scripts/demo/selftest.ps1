param([switch] $KeepOnFailure)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

$project = 'qlpt-demo-selftest'
$dbVolume = "$project-mysql-data"
$uploadVolume = "$project-uploads"
$root = Join-Path $DemoRoot 'tmp'
$work = Join-Path $root ('qlpt-demo-selftest-' + [Guid]::NewGuid().ToString('N'))
$config = Join-Path $work 'compose.yml'
$empty = Join-Path $work 'compose-empty.txt'
$started = $false
$done = $false
$previous = @{}

function Invoke-Selftest {
    param([string[]] $CommandArguments)
    & docker compose --project-directory $DemoRoot --env-file $empty -p $project -f $config @CommandArguments
    if ($LASTEXITCODE -ne 0) { throw ('Selftest failed at compose ' + $CommandArguments[0]) }
}

function Get-DevInventory {
    $containers = @(& docker ps -a --filter 'name=^/phongtro-' --filter 'label=com.docker.compose.project=phongtro' --format '{{.ID}} {{.Names}} {{.State}}')
    if ($LASTEXITCODE -ne 0) { throw 'Không đọc được metadata container DEV.' }
    $volumes = @(& docker volume ls --filter 'label=com.docker.compose.project=phongtro' --format '{{.Name}}')
    if ($LASTEXITCODE -ne 0) { throw 'Không đọc được metadata volume DEV.' }
    return (@($containers + $volumes) | Sort-Object) -join [char]10
}

function Get-EphemeralPort {
    $listener = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, 0)
    try {
        $listener.Start()
        return $listener.LocalEndpoint.Port
    } finally { $listener.Stop() }
}

function Remove-SelftestVolumes {
    $names = @($dbVolume, $uploadVolume)
    $data = & docker volume inspect @names
    if ($LASTEXITCODE -ne 0) { throw 'Thiếu volume tự kiểm.' }
    foreach ($volume in ($data | ConvertFrom-Json)) {
        if ($volume.Name -cnotin $names -or $volume.Labels.'com.docker.compose.project' -cne $project) {
            throw 'Volume không thuộc project tự kiểm.'
        }
    }
    & docker volume rm @names
    if ($LASTEXITCODE -ne 0) { throw 'Không dọn được volume đã xác minh của project tự kiểm.' }
}

function Assert-NoSecrets([string] $Text) {
    foreach ($key in @('DEMO_ACCOUNT_PASSWORD', 'PAYMENT_WEBHOOK_SECRET', 'DEMO_MYSQL_PASSWORD', 'DEMO_MYSQL_ROOT_PASSWORD', 'DEMO_JWT_SECRET')) {
        $secret = [Environment]::GetEnvironmentVariable($key, 'Process')
        if ($secret -and $Text.Contains($secret)) { throw 'Phát hiện secret trong dữ liệu kiểm tra.' }
    }
}

try {
    $before = Get-DevInventory
    $existing = @(& docker ps -a --filter "label=com.docker.compose.project=$project" --format '{{.Names}}')
    if ($LASTEXITCODE -ne 0 -or $existing.Count) { throw 'Đã có project tự kiểm cùng tên.' }
    $existingVolumes = @(& docker volume ls --filter "name=^($dbVolume|$uploadVolume)$" --format '{{.Name}}')
    if ($LASTEXITCODE -ne 0 -or $existingVolumes.Count) { throw 'Đã có volume tự kiểm cùng tên.' }
    $existingNetworks = @(& docker network ls --filter "label=com.docker.compose.project=$project" --format '{{.Name}}')
    if ($LASTEXITCODE -ne 0 -or $existingNetworks.Count) { throw 'Đã có mạng tự kiểm cùng tên.' }
    New-Item -ItemType Directory -Path $work -Force | Out-Null
    $encoding = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText($empty, '', $encoding)
    $spec = [IO.File]::ReadAllText($DemoCompose).Replace('name: phongtro-demo', "name: $project")
    $spec = $spec.Replace('phongtro_demo_mysql-data', $dbVolume).Replace('phongtro_demo_uploads', $uploadVolume)
    [IO.File]::WriteAllText($config, $spec, $encoding)
    $excluded = @(3001, 3318, 4180, 3002, 3319, 4181)
    $options = @{ DEMO_DB_NAME = 'phongtro_demo'; DEMO_PROXY_SUBNET = '172.29.51.0/28'; DEMO_PROXY_DYNAMIC_RANGE = '172.29.51.0/29'; DEMO_PROXY_IP = '172.29.51.10'; PAYMENT_SIMULATOR_ENABLED = 'true' }
    foreach ($key in @('DEMO_MYSQL_PORT', 'DEMO_BACKEND_PORT', 'DEMO_FRONTEND_PORT')) {
        do { $port = Get-EphemeralPort } while ($port -in $excluded)
        $excluded += $port
        $options[$key] = [string]$port
    }
    foreach ($key in @('DEMO_ACCOUNT_PASSWORD', 'PAYMENT_WEBHOOK_SECRET', 'DEMO_MYSQL_PASSWORD', 'DEMO_MYSQL_ROOT_PASSWORD', 'DEMO_JWT_SECRET')) {
        $options[$key] = New-DemoSecret
    }
    foreach ($key in $options.Keys) {
        $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
        [Environment]::SetEnvironmentVariable($key, $options[$key], 'Process')
    }
    Write-Output ('Selftest cổng ' + (($options.DEMO_MYSQL_PORT, $options.DEMO_BACKEND_PORT, $options.DEMO_FRONTEND_PORT) -join ', '))
    Invoke-Selftest @('config', '--quiet')
    Invoke-Selftest @('build', 'demo-api', 'demo-web')
    $started = $true
    Invoke-Selftest @('up', '-d', '--wait', 'demo-mysql')
    Invoke-Selftest @('run', '--rm', '--no-deps', 'demo-api', 'node', 'demo/verify.cjs', 'interrupted')
    Invoke-Selftest @('up', '-d', '--wait')
    $first = (Invoke-Selftest @('exec', '-T', 'demo-api', 'node', 'demo/verify.cjs', 'snapshot')) -join [char]10
    Assert-NoSecrets $first
    Invoke-Selftest @('exec', '-T', 'demo-api', 'node', 'demo/verify.cjs', 'api')
    $proof = Invoke-Selftest @('exec', '-T', 'demo-api', 'node', 'demo/marker.cjs') | ConvertFrom-Json
    if ($proof.database -cne 'phongtro_demo' -or $proof.marker -cne 'QLPT_DEMO_V1_COMPLETE') {
        throw 'Không thể xác minh database tự kiểm trước khi reset.'
    }
    Assert-NoSecrets ((Invoke-Selftest @('logs', '--no-color')) -join [char]10)
    Invoke-Selftest @('down')
    Remove-SelftestVolumes
    Invoke-Selftest @('up', '-d', '--wait')
    $second = (Invoke-Selftest @('exec', '-T', 'demo-api', 'node', 'demo/verify.cjs', 'snapshot')) -join [char]10
    Assert-NoSecrets $second
    if ($first -cne $second) { throw 'Hai bản chụp demo khác nhau.' }
    Assert-NoSecrets ((Invoke-Selftest @('logs', '--no-color')) -join [char]10)
    $tracked = @(git -C $DemoRoot ls-files)
    foreach ($file in $tracked) {
        if ($file -match '(^|/)\.env|\.tgz$|(^|/)before-.*\.sql$') { continue }
        $full = Join-Path $DemoRoot $file
        if (Test-Path -LiteralPath $full -PathType Leaf) { Assert-NoSecrets ([IO.File]::ReadAllText($full)) }
    }
    Write-Output 'Hai lần seed khớp ID, số dư, trạng thái và báo cáo.'
    $done = $true
} catch {
    if ($started) {
        $diagnostic = (Invoke-Selftest @('logs', '--no-color', 'demo-api')) -join [char]10
        Assert-NoSecrets $diagnostic
        $diagnostic -split '\r?\n' | Where-Object { $_ -match '\[Demo\] Khởi tạo thất bại' } | Select-Object -Last 3
    }
    throw
} finally {
    try {
        if ($started -and ($done -or !$KeepOnFailure)) {
            Invoke-Selftest @('down')
            Remove-SelftestVolumes
            if ($done) {
                & docker image rm "qlpt-demo-selftest-demo-api:latest" "qlpt-demo-selftest-demo-web:latest" | Out-Null
                if ($LASTEXITCODE -ne 0) { throw 'Không dọn được image tự kiểm.' }
            }
        }
        if ($null -ne $before -and (Get-DevInventory) -cne $before) { throw 'Metadata DEV khác giữa hai lần đối chiếu.' }
        if ($null -ne $before) { Write-Output ('Metadata DEV khớp trước/sau ' + ($before -replace '\r?\n', ', ')) }
    } finally {
        foreach ($key in $previous.Keys) { [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process') }
    }
}
