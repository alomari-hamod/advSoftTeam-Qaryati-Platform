param(
    [Parameter(Mandatory = $true)]
    [ValidateSet("Before", "After")]
    [string]$Phase,

    [Parameter(Mandatory = $true)]
    [string]$VillageId,

    [string]$BaseUrl = "http://localhost:3001/api/v1",

    [string]$Container = "qaryati-student4-test",
    [string]$Database = "qaryati_db",
    [string]$DatabaseUser = "qaryati",

    [string]$SnapshotPath = (
        Join-Path $env:TEMP "student4-persistence.json"
    )
)

$ErrorActionPreference = "Stop"

function Get-AuditCount {
    $sql = 'SELECT COUNT(*) FROM "AuditLog";'

    $result = $sql | docker exec -i $Container psql `
        -U $DatabaseUser `
        -d $Database `
        -v ON_ERROR_STOP=1 `
        -t -A

    if ($LASTEXITCODE -ne 0) {
        throw "Audit database query failed"
    }

    return [int](($result -join "").Trim())
}

function Get-Snapshot {
    $geo = Invoke-RestMethod `
        -Uri "$BaseUrl/geography/villages/$VillageId"

    $crops = Invoke-RestMethod `
        -Uri "$BaseUrl/agriculture/villages/$VillageId/crops"

    $activities = Invoke-RestMethod `
        -Uri "$BaseUrl/economy/villages/$VillageId/activities"

    $facilities = Invoke-RestMethod `
        -Uri "$BaseUrl/facilities/villages/$VillageId"

    return [ordered]@{
        VillageId = $VillageId
        Geography = $geo
        Agriculture = @($crops | Sort-Object id)
        Economy = @($activities | Sort-Object id)
        Facilities = @($facilities | Sort-Object id)
        AuditCount = Get-AuditCount
    }
}

$current = Get-Snapshot

if ($Phase -eq "Before") {

    foreach ($module in @(
        "Geography",
        "Agriculture",
        "Economy",
        "Facilities"
    )) {
        if (@($current[$module]).Count -eq 0 -or
            $null -eq $current[$module]) {
            throw "No test data found for $module"
        }
    }

    $current | ConvertTo-Json -Depth 50 |
        Set-Content -Path $SnapshotPath -Encoding UTF8

    Write-Host "BEFORE RESTART SNAPSHOT SAVED" `
        -ForegroundColor Green

    Write-Host "Snapshot: $SnapshotPath"
    Write-Host "Restart the API server before running After."

    exit 0
}

if (-not (Test-Path $SnapshotPath)) {
    throw "Snapshot missing. Run Before phase first."
}

$previous = Get-Content $SnapshotPath -Raw |
    ConvertFrom-Json

if ($previous.VillageId -ne $VillageId) {
    throw "Village ID does not match saved snapshot"
}

$checks = @(
    "Geography",
    "Agriculture",
    "Economy",
    "Facilities",
    "AuditCount"
)

foreach ($check in $checks) {

    $before = ConvertTo-Json `
        -InputObject ($previous.$check) `
        -Depth 50 -Compress

    $after = ConvertTo-Json `
        -InputObject ($current[$check]) `
        -Depth 50 -Compress

    if ($before -cne $after) {
        throw "FAIL: $check changed after restart"
    }

    Write-Host "PASS: $check persisted after restart" `
        -ForegroundColor Green
}

Write-Host "PERSISTENCE TEST COMPLETED - 5 PASS" `
    -ForegroundColor Green