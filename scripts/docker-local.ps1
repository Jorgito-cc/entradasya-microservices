param(
    [ValidateSet('Build', 'Up', 'Status', 'Down')]
    [string] $Action = 'Up'
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$network = 'entradasya-local'
$ownerLabel = 'dev.entradasya.local'
$ownedFilter = "label=$ownerLabel=true"
$mailImage = 'axllent/mailpit:v1.34.1'
$ports = [ordered]@{
    auth = 8001; events = 8002; orders = 8003; payments = 8004
    tickets = 8005; notifications = 8006; checkin = 8007; client = 5173
}

function Invoke-Docker([string[]] $DockerArguments) {
    & docker @DockerArguments
    if ($LASTEXITCODE -ne 0) { throw "Docker no pudo completar: $($DockerArguments[0])" }
}

function Get-ServiceFolder([string] $Component) {
    if ($Component -eq 'client') { return (Join-Path $root 'client') }
    return (Join-Path (Join-Path $root 'server') $Component)
}

function New-ContainerEnv([string] $Component) {
    $path = Join-Path (Get-ServiceFolder $Component) '.env'
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) {
        throw "Falta el .env de $Component. Prepara primero el entorno local de EntradasYa."
    }
    $settings = [ordered]@{}
    foreach ($line in [IO.File]::ReadLines($path)) {
        if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
            $settings[$Matches[1]] = $Matches[2].Trim().Trim([char]34).Trim([char]39)
        }
    }

    if ($Component -eq 'client') {
        $settings['DEV_HOST'] = '0.0.0.0'
        $settings['DEV_PORT'] = [string]$ports.client
        $settings['VITE_API_BASE_URL'] = ''
    } else {
        $settings['HOST'] = '0.0.0.0'
        $settings['PORT'] = [string]$ports[$Component]
        if ($Component -ne 'notifications') {
            $database = $null
            if (![Uri]::TryCreate($settings['DATABASE_URL'], [UriKind]::Absolute, [ref]$database) -or
                !$database.IsLoopback -or $database.Scheme -notin @('postgres', 'postgresql') -or
                $database.AbsolutePath -ne ("/" + $Component + "_db") -or
                !$database.UserInfo.StartsWith(("entradasya_" + $Component + ":"))) {
                throw "DATABASE_URL de $Component debe apuntar a su base local con su propio usuario."
            }
            $endpoint = [UriBuilder]::new($database)
            $endpoint.Host = 'host.docker.internal'
            $settings['DATABASE_URL'] = $endpoint.Uri.AbsoluteUri
        }
    }
    $dependencies = @{
        client = @('auth', 'events', 'orders', 'tickets', 'checkin')
        orders = @('events', 'payments', 'tickets', 'notifications')
        checkin = @('tickets')
    }
    foreach ($dependency in $dependencies[$Component]) {
        $settings[$dependency.ToUpperInvariant() + '_URL'] = "http://entradasya-${dependency}:$($ports[$dependency])"
    }
    if ($Component -eq 'notifications') {
        $settings['SMTP_HOST'] = 'entradasya-mailpit'
        $settings['SMTP_PORT'] = '1025'
        $settings['SMTP_SECURE'] = 'false'
        $settings['SMTP_USER'] = ''
        $settings['SMTP_PASS'] = ''
    }
    if ($Component -eq 'tickets') { $settings['TICKETS_DIR'] = '/data/tickets' }
    if ($Component -in @('orders', 'notifications')) { $settings['WEB_URL'] = 'http://127.0.0.1:5173' }

    $envPath = Join-Path $envDir "$Component.env"
    [IO.File]::WriteAllLines($envPath, [string[]]@($settings.GetEnumerator() | ForEach-Object { "$($_.Key)=$($_.Value)" }))
    return $envPath
}

function Start-Container([string] $Component, [string[]] $Options, [string] $Image) {
    $name = "entradasya-$Component"
    if ($knownNames -contains $name) {
        if ($ownedNames -notcontains $name) { throw "El nombre $name ya esta ocupado por otro contenedor." }
        if ($runningNames -notcontains $name) { Invoke-Docker @('start', $name) | Out-Null }
    } else {
        Invoke-Docker (@('run', '-d', '--name', $name, '--label', "$ownerLabel=true", '--network', $network) + $Options + $Image) | Out-Null
    }
}

function Wait-Http([string] $Component, [string] $Url) {
    $deadline = (Get-Date).AddSeconds(35)
    do {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 3
            if ($response.StatusCode -eq 200) {
                Write-Host "OK $Component - $Url"
                return
            }
        } catch {
            Start-Sleep -Milliseconds 400
        }
    } while ((Get-Date) -lt $deadline)
    throw "$Component no respondio correctamente en $Url. Revisa docker logs entradasya-$Component."
}

if ($Action -eq 'Build') {
    foreach ($component in $ports.Keys) {
        Invoke-Docker @('build', '-t', "entradasya/${component}:v1", (Get-ServiceFolder $component))
    }
    return
}

if ($Action -eq 'Status') {
    Invoke-Docker @('ps', '-a', '--filter', $ownedFilter)
    return
}

if ($Action -eq 'Down') {
    $running = @(Invoke-Docker @('ps', '-q', '--filter', $ownedFilter))
    if ($running.Count) { Invoke-Docker (@('stop') + $running) }
    return
}

foreach ($component in $ports.Keys) {
    Invoke-Docker @('image', 'inspect', '--format', '{{.Id}}', "entradasya/${component}:v1") | Out-Null
}
if (@(Invoke-Docker @('network', 'ls', '--format', '{{.Name}}')) -notcontains $network) {
    Invoke-Docker @('network', 'create', '--label', "$ownerLabel=true", $network) | Out-Null
}
$envDir = Join-Path $root '.local/docker'
[IO.Directory]::CreateDirectory($envDir) | Out-Null
$envFiles = @{}
foreach ($component in $ports.Keys) { $envFiles[$component] = New-ContainerEnv $component }
$knownNames = @(Invoke-Docker @('ps', '-a', '--format', '{{.Names}}'))
$ownedNames = @(Invoke-Docker @('ps', '-a', '--filter', $ownedFilter, '--format', '{{.Names}}'))
$runningNames = @(Invoke-Docker @('ps', '--format', '{{.Names}}'))

Start-Container 'mailpit' @('-p', '127.0.0.1:8025:8025', '-v', 'entradasya-mailpit-data:/data', '-e', 'MP_DATABASE=/data/mailpit.db') $mailImage
foreach ($component in $ports.Keys) {
    $port = $ports[$component]
    $options = @('--env-file', $envFiles[$component], '-p', "127.0.0.1:${port}:$port")
    if ($component -eq 'tickets') { $options += @('-v', 'entradasya-tickets-data:/data/tickets') }
    Start-Container $component $options "entradasya/${component}:v1"
}

Wait-Http 'mailpit' 'http://127.0.0.1:8025'
foreach ($component in $ports.Keys) {
    $path = if ($component -eq 'client') { '/' } else { '/health' }
    Wait-Http $component "http://127.0.0.1:$($ports[$component])$path"
}
