# SPDX-License-Identifier: AGPL-3.0-only
$ErrorActionPreference='Stop'
$work = $PSScriptRoot
$out = [IO.Path]::GetFullPath((Join-Path $work '..\outputs'))
$runtime = Join-Path $out 'LiquidGlass\dist\codex-glass.runtime.js'
$version = [regex]::Match([IO.File]::ReadAllText($runtime), 'buildId:\s*"(haavk-[0-9.]+)"').Groups[1].Value
if(!$version){throw 'Missing build id'}
$hash = (Get-FileHash -LiteralPath $runtime -Algorithm SHA256).Hash
$source = [IO.File]::ReadAllText((Join-Path $work 'Glass.cs')).Replace('HAAVK_BUILD_ID',$version).Replace('GLASS_RUNTIME_SHA256',$hash)
$generated = Join-Path $work 'Glass.resolved.cs'
[IO.File]::WriteAllText($generated,$source,[Text.UTF8Encoding]::new($true))
$ico=Join-Path $work 'haavk.ico'
$exe=Join-Path $out 'CodexGlass.exe'
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /r:System.Management.dll /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll "/win32icon:$ico" "/out:$exe" $generated
if($LASTEXITCODE){throw 'Launcher build failed'}
Write-Output "$version $hash"
Get-FileHash -LiteralPath $exe
