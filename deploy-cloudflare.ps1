# Publishes the built game to Cloudflare Pages as a website (index.html).
# One-time setup: install Node.js, then run `npx wrangler login` and sign in to Cloudflare in the browser.
# Then, from this folder:  .\deploy-cloudflare.ps1
# The site appears at https://untitled-car-game.pages.dev (or the name you pass with -Project).
param([string]$Project = "untitled-car-game")
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
node build.js
if ($LASTEXITCODE -ne 0) { throw "build failed" }
$site = Join-Path $env:TEMP "ucg-pages"
if (Test-Path $site) { Remove-Item -Recurse -Force $site }
New-Item -ItemType Directory $site | Out-Null
Copy-Item "dist\Untitled Car Game.html" (Join-Path $site "index.html")
Copy-Item "dist\version.json" (Join-Path $site "version.json")
$ErrorActionPreference = "Continue" # wrangler writes progress to stderr; Windows PowerShell would treat that as fatal
# create the Pages project the first time (fails harmlessly once it exists)
cmd /c "npx.cmd --yes wrangler pages project create $Project --production-branch main >nul 2>&1"
npx.cmd --yes wrangler pages deploy $site --project-name $Project --branch main --commit-dirty=true
if ($LASTEXITCODE -ne 0) { Write-Host "Deploy failed - if it says you're not logged in, run: npx.cmd wrangler login" -ForegroundColor Red; exit 1 }
Write-Host "Live at https://$Project.pages.dev" -ForegroundColor Green
