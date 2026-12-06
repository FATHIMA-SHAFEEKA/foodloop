
$ErrorActionPreference = "Stop"

[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$repo = "FATHIMA-SHAFEEKA/foodloop"
$owner = "FATHIMA-SHAFEEKA"
$projectNumber = 1

# ==========================================
# GITHUB CLI HELPER
# ==========================================

function Invoke-Gh {
    param([string[]]$Arguments)

    $result = & gh @Arguments

    if ($LASTEXITCODE -ne 0) {
        throw "GitHub CLI command failed: $($Arguments -join ' ')"
    }

    return ($result -join "`n")
}

# ==========================================
# RETRIEVE PROJECT
# ==========================================

$projectJson = Invoke-Gh -Arguments @(
    "project", "view", "$projectNumber",
    "--owner", $owner,
    "--format", "json"
)

$project = ConvertFrom-Json -InputObject $projectJson
$projectId = $project.id

if (-not $projectId) {
    throw "Project ID not found."
}

# ==========================================
# RETRIEVE PROJECT FIELDS
# ==========================================

$fieldJson = Invoke-Gh -Arguments @(
    "project", "field-list", "$projectNumber",
    "--owner", $owner,
    "--limit", "100",
    "--format", "json"
)

$fieldData = ConvertFrom-Json -InputObject $fieldJson

$epicField = $fieldData.fields |
    Where-Object { $_.name -eq "Epic" }

$priorityField = $fieldData.fields |
    Where-Object { $_.name -eq "Priority" }

$pointsField = $fieldData.fields |
    Where-Object { $_.name -eq "Story Points" }

if (-not $epicField -or
    -not $priorityField -or
    -not $pointsField) {

    throw "Required project fields are missing."
}

# ==========================================
# RETRIEVE REPOSITORY ISSUES
# ==========================================

$issueJson = Invoke-Gh -Arguments @(
    "issue", "list",
    "--repo", $repo,
    "--state", "all",
    "--limit", "100",
    "--json", "number,title,body,url"
)

# Parse JSON separately to avoid nested arrays
$parsedIssues = ConvertFrom-Json -InputObject $issueJson
$issues = @($parsedIssues)

# ==========================================
# RETRIEVE PROJECT ITEMS
# ==========================================

$projectItemJson = Invoke-Gh -Arguments @(
    "project", "item-list", "$projectNumber",
    "--owner", $owner,
    "--limit", "100",
    "--format", "json"
)

$projectData = ConvertFrom-Json -InputObject $projectItemJson
$projectItems = @($projectData.items)

# ==========================================
# VALIDATE RETRIEVED DATA
# ==========================================

Write-Host ""
Write-Host "DATA RETRIEVAL" -ForegroundColor Cyan
Write-Host "Repository issues: $($issues.Count)"
Write-Host "Project items: $($projectItems.Count)"

if ($issues.Count -ne 48) {
    throw "Expected 48 repository issues."
}

if ($projectItems.Count -ne 48) {
    throw "Expected 48 project items."
}

# Verify each issue is an individual object
foreach ($issue in $issues) {
    if (@($issue.number).Count -ne 1) {
        throw "Invalid issue structure: nested array detected."
    }
}

Write-Host "Data structure validated." -ForegroundColor Green

# ==========================================
# BUILD CONFIGURATION PLAN
# ==========================================

$plan = @(
    foreach ($issue in $issues) {

        $storyMatch = [regex]::Match(
            [string]$issue.title,
            '^(US|TECH)-\d{3}\b'
        )

        if (-not $storyMatch.Success) {
            continue
        }

        $storyId = $storyMatch.Value

        # Manually created pilot issue
        if ($storyId -eq "TECH-001") {

            $epic = "EP07"
            $priority = "P1"
            $points = 3

        }
        else {

            $epicMatch = [regex]::Match(
                [string]$issue.body,
                '(?m)^- Epic: (EP\d{2})'
            )

            $priorityMatch = [regex]::Match(
                [string]$issue.body,
                '(?m)^- Project Priority: (P\d)'
            )

            $pointsMatch = [regex]::Match(
                [string]$issue.body,
                '(?m)^- Provisional Story Points: (\d+)'
            )

            if (-not $epicMatch.Success -or
                -not $priorityMatch.Success -or
                -not $pointsMatch.Success) {

                throw "Missing planning metadata for $storyId"
            }

            $epic = $epicMatch.Groups[1].Value
            $priority = $priorityMatch.Groups[1].Value
            $points = [int]$pointsMatch.Groups[1].Value
        }

        # Resolve project field options
        $epicOption = $epicField.options |
            Where-Object { $_.name -eq $epic }

        $priorityOption = $priorityField.options |
            Where-Object { $_.name -like "$priority *" }

        if (-not $epicOption -or -not $priorityOption) {
            throw "Invalid project option for $storyId"
        }

        if ($points -notin @(1,2,3,5,8,13)) {
            throw "Invalid story points for $storyId"
        }

        # Match by individual issue number and repository
        $issueNumber = [int]$issue.number

        $matchingItems = @(
            $projectItems | Where-Object {
                $_.content.type -eq "Issue" -and
                $_.content.number -eq $issueNumber -and
                $_.content.repository -eq $repo
            }
        )

        if ($matchingItems.Count -ne 1) {

            Write-Host "Story ID: $storyId"
            Write-Host "Issue number: $issueNumber"
            Write-Host "Matching items: $($matchingItems.Count)"

            throw "Project item matching failed."
        }

        $projectItem = $matchingItems[0]

        [PSCustomObject]@{
            StoryID = $storyId
            Issue = $issueNumber
            ItemID = $projectItem.id
            Epic = $epic
            EpicOptionID = $epicOption.id
            Priority = $priority
            PriorityOptionID = $priorityOption.id
            Points = $points
        }
    }
)

# ==========================================
# VALIDATE CONFIGURATION PLAN
# ==========================================

if ($plan.Count -ne 48) {
    throw "Expected 48 work items. Found $($plan.Count)."
}

$duplicates = $plan |
    Group-Object StoryID |
    Where-Object { $_.Count -gt 1 }

if ($duplicates) {
    throw "Duplicate story IDs detected."
}

$duplicateItems = $plan |
    Group-Object ItemID |
    Where-Object { $_.Count -gt 1 }

if ($duplicateItems) {
    throw "Duplicate project item IDs detected."
}

$expectedIDs = @(
    1..34 | ForEach-Object { "US-{0:D3}" -f $_ }
    1..14 | ForEach-Object { "TECH-{0:D3}" -f $_ }
)

$missingIDs = @(
    $expectedIDs | Where-Object { $_ -notin $plan.StoryID }
)

if ($missingIDs.Count -gt 0) {
    throw "Missing story IDs: $($missingIDs -join ', ')"
}

# ==========================================
# PREVIEW
# ==========================================

Write-Host ""
Write-Host "PROJECT FIELD CONFIGURATION" -ForegroundColor Cyan
Write-Host "==========================="

$plan |
    Sort-Object Issue |
    Select-Object Issue,StoryID,Epic,Priority,Points |
    Format-Table -AutoSize

Write-Host "Validated project items: $($plan.Count)"
Write-Host "Maximum field updates: $($plan.Count * 3)"
Write-Host ""

Write-Warning "This is a one-time project initialization script."
Write-Warning "Existing Epic, Priority and Story Points values may be overwritten."

$confirmation = Read-Host "Type TEST for one issue, APPLY for all issues, or Enter to exit"

if ($confirmation -cin @("TEST", "APPLY")) {
    $overwrite = Read-Host "Type OVERWRITE to confirm existing values may be replaced"

    if ($overwrite -cne "OVERWRITE") {
        Write-Host "Cancelled. No project fields changed."
        return
    }
}

if ($confirmation -ceq "TEST") {

    $selectedItems = @(
        $plan | Where-Object { $_.StoryID -eq "TECH-001" }
    )

}
elseif ($confirmation -ceq "APPLY") {

    $selectedItems = @($plan | Sort-Object Issue)

}
else {

    Write-Host "Preview completed. No fields changed."
    return
}

# ==========================================
# APPLY PROJECT FIELD VALUES
# ==========================================

foreach ($item in $selectedItems) {

    Write-Host ""
    Write-Host "Configuring $($item.StoryID)..." -ForegroundColor Cyan

    # Epic
    Invoke-Gh -Arguments @(
        "project", "item-edit",
        "--id", $item.ItemID,
        "--project-id", $projectId,
        "--field-id", $epicField.id,
        "--single-select-option-id", $item.EpicOptionID
    ) | Out-Null

    # Priority
    Invoke-Gh -Arguments @(
        "project", "item-edit",
        "--id", $item.ItemID,
        "--project-id", $projectId,
        "--field-id", $priorityField.id,
        "--single-select-option-id", $item.PriorityOptionID
    ) | Out-Null

    # Story points
    Invoke-Gh -Arguments @(
        "project", "item-edit",
        "--id", $item.ItemID,
        "--project-id", $projectId,
        "--field-id", $pointsField.id,
        "--number", "$($item.Points)"
    ) | Out-Null

    Write-Host "Configured $($item.StoryID)" -ForegroundColor Green

    Start-Sleep -Seconds 2
}

Write-Host ""
Write-Host "Project field configuration completed." -ForegroundColor Green
Write-Host "Configured items: $($selectedItems.Count)"
