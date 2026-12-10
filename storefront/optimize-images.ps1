# Rebuild checked-in storefront derivatives from the six original catalog photos.
# Uses Windows System.Drawing only; never modifies originals or downloads packages.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$target = Join-Path $PSScriptRoot 'images'
[System.IO.Directory]::CreateDirectory($target) | Out-Null
$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$names = @('magicpowder', 'percarbonato', 'bicarbonato', 'vinagre', 'borax', 'tierra')
foreach ($name in $names) {
    $source = Join-Path $PSScriptRoot "../src/assets/banners/$name.jpg"
    $image = [System.Drawing.Image]::FromFile([System.IO.Path]::GetFullPath($source))
    try {
        if ($image.PropertyIdList -contains 274) {
            $orientation = [BitConverter]::ToUInt16($image.GetPropertyItem(274).Value, 0)
            $rotations = @{ 2='RotateNoneFlipX'; 3='Rotate180FlipNone'; 4='Rotate180FlipX'; 5='Rotate90FlipX'; 6='Rotate90FlipNone'; 7='Rotate270FlipX'; 8='Rotate270FlipNone' }
            if ($rotations.ContainsKey([int]$orientation)) { $image.RotateFlip([System.Drawing.RotateFlipType]::$($rotations[[int]$orientation])) }
        }
        foreach ($size in @(480, 960)) {
            $width = [int][Math]::Min($size, $image.Width)
            $height = [int][Math]::Max(1, [Math]::Round($image.Height * $width / $image.Width))
            $bitmap = New-Object System.Drawing.Bitmap($width, $height)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            $parameters = New-Object System.Drawing.Imaging.EncoderParameters(1)
            try {
                $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $graphics.Clear([System.Drawing.Color]::FromArgb(245,240,232))
                $graphics.DrawImage($image, 0, 0, $width, $height)
                $parameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]80)
                $destination = Join-Path $target "$name-$size.jpg"
                $bitmap.Save($destination, $encoder, $parameters)
                Write-Output "$name-$size.jpg : $width x $height"
            } finally { $parameters.Dispose(); $graphics.Dispose(); $bitmap.Dispose() }
        }
    } finally { $image.Dispose() }
}
