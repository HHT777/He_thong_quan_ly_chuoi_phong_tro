$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'common.ps1')

try {
    if ($env:DEMO_RESET_ON_START -ceq 'true') {
        & (Join-Path $PSScriptRoot 'reset-demo.ps1')
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        return
    }
    Initialize-DemoConfig
    $volume = & docker volume ls --filter 'name=^phongtro_demo_mysql-data$' --filter 'label=com.docker.compose.project=phongtro-demo' --format '{{.Name}}'
    if ($LASTEXITCODE -ne 0) { throw 'Không thể kiểm tra trạng thái volume demo.' }
    Start-DemoStack -NewData:($volume -cne 'phongtro_demo_mysql-data')
} catch {
    Write-Error $_.Exception.Message -ErrorAction Continue
    exit 1
}
