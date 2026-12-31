# SPDX-License-Identifier: AGPL-3.0-only
#Requires -Version 7.0
$ErrorActionPreference = 'Stop'
Push-Location "$PSScriptRoot/pointer"
try {
    & "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /r:System.Drawing.dll /r:System.Web.Extensions.dll /out:Extract.exe Extract.cs
    if ($LASTEXITCODE) { throw 'Cursor reader build failed.' }
    & ./Extract.exe
    if ($LASTEXITCODE) { throw 'Local cursor resources unavailable.' }
} finally { Pop-Location }
& node "$PSScriptRoot/assemble.mjs"
if ($LASTEXITCODE) { throw 'Could not assemble renderer.' }
& node --check "$PSScriptRoot/ui.js"
if ($LASTEXITCODE) { throw 'Invalid renderer.' }
