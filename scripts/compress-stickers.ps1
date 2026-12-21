$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $root 'src/assets/stickers'
[System.IO.Directory]::CreateDirectory($outputDir) | Out-Null

foreach ($name in 'airport', 'hotel', 'transit', 'food', 'show', 'sight', 'shopping', 'museum', 'other') {
    $source = [System.Drawing.Image]::FromFile((Join-Path $root ".logs/assets-src/sticker-$name.png"))
    $bitmap = $graphics = $null
    try {
        $scale = [Math]::Min(1.0, 192.0 / [Math]::Max($source.Width, $source.Height))
        $width = [int]($source.Width * $scale)
        $height = [int]($source.Height * $scale)
        $bitmap = [System.Drawing.Bitmap]::new($width, $height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
        $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.DrawImage($source, 0, 0, $width, $height)
        $bitmap.Save((Join-Path $outputDir "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        if ($graphics) { $graphics.Dispose() }
        if ($bitmap) { $bitmap.Dispose() }
        $source.Dispose()
    }
}
