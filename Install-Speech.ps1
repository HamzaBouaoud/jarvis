$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot '.runtime\whisper'
New-Item -ItemType Directory -Force $dir | Out-Null
function Get-WhisperAsset($name,$url,$hash){
 $path=Join-Path $dir $name
 if(!(Test-Path $path)){curl.exe -fsSL --retry 2 $url -o $path}
 if((Get-FileHash $path).Hash -ne $hash){throw "Checksum mismatch for $name"}
}
Get-WhisperAsset 'large-v3-turbo.bin' 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin' '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2'
Get-WhisperAsset 'cuda.zip' 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-win-cuda-12.4.0-x64.zip' '34f872ce724ca1ff0a4afca481853e5ee74250f8cb22153e499f953562846039'
tar.exe -xf "$dir\cuda.zip" -C $dir
if($LASTEXITCODE){throw 'CUDA package extraction failed'}
