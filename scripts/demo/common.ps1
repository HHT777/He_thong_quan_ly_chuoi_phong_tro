$DemoRoot = (Get-Item -LiteralPath $PSScriptRoot).Parent.Parent.FullName
$DemoCompose = Join-Path $DemoRoot 'docker-compose.demo.yml'
$DemoConfig = Join-Path $DemoRoot '.env.demo'

function Invoke-DemoCompose {
    param([string[]] $CommandArguments)
    & docker compose --project-directory $DemoRoot --env-file $DemoConfig -p phongtro-demo -f $DemoCompose @CommandArguments
    if ($LASTEXITCODE -ne 0) { throw 'Lệnh Compose của phongtro-demo thất bại.' }
}

function New-DemoSecret {
    $bytes = New-Object byte[] 32
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

function Initialize-DemoConfig {
    if (Test-Path -LiteralPath $DemoConfig -PathType Leaf) { return }
    $lines = @(
        'DEMO_DB_NAME=phongtro_demo',
        ('DEMO_MYSQL_PASSWORD=' + (New-DemoSecret)),
        ('DEMO_MYSQL_ROOT_PASSWORD=' + (New-DemoSecret)),
        ('DEMO_JWT_SECRET=' + (New-DemoSecret)),
        ('PAYMENT_WEBHOOK_SECRET=' + (New-DemoSecret)),
        'PAYMENT_SIMULATOR_ENABLED=true'
    )
    $encoding = New-Object System.Text.UTF8Encoding($false)
    $file = [IO.File]::Open($DemoConfig, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    try {
        $bytes = $encoding.GetBytes(($lines -join [char]10) + [char]10)
        $file.Write($bytes, 0, $bytes.Length)
    } finally { $file.Dispose() }
}

function Start-DemoStack {
    param([switch] $NewData)
    $original = $env:DEMO_ACCOUNT_PASSWORD
    $issued = $null
    try {
        if ($NewData -and [string]::IsNullOrWhiteSpace($original)) {
            $issued = New-DemoSecret
            $env:DEMO_ACCOUNT_PASSWORD = $issued
        }
        Invoke-DemoCompose @('up', '-d', '--build', '--wait')
        if ($issued) { [Console]::WriteLine('Mật khẩu tài khoản demo dùng lần đầu ' + $issued) }
    } finally {
        $env:DEMO_ACCOUNT_PASSWORD = $original
    }
}
