$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$projectRoot = Split-Path $PSScriptRoot -Parent
$plans = @(
  @{ Width = 390; Height = 844; Before = 'docs/validation/b03/a-roble-390.png'; After = 'docs/validation/b03-1/original-a-390-viewport.png'; Output = 'docs/validation/b03-1/comparison-mobile.png' },
  @{ Width = 1440; Height = 900; Before = 'docs/validation/b03/a-roble-1440.png'; After = 'docs/validation/b03-1/original-a-1440-viewport.png'; Output = 'docs/validation/b03-1/comparison-desktop.png' }
)
foreach ($plan in $plans) {
  $beforeImage = [System.Drawing.Image]::FromFile((Join-Path $projectRoot $plan.Before))
  $afterImage = [System.Drawing.Image]::FromFile((Join-Path $projectRoot $plan.After))
  $bitmap = [System.Drawing.Bitmap]::new(($plan.Width * 2), ($plan.Height + 44))
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $font = [System.Drawing.Font]::new('Segoe UI', 14)
  try {
    $graphics.Clear([System.Drawing.Color]::White)
    $graphics.DrawString('B03 - antes', $font, [System.Drawing.Brushes]::Black, 12, 8)
    $graphics.DrawString('B03.1 - despues', $font, [System.Drawing.Brushes]::Black, ($plan.Width + 12), 8)
    $sourceRect = [System.Drawing.Rectangle]::new(0, 0, $plan.Width, $plan.Height)
    $graphics.DrawImage($beforeImage, [System.Drawing.Rectangle]::new(0, 44, $plan.Width, $plan.Height), $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
    $graphics.DrawImage($afterImage, [System.Drawing.Rectangle]::new($plan.Width, 44, $plan.Width, $plan.Height), $sourceRect, [System.Drawing.GraphicsUnit]::Pixel)
    $bitmap.Save((Join-Path $projectRoot $plan.Output), [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $font.Dispose(); $graphics.Dispose(); $bitmap.Dispose(); $beforeImage.Dispose(); $afterImage.Dispose()
  }
}
