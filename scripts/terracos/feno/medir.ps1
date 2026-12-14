# Semente 26, Chamonix, 1440 x 900. Recorte da faixa ensolarada à direita.
Add-Type -AssemblyName System.Drawing
foreach ($style in 'base','plantas','claro') {
  $path = Resolve-Path ".cache/feno/Retalhos-Feno/fotos/feno-$style.jpg"
  $image = [System.Drawing.Bitmap]::new($path.Path)
  try {
    if ($image.Width -ne 1440 -or $image.Height -ne 900) { throw 'Enquadramento inválido' }
    $samples = [System.Collections.Generic.List[double]]::new()
    $bright = 0
    for ($y=368; $y -lt 454; $y++) {
      for ($x=951; $x -lt 1197; $x++) {
        $p = $image.GetPixel($x,$y)
        $value = 0.2126*$p.R + 0.7152*$p.G + 0.0722*$p.B
        if ($value -gt 230) { $bright++ }
        $samples.Add($value)
      }
    }
    $samples.Sort()
    [PSCustomObject]@{
      Estilo=$style
      Pixels=$samples.Count
      Acima230=$bright
      Percentual=[math]::Round(100*$bright/$samples.Count,2)
      P95=[math]::Round($samples[[int]($samples.Count*0.95)],1)
    }
  } finally { $image.Dispose() }
}
