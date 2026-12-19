$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:38765'
$app = Start-Process -FilePath '.\ClashHub.exe' -ArgumentList '--no-browser' -PassThru
try {
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        try {
            $page = Invoke-WebRequest -Uri "$url/" -NoProxy -TimeoutSec 3
            break
        } catch {
            if ($app.HasExited -or $attempt -eq 19) { throw }
            Start-Sleep -Milliseconds 500
        }
    }
    if ($app.HasExited -or $page.StatusCode -ne 200 -or $page.Content -notmatch 'ClashHub') {
        throw 'ClashHub did not start'
    }
    $data = Invoke-WebRequest -Uri "$url/gamedata/v1.json" -NoProxy
    if ($data.StatusCode -ne 200 -or $data.RawContentLength -lt 10000) {
        throw 'Missing game data'
    }
    $path = [regex]::Match($page.Content, 'src="\./(assets/index-[^"]+\.js)"').Groups[1].Value
    if (-not $path) { throw 'Entry script missing' }
    $scriptFile = Invoke-WebRequest -Uri "$url/$path" -NoProxy
    if ($scriptFile.Headers['Content-Type'] -notmatch 'javascript') { throw 'Incorrect MIME type' }
    $denied = Invoke-WebRequest -Uri "$url/local/locations" -Method Post -SkipHttpErrorCheck -NoProxy
    if ($denied.StatusCode -ne 403) { throw 'Untrusted origin was not rejected' }
    $headers = @{ Origin = $url; 'X-ClashHub' = '1' }
    $anonymous = Invoke-WebRequest -Uri "$url/local/locations" -Method Post -Headers $headers -SkipHttpErrorCheck -NoProxy
    if ($anonymous.StatusCode -ne 401) { throw 'Expected a missing key error' }
} finally {
    if (-not $app.HasExited) { Stop-Process -InputObject $app }
}
