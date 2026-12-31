# Rasterize only the two HAAVK emblem outlines. Reads the same view box as the chat mark.
[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$source = Join-Path $PSScriptRoot 'liquid-src\src\decorations\haavk-shape.ts'
$shape = Get-Content -LiteralPath $source -Raw -Encoding UTF8
$rows = [regex]::Matches($shape, '(?m)^\s*\[\s*(\d+(?:\s*,\s*\d+){5,})\s*\]\s*,?')
if ($rows.Count -lt 2) { throw 'Cannot find both HAAVK emblem contours.' }
$contours = foreach ($row in $rows[0..1]) {
    $xy = [int[]]($row.Groups[1].Value -split ',')
    if ($xy.Length % 2) { throw 'Unexpected coordinate count in HAAVK emblem.' }
    $points = for ($i = 0; $i -lt $xy.Length; $i += 2) {
        [Drawing.PointF]::new($xy[$i], $xy[$i + 1])
    }
    ,([Drawing.PointF[]]$points)
}

function New-EmblemPng([int]$Size) {
    # Work in a 256-unit square and oversample the edge and diagonal seams.
    $pixels = [Math]::Max(256, $Size * 4)
    $art = [Drawing.Bitmap]::new($pixels, $pixels, [Drawing.Imaging.PixelFormat]::Format32bppPArgb)
    $g = [Drawing.Graphics]::FromImage($art)
    $tile = [Drawing.Drawing2D.GraphicsPath]::new()
    $background = [Drawing.Drawing2D.LinearGradientBrush]::new(
        [Drawing.PointF]::new(28, 0), [Drawing.PointF]::new(199, 256),
        [Drawing.Color]::FromArgb(27, 38, 64), [Drawing.Color]::FromArgb(4, 8, 20))
    $border = [Drawing.Pen]::new([Drawing.Color]::FromArgb(68, 137, 178, 223), 1.6)
    $emblem = [Drawing.Drawing2D.LinearGradientBrush]::new(
        [Drawing.PointF]::new(97, 54), [Drawing.PointF]::new(171, 197),
        [Drawing.Color]::White, [Drawing.Color]::DeepSkyBlue)
    $result = [Drawing.Bitmap]::new($Size, $Size, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $dest = [Drawing.Graphics]::FromImage($result)
    $stream = [IO.MemoryStream]::new()
    try {
        $g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
        $g.ScaleTransform($pixels / 256.0, $pixels / 256.0)
        $tile.AddArc(4, 4, 108, 108, 180, 90)
        $tile.AddArc(144, 4, 108, 108, 270, 90)
        $tile.AddArc(144, 144, 108, 108, 0, 90)
        $tile.AddArc(4, 144, 108, 108, 90, 90)
        $tile.CloseFigure()
        $g.FillPath($background, $tile)
        $g.DrawPath($border, $tile)

        $mix = [Drawing.Drawing2D.ColorBlend]::new(5)
        $mix.Positions = [single[]](0, 0.26, 0.52, 0.80, 1)
        $mix.Colors = [Drawing.Color[]]@(
            [Drawing.Color]::FromArgb(252, 253, 255)
            [Drawing.Color]::FromArgb(222, 244, 255)
            [Drawing.Color]::FromArgb(159, 223, 255)
            [Drawing.Color]::FromArgb(67, 190, 254)
            [Drawing.Color]::FromArgb(30, 165, 247)
        )
        $emblem.InterpolationColors = $mix
        $emblem.WrapMode = [Drawing.Drawing2D.WrapMode]::TileFlipXY
        # The source bounds are x=131..575, y=0..482. Center a little high
        # to balance the pointed top, and widen the silhouette at small sizes.
        $scale = $(if ($Size -le 24) { 193.0 } elseif ($Size -le 48) { 186.0 } else { 178.0 }) / 482
        foreach ($face in $contours) {
            $projected = foreach ($p in $face) {
                [Drawing.PointF]::new(128 + ($p.X - 353) * $scale, 125 + ($p.Y - 241) * $scale)
            }
            $g.FillPolygon($emblem, [Drawing.PointF[]]$projected)
        }
        $dest.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $dest.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $dest.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
        $dest.DrawImage($art, [Drawing.Rectangle]::new(0, 0, $Size, $Size))
        $result.Save($stream, [Drawing.Imaging.ImageFormat]::Png)
        return ,$stream.ToArray()
    }
    finally {
        $stream.Dispose()
        $dest.Dispose()
        $result.Dispose()
        $emblem.Dispose()
        $border.Dispose()
        $background.Dispose()
        $tile.Dispose()
        $g.Dispose()
        $art.Dispose()
    }
}

# Windows supports PNG-compressed ICO frames. Width/height byte 0 denotes 256.
$sizes = @(16, 20, 24, 32, 40, 48, 64, 96, 128, 256)
$images = foreach ($n in $sizes) { New-EmblemPng -Size $n }
$data = [IO.MemoryStream]::new()
$writer = [IO.BinaryWriter]::new($data)
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$sizes.Count)
    $offset = 6 + 16 * $sizes.Count
    for ($i = 0; $i -lt $sizes.Count; $i++) {
        $side = [byte]($sizes[$i] % 256)
        $writer.Write($side)
        $writer.Write($side)
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$images[$i].Length)
        $writer.Write([uint32]$offset)
        $offset += $images[$i].Length
    }
    foreach ($bytes in $images) { $writer.Write([byte[]]$bytes) }
    $writer.Flush()
    if ($data.Length -ne $offset) { throw 'Inconsistent ICO byte count.' }
    [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'haavk.ico'), $data.ToArray())
    [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'haavk-256.png'), $images[-1])
}
finally {
    $writer.Dispose()
    $data.Dispose()
}
