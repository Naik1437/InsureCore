$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not (Test-Path .env)) {
  $settings = Get-Content .env.example -Raw
  function New-InsureCoreSecret {
    $bytes = New-Object byte[] 32
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
  }
  function New-InsureCoreAccessKey {
    $bytes = New-Object byte[] 10
    $random = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $random.GetBytes($bytes) } finally { $random.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
  }
  $settings = $settings.Replace('replace_with_random_alphanumeric_secret',(New-InsureCoreSecret))
  $settings = $settings.Replace('replace_with_independent_random_secret_32_characters_minimum',(New-InsureCoreSecret))
  $settings = $settings.Replace('replace_with_another_random_secret_32_characters_minimum',(New-InsureCoreSecret))
  $settings = $settings.Replace('replace_with_random_alphanumeric_storage_secret',(New-InsureCoreSecret))
  $settings = $settings.Replace('replace_with_random_storage_access_key',(New-InsureCoreAccessKey))
  $settings = $settings.Replace('replace_with_independent_random_webhook_secret_32_chars_minimum',(New-InsureCoreSecret))
  [IO.File]::WriteAllText((Join-Path (Get-Location) '.env'),$settings)
}
docker compose up --build --wait
exit $LASTEXITCODE
