param(
    [string]$BaseUrl = "http://localhost:3001/api/v1"
)

$ErrorActionPreference = "Stop"

$credential = Get-Credential -Message "Enter local test ADMIN credentials"

$login = Invoke-RestMethod `
    -Uri "$BaseUrl/auth/login" `
    -Method Post `
    -ContentType "application/json" `
    -Body (@{
        email = $credential.UserName
        password = $credential.GetNetworkCredential().Password
    } | ConvertTo-Json)

if ($login.user.role -ne "ADMIN") {
    throw "ADMIN account required"
}

$headers = @{
    Authorization = "Bearer $($login.accessToken)"
}

function Api($method, $path, $body = $null) {
    $params = @{
        Uri = "$BaseUrl$path"
        Method = $method
        Headers = $headers
        ErrorAction = "Stop"
    }

    if ($null -ne $body) {
        $params.ContentType = "application/json"
        $params.Body = $body | ConvertTo-Json -Depth 10
    }

    Invoke-RestMethod @params
}

function Expect-400($method, $path, $body, $message) {
    try {
        Api $method $path $body | Out-Null
    }
    catch {
        if ($_.Exception.Response -and
            [int]$_.Exception.Response.StatusCode -eq 400) {

            Write-Host "PASS: $message (400)" -ForegroundColor Green
            return
        }

        throw
    }

    throw "FAIL: $message - Invalid request accepted"
}

$suffix = [guid]::NewGuid().ToString().Substring(0,8)

$village = Api POST "/villages" @{
    nameAr = "Validation Test $suffix"
    nameEn = "Validation Test $suffix"
    governorate = "Nablus"
}

$vid = $village.id

if (-not $vid) {
    throw "Test village creation failed"
}

# Geography

Write-Host "=== Geography Validation ===" -ForegroundColor Cyan

$geo = Api POST "/geography" @{
    villageId = $vid
    latitude = 32.2
    longitude = 35.03
    elevation = 520
    areaKm2 = 12.45
}

Expect-400 POST "/geography" @{} `
    "Missing required fields"

Expect-400 PATCH "/geography/villages/$vid" @{} `
    "Empty update rejected"

Expect-400 PATCH "/geography/villages/$vid" @{
    latitude = 999
    longitude = 999
} "Invalid coordinates"

# Agriculture

Write-Host "=== Agriculture Validation ===" -ForegroundColor Cyan

$crop = Api POST "/agriculture/crops" @{
    villageId = $vid
    name = "Validation Test Crop"
}

Expect-400 POST "/agriculture/crops" @{} `
    "Missing required fields"

Expect-400 PATCH "/agriculture/crops/$($crop.id)" @{} `
    "Empty update rejected"

# Economy

Write-Host "=== Economy Validation ===" -ForegroundColor Cyan

$activity = Api POST "/economy/activities" @{
    villageId = $vid
    name = "Validation Test Industry"
    type = "industry"
}

Expect-400 POST "/economy/activities" @{} `
    "Missing required fields"

Expect-400 PATCH "/economy/activities/$($activity.id)" @{} `
    "Empty update rejected"

Expect-400 POST "/economy/activities" @{
    villageId = $vid
    name = "Invalid Activity"
    type = "invalid_type"
} "Invalid economy type"

# Facilities

Write-Host "=== Facilities Validation ===" -ForegroundColor Cyan

$facility = Api POST "/facilities" @{
    villageId = $vid
    name = "Validation Test School"
    type = "school"
}

Expect-400 POST "/facilities" @{} `
    "Missing required fields"

Expect-400 PATCH "/facilities/$($facility.id)" @{} `
    "Empty update rejected"

Expect-400 POST "/facilities" @{
    villageId = $vid
    name = "Invalid Facility"
    type = "invalid_type"
} "Invalid facility type"

# Cleanup domain records

Api DELETE "/agriculture/crops/$($crop.id)" | Out-Null
Api DELETE "/economy/activities/$($activity.id)" | Out-Null
Api DELETE "/facilities/$($facility.id)" | Out-Null
Api DELETE "/geography/villages/$vid" | Out-Null

Write-Host "VALIDATION TEST COMPLETED" -ForegroundColor Green