$ErrorActionPreference = "Stop"

$raiz = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $raiz "dist"

if (Test-Path $dist) {
  Remove-Item -Path $dist -Recurse -Force
}
New-Item -ItemType Directory -Path $dist | Out-Null

$archivos = @(
  "index.html",
  "privacidad.html",
  "eliminar-cuenta.html",
  "manifest.json",
  "icon.svg",
  "icon-192.png",
  "icon-512.png"
)

foreach ($archivo in $archivos) {
  $origen = Join-Path $raiz $archivo
  if (Test-Path $origen) {
    Copy-Item -Path $origen -Destination $dist -Force
  }
}

foreach ($carpeta in @("css", "js")) {
  $origen = Join-Path $raiz $carpeta
  if (Test-Path $origen) {
    Copy-Item -Path $origen -Destination (Join-Path $dist $carpeta) -Recurse -Force
  }
}

Write-Host "Frontend listo en $dist"
