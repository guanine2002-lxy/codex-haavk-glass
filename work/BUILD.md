# HAAVK customization, 2026-12-31

This is a local adaptation of SuperSgdk/codex-liquid-glass at a03a8d059f97668955a09766ca8cee8f2d6f1ce8. Changes include the HAAVK shape reconstructed from the user's supplied image, GLSL and Canvas 2D startup animation, particle interaction, settings, app lifetime management, tests, Windows launcher and offline fixture. Source under AGPL-3.0-only, see [LICENSE](../LICENSE), [NOTICE](../NOTICE) and [attribution](../REFERENCES.md). No separate license is implied for artwork or trademarks. Only the HAAVK renderer is included. The desktop launcher does not use the upstream PowerShell entry scripts.

## Rebuild on Windows x64

Keep this file in a folder named work next to an outputs folder. Use PowerShell 7 on Windows with .NET Framework 4.8, Node >=22 and pnpm. Node is pinned by absolute path and SHA256 in Glass.cs. Check against your trusted local installation before changing that pin. If changing the runtime, increment buildId in src/skin/runtime.ts. The startup loader hashes must match the two original .mjs files.

~~~powershell
Set-Location work/liquid-src
pnpm install --frozen-lockfile
node node_modules/typescript/bin/tsc --project tsconfig.json
node scripts/build.mjs
node --test tests/*.test.mjs
Set-Location ../..
New-Item -ItemType Directory -Force outputs/LiquidGlass/dist,outputs/LiquidGlass/scripts
Copy-Item work/liquid-src/dist/codex-glass.runtime.js outputs/LiquidGlass/dist/
Copy-Item work/liquid-src/scripts/cdp-client.mjs,work/liquid-src/scripts/codex-skin.mjs outputs/LiquidGlass/scripts/
Copy-Item work/liquid-src/NOTICE,work/liquid-src/LICENSE outputs/LiquidGlass/
node work/build-preview.mjs
& ./work/make-icon.ps1
& ./work/compile-launcher.ps1
~~~

The executable embeds the multi-size icon and production runtime digest. Launching with --selftest runs simulated checks. --check performs local validation only. --sync-existing requires an already running, verified debug session and will not start the desktop client. Normal use is a separate Windows shortcut to outputs/CodexGlass.exe, no arguments, working directory outputs. Do not replace the stock shortcut or set up login tasks. The local-only debug session permits other software on the same machine to control the app until you quit it completely.
