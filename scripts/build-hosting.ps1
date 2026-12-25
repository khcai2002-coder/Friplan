param(
    [string]$AuthDomain = 'friplan.web.app'
)

$ErrorActionPreference = 'Stop'

function Fail([string]$Message) {
    [Console]::Error.WriteLine("build-hosting: $Message")
    exit 1
}

function Parse-EnvFile([string]$Path) {
    $map = @{}
    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $map
    }
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        if ($null -eq $line) { continue }
        $trimmed = $line.Trim()
        if ($trimmed.Length -eq 0 -or $trimmed.StartsWith('#')) { continue }
        $eq = $trimmed.IndexOf('=')
        if ($eq -le 0) { continue }
        $key = $trimmed.Substring(0, $eq).Trim()
        if ($key -match '^export\s+(.+)$') {
            $key = $Matches[1].Trim()
        }
        if ([string]::IsNullOrWhiteSpace($key)) { continue }

        $rawVal = $trimmed.Substring($eq + 1)
        $val = $rawVal.Trim()

        $matchedQuoted = $false
        if ($val.Length -ge 2) {
            if ($val[0] -eq '"' -and $val -match '^"((?:\\.|[^"\\])*)"(?:\s*(?:#.*)?)?$') {
                $val = $Matches[1]
                $matchedQuoted = $true
            } elseif ($val[0] -eq "'" -and $val -match '^''([^'']*)''(?:\s*(?:#.*)?)?$') {
                $val = $Matches[1]
                $matchedQuoted = $true
            } elseif ($val[0] -eq '`' -and $val -match '^`([^`]*)`(?:\s*(?:#.*)?)?$') {
                $val = $Matches[1]
                $matchedQuoted = $true
            }
        }
        if (-not $matchedQuoted) {
            if ($val.StartsWith('#')) {
                $val = ''
            } else {
                $commentMatch = [regex]::Match($rawVal, '\s#')
                if ($commentMatch.Success) {
                    $val = $rawVal.Substring(0, $commentMatch.Index).Trim()
                }
            }
        }

        $map[$key] = $val
    }
    return $map
}

function Find-TestBannerEnvFile([string]$RootDir, [hashtable]$DotEnvMap = $null) {
    $viteEnvFiles = @(
        '.env',
        '.env.local',
        '.env.production',
        '.env.production.local'
    )
    foreach ($envFile in $viteEnvFiles) {
        $fileMap = if ($envFile -eq '.env' -and $null -ne $DotEnvMap) {
            $DotEnvMap
        } else {
            Parse-EnvFile (Join-Path $RootDir $envFile)
        }
        if ($fileMap.ContainsKey('VITE_TEST_BANNER_URL') -and -not [string]::IsNullOrWhiteSpace($fileMap['VITE_TEST_BANNER_URL'])) {
            return $envFile
        }
    }
    return $null
}

$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $status = git status --porcelain
    if ($LASTEXITCODE -ne 0) { Fail 'git status failed.' }
    if (-not [string]::IsNullOrWhiteSpace(($status | Out-String))) {
        Fail 'Working tree is not clean. Commit or stash changes before building.'
    }

    $branch = (git rev-parse --abbrev-ref HEAD | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { Fail 'Failed to read current git branch.' }
    if ($branch -ne 'main') {
        Fail "Current branch is '$branch'; switch to 'main' before building."
    }

    $head = (git rev-parse HEAD | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { Fail 'Failed to resolve HEAD.' }

    $originMain = (git rev-parse --verify --quiet origin/main | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($originMain)) {
        Fail 'Failed to resolve origin/main. Fetch origin before building.'
    }
    if ($head -ne $originMain) {
        Fail 'HEAD does not match origin/main. Sync main before building.'
    }

    $authDomainTrimmed = if ($null -eq $AuthDomain) { '' } else { $AuthDomain.Trim() }
    if ([string]::IsNullOrWhiteSpace($authDomainTrimmed)) {
        Fail 'AuthDomain must not be empty.'
    }

    $envPath = Join-Path $root '.env'
    if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
        Fail 'Missing .env file in repository root.'
    }

    $envMap = Parse-EnvFile $envPath

    $requiredKeys = @(
        'VITE_FIREBASE_API_KEY',
        'VITE_FIREBASE_AUTH_DOMAIN',
        'VITE_FIREBASE_PROJECT_ID',
        'VITE_FIREBASE_STORAGE_BUCKET',
        'VITE_FIREBASE_MESSAGING_SENDER_ID',
        'VITE_FIREBASE_APP_ID'
    )

    foreach ($key in $requiredKeys) {
        if (-not $envMap.ContainsKey($key) -or [string]::IsNullOrWhiteSpace($envMap[$key])) {
            Fail "Missing or empty required key in .env: $key"
        }
    }

    $bannerEnvFile = Find-TestBannerEnvFile -RootDir $root -DotEnvMap $envMap
    if ($null -ne $bannerEnvFile) {
        Fail "Remove VITE_TEST_BANNER_URL from $bannerEnvFile before building Hosting."
    }

    foreach ($key in $requiredKeys) {
        Set-Item -Path "Env:$key" -Value $envMap[$key]
    }
    Set-Item -Path 'Env:VITE_FIREBASE_AUTH_DOMAIN' -Value $authDomainTrimmed
    Remove-Item -Path 'Env:VITE_TEST_BANNER_URL' -ErrorAction SilentlyContinue
    Set-Item -Path 'Env:VITE_BUILD_SHA' -Value $head

    & npx vite build --base=/
    $buildExit = $LASTEXITCODE
    exit $buildExit
} finally {
    Pop-Location
}
