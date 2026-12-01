param(
    [string]$Container = "qaryati-student4-test",
    [string]$Database = "qaryati_db",
    [string]$DatabaseUser = "qaryati"
)

$ErrorActionPreference = "Stop"

function Query($sql) {
    $result = $sql | docker exec -i $Container psql `
        -U $DatabaseUser `
        -d $Database `
        -v ON_ERROR_STOP=1 `
        -t -A

    if ($LASTEXITCODE -ne 0) {
        throw "Database query failed"
    }

    return ($result -join "").Trim()
}

function Expect-Audit($entity, $action) {
    $sql = @"
SELECT COUNT(*) FROM "AuditLog"
WHERE LOWER("entityType") = LOWER('$entity')
AND action::text = '$action';
"@

    $count = [int](Query $sql)

    if ($count -lt 1) {
        throw "FAIL: $entity $action audit missing"
    }

    Write-Host "PASS: $entity $action audit ($count records)" `
        -ForegroundColor Green
}

$modules = @(
    "AgricultureItem",
    "EconomicActivity",
    "Facility",
    "VillageGeography"
)

foreach ($module in $modules) {
    Write-Host "=== $module Audit ===" -ForegroundColor Cyan

    Expect-Audit $module "CREATE"
    Expect-Audit $module "UPDATE"

    if ($module -ne "VillageGeography") {
        Expect-Audit $module "ARCHIVE"
    }
}

Write-Host "AUDIT TEST COMPLETED" -ForegroundColor Green