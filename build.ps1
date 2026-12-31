# SPDX-License-Identifier: AGPL-3.0-only
#Requires -Version 7.0
[CmdletBinding()]
param([switch]$PreviewOnly)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    Push-Location 'work/liquid-src'
    try {
        if (!(Test-Path -LiteralPath 'node_modules/typescript/bin/tsc')) {
            throw 'Install the pinned dependencies in work/liquid-src first (pnpm install --frozen-lockfile).'
        }
        & node scripts/check.mjs
        if ($LASTEXITCODE) { throw 'TypeScript, build or tests failed.' }
    } finally { Pop-Location }

    New-Item -ItemType Directory -Path outputs -Force | Out-Null
    & node work/build-preview.mjs
    if ($LASTEXITCODE) { throw 'Preview build failed.' }
    if ($PreviewOnly) { return }
    if (!$IsWindows -or ![Environment]::Is64BitOperatingSystem) {
        throw 'The launcher requires Windows x64. Use -PreviewOnly for the web preview.'
    }
    $package = 'outputs/LiquidGlass'
    New-Item -ItemType Directory -Path "$package/dist","$package/scripts" -Force | Out-Null
    Copy-Item -LiteralPath work/liquid-src/dist/codex-glass.runtime.js -Destination "$package/dist/"
    Copy-Item -LiteralPath work/liquid-src/scripts/cdp-client.mjs,work/liquid-src/scripts/codex-skin.mjs -Destination "$package/scripts/"
    Copy-Item -LiteralPath LICENSE,NOTICE -Destination $package
    & ./work/make-icon.ps1
    & ./work/compile-launcher.ps1

    # Only self-test the binary. Do not start the desktop application.
    $test = Start-Process -FilePath (Resolve-Path outputs/CodexGlass.exe).Path -ArgumentList '--selftest' -WindowStyle Hidden -Wait -PassThru
    if ($test.ExitCode) { throw "Launcher self-test failed ($($test.ExitCode))." }
    Write-Output 'Launcher self-test passed.'
} finally { Pop-Location }
