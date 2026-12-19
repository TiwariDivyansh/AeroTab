$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = $PSScriptRoot
Push-Location $root
try {
foreach ($folder in @('wallpapers/thumbs','wallpapers/optimized')) {
    New-Item -ItemType Directory -Force -Path (Join-Path $root $folder) | Out-Null
}
$catalog = node --input-type=module -e "import {LEGACY} from './src/worlds.mjs'; console.log(JSON.stringify(LEGACY.map(({id,file,optimized})=>({id,file,optimized}))));" | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw 'Could not read the artwork catalog.' }
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
function Save-Resized($image, [string]$path, [int]$maxEdge, [long]$quality) {
    $scale = [Math]::Min(1.0, [double]$maxEdge / [Math]::Max($image.Width, $image.Height))
    $bitmap = [System.Drawing.Bitmap]::new([int][Math]::Max(1,[Math]::Round($image.Width*$scale)), [int][Math]::Max(1,[Math]::Round($image.Height*$scale)))
    $parameters = [System.Drawing.Imaging.EncoderParameters]::new(1)
    $parameters.Param[0] = [System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality, $quality)
    try {
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.Clear([System.Drawing.Color]::White)
            $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $graphics.DrawImage($image,0,0,$bitmap.Width,$bitmap.Height)
        } finally { $graphics.Dispose() }
        $bitmap.Save($path,$codec,$parameters)
    } finally { $parameters.Dispose(); $bitmap.Dispose() }
}
foreach ($scene in $catalog) {
    $image = [System.Drawing.Image]::FromFile((Join-Path $root ('wallpapers/'+$scene.file)))
    try {
        Save-Resized $image (Join-Path $root ('wallpapers/thumbs/'+$scene.id+'.jpg')) 640 83
        if ($scene.optimized) { Save-Resized $image (Join-Path $root $scene.optimized) 2560 93 }
    } finally { $image.Dispose() }
}
Write-Host 'Generated artwork previews and efficient display copies. Original files unchanged.'
} finally { Pop-Location }
