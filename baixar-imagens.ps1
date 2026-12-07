# Baixa as imagens do site original (sigre.net.br) para a pasta assets\img
# Como usar (PowerShell, dentro da pasta sigre-site):
#   powershell -ExecutionPolicy Bypass -File .\baixar-imagens.ps1

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$base    = 'https://sigre.net.br/wp-content/uploads/2025/06'
$favicon = 'cropped-Imagem-do-WhatsApp-de-2025-02-25-as-10.22.58_1679607b'
$destino = Join-Path $PSScriptRoot 'assets\img'
New-Item -ItemType Directory -Force -Path $destino | Out-Null

# nome no projeto            = arquivo no site original
$imagens = [ordered]@{
  'logo-sigre.png'          = 'SIGRE__1_-removebg-preview.png'
  'hero-bg.jpg'             = 'login-bg.jpg'
  'sigre-dashboard.png'     = 'sigre-imagem.png'
  'xtech-logo.jpg'          = 'xsoft.jpg'
  'prestacao-contas.jpg'    = '1c6fbad5fe834625ae583e2247f3e238.jpg'
  'favicon-32.jpg'          = "$favicon-32x32.jpg"
  'favicon-192.jpg'         = "$favicon-192x192.jpg"
  'apple-touch-icon.jpg'    = "$favicon-180x180.jpg"
  'favicon-270.jpg'         = "$favicon-270x270.jpg"
}

$falhas = 0
foreach ($nome in $imagens.Keys) {
  $url = "$base/$($imagens[$nome])"
  try {
    Invoke-WebRequest -Uri $url -OutFile (Join-Path $destino $nome) -UseBasicParsing
    Write-Host "OK    $nome" -ForegroundColor Green
  } catch {
    Write-Host "ERRO  $nome  ($url)" -ForegroundColor Red
    $falhas++
  }
}

if ($falhas -eq 0) { Write-Host "`nPronto! Todas as imagens estao em assets\img." -ForegroundColor Cyan }
else { Write-Host "`n$falhas imagem(ns) nao baixaram. Salve manualmente pelo navegador com o nome indicado." -ForegroundColor Yellow }
