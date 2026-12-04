# Espécimen B00 propio. No lee la web ni contiene datos de Estadi Atletisme.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$bitmap = New-Object System.Drawing.Bitmap 1600, 880
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([System.Drawing.Color]::White)
$font = New-Object System.Drawing.Font 'Consolas', 19
$brush = [System.Drawing.Brushes]::Black
$lines = @(
 'B00 - DATOS SINTETICOS - NO OFICIALES',
 'Organizacion ficticia / Temporada 2099-2100 / Segunda ficticia',
 'Regla ficticia: victoria 3, empate 1, derrota 0. Zona Europe/Madrid.',
 '',
 'CALENDARIO: J | fecha      | hora  | local       | visitante    | descansa',
 '            1 | 02/11/2099 | 21:00 | Equipo Azul | Equipo Verde | Equipo Rojo',
 '            2 | 09/11/2099 | 21:30 | Equipo Verde| Equipo Rojo  | Equipo Azul',
 '            3 | pendiente  | --    | Equipo Rojo | Equipo Azul  | Equipo Verde',
 '',
 'RESULTADOS: J | local        | GL | GV | visitante   | estado',
 '            1 | Equipo Azul  |  2 |  1 | Equipo Verde| finalizado',
 '            2 | Equipo Verde |  0 |  0 | Equipo Rojo | finalizado',
 '',
 'CLASIFICACION PUBLICADA FICTICIA (contiene un error deliberado)',
 'Equipo       | PJ | V | E | D | GF | GC | PTS',
 'Equipo Azul  |  1 | 1 | 0 | 0 |  3 |  1 |   3',
 'Equipo Rojo  |  1 | 0 | 1 | 0 |  0 |  0 |   1',
 'Equipo Verde |  2 | 0 | 1 | 1 |  1 |  2 |   1',
 '',
 'No se publica resultado para J3. No inferir 0-0 ni fecha.',
 'GF de Azul publicado=3; GF calculado de resultados=2.'
)
try {
 $y = 18
 foreach ($line in $lines) {
  $graphics.DrawString($line, $font, $brush, 20, $y)
  $y += 39
 }
 $bitmap.Save((Join-Path $PSScriptRoot 'synthetic-source.png'), [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
 $graphics.Dispose()
 $font.Dispose()
 $bitmap.Dispose()
}
