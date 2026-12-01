param(
    [string]$BaseUrl = "http://localhost:3001/api/v1"
)

$ErrorActionPreference = "Stop"

function Login($role) {
    $credential = Get-Credential -Message "Enter local test $role credentials"

    $login = Invoke-RestMethod `
        -Uri "$BaseUrl/auth/login" `
        -Method Post `
        -ContentType "application/json" `
        -Body (@{
            email = $credential.UserName
            password = $credential.GetNetworkCredential().Password
        } | ConvertTo-Json)

    if ($login.user.role -ne $role) {
        throw "$role account required"
    }

    return @{
        Authorization = "Bearer $($login.accessToken)"
    }
}

function Api($method, $path, $headers, $body = $null) {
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

function Expect($method, $path, $headers, $body, $expected, $message) {
    try {
         $params = @{
            Uri = "$BaseUrl$path"
            Method = $method
            Headers = $headers
            UseBasicParsing = $true
            ErrorAction = "Stop"
        }
        if ($null -ne $body) {
            $params.ContentType = "application/json"
            $params.Body = $body | ConvertTo-Json -Depth 10
        }
        $response = Invoke-WebRequest @params
        $status = [int]$response.StatusCode
    }
    catch {
        if (-not $_.Exception.Response) {
            throw
        }
        $status = [int]$_.Exception.Response.StatusCode
    }

    if ($status -ne $expected) {
        throw "FAIL: $message - Expected $expected, received $status"
    }

    Write-Host "PASS: $message ($status)" -ForegroundColor Green
}

$admin = Login "ADMIN"
$editor = Login "EDITOR"
$viewer = Login "VIEWER"
$anonymous = @{}

$suffix = [guid]::NewGuid().ToString().Substring(0,8)

$village = Api POST "/villages" $admin @{
    nameAr = "Permissions Test $suffix"
    nameEn = "Permissions Test $suffix"
    governorate = "Nablus"
}

$vid = $village.id

if (-not $vid) {
    throw "Test village creation failed"
}

$modules = @(
    @{
        Name = "Geography"
        Create = "/geography"
        Read = "/geography/villages/$vid"
        Body = @{
            villageId = $vid
            latitude = 32.2
            longitude = 35.03
            elevation = 520
            areaKm2 = 12.45
        }
        Update = @{ elevation = 560 }
    },
    @{
        Name = "Agriculture"
        Create = "/agriculture/crops"
        Read = "/agriculture/villages/$vid/crops"
        Body = @{
            villageId = $vid
            name = "Permission Test Crop"
        }
        Update = @{ description = "Editor update" }
    },
    @{
        Name = "Economy"
        Create = "/economy/activities"
        Read = "/economy/villages/$vid/activities"
        Body = @{
            villageId = $vid
            name = "Permission Test Industry"
            type = "industry"
        }
        Update = @{ description = "Editor update" }
    },
    @{
        Name = "Facilities"
        Create = "/facilities"
        Read = "/facilities/villages/$vid"
        Body = @{
            villageId = $vid
            name = "Permission Test School"
            type = "school"
        }
        Update = @{ description = "Editor update" }
    }
)

foreach ($m in $modules) {
    Write-Host "=== $($m.Name) ===" -ForegroundColor Cyan

    $item = Api POST $m.Create $editor $m.Body

    if ($m.Name -eq "Geography") {
        $path = $m.Read
        if ($item.villageId -ne $vid) {
            throw "Geography creation failed"
            throw "Geography creation failed"
        }
    }
    else {
        if (-not $item.id) {
            throw "$($m.Name) creation failed"
        }
        $path = "$($m.Create)/$($item.id)"
    }

    Write-Host "PASS: Editor create" -ForegroundColor Green

    Expect GET $m.Read $editor $null 200 "Editor read"
    Expect PATCH $path $editor $m.Update 200 "Editor update"
    Expect DELETE $path $editor $null 403 "Editor delete blocked"

    Expect GET $m.Read $viewer $null 200 "Viewer read"
    Expect POST $m.Create $viewer $m.Body 403 "Viewer create blocked"
    Expect PATCH $path $viewer $m.Update 403 "Viewer update blocked"
    Expect DELETE $path $viewer $null 403 "Viewer delete blocked"

    Expect GET $m.Read $anonymous $null 200 "Public read"
    Expect POST $m.Create $anonymous $m.Body 401 "Anonymous create blocked"
    Expect PATCH $path $anonymous $m.Update 401 "Anonymous update blocked"
    Expect DELETE $path $anonymous $null 401 "Anonymous delete blocked"

    Expect GET $m.Read $admin $null 200 "Admin read"
    Expect PATCH $path $admin $m.Update 200 "Admin update"
    Expect DELETE $path $admin $null 200 "Admin delete"
}

Write-Host "PERMISSIONS TEST COMPLETED" -ForegroundColor Green

