$ErrorActionPreference='Stop'
$folder=Join-Path $PSScriptRoot '.runtime\wake'
New-Item -ItemType Directory -Force $folder | Out-Null
$models=@{
 'melspectrogram'='BA2B0E0F8B7B875369A2C89CB13360FF53BAC436F2895CCED9F479FA65EB176F'
 'embedding_model'='70D164290C1D095D1D4EE149BC5E00543250A7316B59F31D056CFF7BD3075C1F'
 'hey_jarvis_v0.1'='94A13CFE60075B132F6A472E7E462E8123EE70861BC3FB58434A73712EE0D2CB'
}
foreach($name in $models.Keys){
 $path=Join-Path $folder "$name.onnx"
 if(!(Test-Path $path)){
  Invoke-WebRequest "https://github.com/dscripka/openWakeWord/releases/download/v0.5.1/$name.onnx" -OutFile $path
 }
 if((Get-FileHash $path).Hash -ne $models[$name]){throw "Model checksum mismatch for $name"}
 Write-Output "$name verified"
}
