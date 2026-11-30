param(
    [Parameter(Mandatory=$true)]
    [string]$VillageId,

    [string]$BaseUrl = "http://localhost:3001/api/v1"
)

$ErrorActionPreference = "Stop"

$routes = @(
    "/geography/villages/$VillageId",
    "/agriculture/villages/$VillageId/crops",
    "/economy/villages/$VillageId/activities",
    "/facilities/villages/$VillageId"
)

foreach ($route in $routes) {
    $response = Invoke-WebRequest `
        -Uri "$BaseUrl$route" `
        -Method Get `
        -UseBasicParsing

    if ($response.StatusCode -ne 200) {
        throw "Unexpected status: $route"
    }

    Write-Host "PASS: GET $route (200)" -ForegroundColor Green
}

$search = Invoke-RestMethod `
    -Uri "$BaseUrl/geography/search?name=Jayyus"

if ($search.matchingSettlements -lt 1) {
    throw "No matching settlements returned"
}

Write-Host "PASS: External geography search" -ForegroundColor Green

$routes = @(
    "/geography",
    "/agriculture/crops",
    "/economy/activities",
    "/facilities"
)

foreach ($route in $routes) {
    try {
        Invoke-RestMethod `
            -Uri "$BaseUrl$route" `
            -Method Post `
            -ContentType "application/json" `
            -Body "{}" | Out-Null

        throw "Unauthorized request accepted"
    }
    catch {
        if ($_.Exception.Response -and
            [int]$_.Exception.Response.StatusCode -eq 401) {
            Write-Host "PASS: Anonymous POST $route blocked (401)" -ForegroundColor Green
        }
        else {
            throw
        }
    }
}

Write-Host "SMOKE TEST COMPLETED" -ForegroundColor Green
