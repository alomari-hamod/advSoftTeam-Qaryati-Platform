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

function Assert($condition, $message) {
    if (-not $condition) {
        throw "FAIL: $message"
    }

    Write-Host "PASS: $message" -ForegroundColor Green
}

$suffix = [guid]::NewGuid().ToString().Substring(0,8)

$village = Api POST "/villages" @{
    nameAr = "CRUD Test $suffix"
    nameEn = "CRUD Test $suffix"
    governorate = "Nablus"
}

$vid = $village.id
Assert ($null -ne $vid) "Test village created"

Write-Host "=== Geography ===" -ForegroundColor Cyan

$geo = Api POST "/geography" @{
    villageId = $vid
    latitude = 32.2
    longitude = 35.03
    elevation = 520
    areaKm2 = 12.45
}

Assert ($geo.villageId -eq $vid) "Geography create"

$geo = Api GET "/geography/villages/$vid"
Assert ($geo.elevation -eq 520) "Geography read"

$geo = Api PATCH "/geography/villages/$vid" @{
    elevation = 560
}

Assert ($geo.elevation -eq 560) "Geography update"

$result = Api DELETE "/geography/villages/$vid"
Assert ($result.deleted -eq $true) "Geography delete"

$modules = @(
    @{
        Name = "Agriculture"
        Create = "/agriculture/crops"
        Read = "/agriculture/villages/$vid/crops"
        Body = @{
            villageId = $vid
            name = "Test Olives"
            description = "Initial crop"
        }
    },
    @{
        Name = "Economy"
        Create = "/economy/activities"
        Read = "/economy/villages/$vid/activities"
        Body = @{
            villageId = $vid
            name = "Test Industry"
            type = "industry"
        }
    },
    @{
        Name = "Facilities"
        Create = "/facilities"
        Read = "/facilities/villages/$vid"
        Body = @{
            villageId = $vid
            name = "Test School"
            type = "school"
        }
    }
)

foreach ($m in $modules) {
    Write-Host "=== $($m.Name) ===" -ForegroundColor Cyan

    $item = Api POST $m.Create $m.Body
    $id = $item.id

    Assert ($null -ne $id) "$($m.Name) create"

    $items = @(Api GET $m.Read)

    Assert ($items.id -contains $id) "$($m.Name) read"

    $updated = Api PATCH "$($m.Create)/$id" @{
        description = "Updated test record"
    }

    Assert ($updated.description -eq "Updated test record") "$($m.Name) update"

    $result = Api DELETE "$($m.Create)/$id"

    Assert ($result.deleted -eq $true) "$($m.Name) delete"

    $remaining = @(Api GET $m.Read)

    Assert ($remaining.id -notcontains $id) "$($m.Name) removed from active list"
}

Write-Host "CRUD TEST COMPLETED" -ForegroundColor Green
