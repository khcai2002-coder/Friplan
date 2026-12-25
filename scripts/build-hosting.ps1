param(
    [string]$AuthDomain = 'friplan.web.app'
)

$ErrorActionPreference = 'Stop'

function Fail([string]$Message) {
    [Console]::Error.WriteLine("build-hosting: $Message")
    exit 1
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

    & node scripts/check-hosting-env.mjs
    if ($LASTEXITCODE -ne 0) {
        Fail 'Hosting environment check failed.'
    }

    $env:VITE_FIREBASE_AUTH_DOMAIN = $authDomainTrimmed
    Remove-Item -Path 'Env:VITE_TEST_BANNER_URL' -ErrorAction SilentlyContinue
    $env:VITE_BUILD_SHA = $head

    & npx vite build --base=/
    $buildExit = $LASTEXITCODE
    exit $buildExit
} finally {
    Pop-Location
}
