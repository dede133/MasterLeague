param([ValidateSet('b04', 'b05')][string]$Block = 'b04')
Add-Type -AssemblyName System.Drawing
$root = Join-Path $PSScriptRoot "../docs/validation/$Block"
foreach ($width in 390, 768, 1440, 1920) {
  foreach ($kind in 'full', 'viewport') {
    $files = @(Get-ChildItem -LiteralPath $root -File | Where-Object {
      if ($kind -eq 'viewport') { $_.Name -match "-$width-viewport\.png$" }
      else { $_.Name -match "-$width\.png$" }
    } | Sort-Object Name)
    $tileWidth = 360
    $tileHeight = 620
    $bitmap = [Drawing.Bitmap]::new($tileWidth * 4, $tileHeight * [Math]::Ceiling($files.Count / 4))
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    $graphics.Clear([Drawing.Color]::FromArgb(225, 230, 227))
    $font = [Drawing.Font]::new('Segoe UI', 11)
    for ($i = 0; $i -lt $files.Count; $i++) {
      $source = [Drawing.Image]::FromFile($files[$i].FullName)
      $scale = [Math]::Min(($tileWidth - 12) / $source.Width, ($tileHeight - 38) / $source.Height)
      $x = ($i % 4) * $tileWidth + 6
      $y = [Math]::Floor($i / 4) * $tileHeight
      $graphics.DrawString($files[$i].Name, $font, [Drawing.Brushes]::Black, $x, $y + 3)
      $graphics.DrawImage($source, [int]$x, [int]($y + 30), [int]($source.Width * $scale), [int]($source.Height * $scale))
      $source.Dispose()
    }
    $bitmap.Save((Join-Path $root "contact-$kind-$width.jpg"), [Drawing.Imaging.ImageFormat]::Jpeg)
    $font.Dispose()
    $graphics.Dispose()
    $bitmap.Dispose()
  }
}
