
$ErrorActionPreference = "Stop"

# Configure UTF-8 encoding for GitHub CLI
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root "docs/07-user-stories.md"

if (-not (Test-Path $source)) {
    throw "User stories document not found: $source"
}

$content = Get-Content $source -Raw -Encoding UTF8

# Extract user stories and technical work items
$pattern = '(?ms)^###[ \t]+((?:US|TECH)-\d{3})[ \t]+[^\w\r\n]+[ \t]*([^\r\n]+)\r?\n(.*?)(?=^#{1,3}[ \t]|\z)'

$storyMatches = [regex]::Matches($content, $pattern)

Write-Host ""
Write-Host "Source file: $source"
Write-Host "Matched headings: $($storyMatches.Count)"

$backlog = @(
    foreach ($match in $storyMatches) {

        $id = $match.Groups[1].Value.Trim()
        $title = $match.Groups[2].Value.Trim()
        $body = $match.Groups[3].Value.Trim()

        $priorityMatch = [regex]::Match(
            $body,
            '\*\*Priority:\*\*[ \t]*([^\r\n]+)'
        )

        if (-not $priorityMatch.Success) {
            throw "Missing priority for $id"
        }

        $priority = $priorityMatch.Groups[1].Value.Trim()

        $projectPriority = switch -Wildcard ($priority) {
            "Must Have*"   { "P1" }
            "Should Have*" { "P2" }
            "Could Have*"  { "P3" }
            default { throw "Unknown priority for $id" }
        }

        [PSCustomObject]@{
            ID = $id
            Title = $title
            RequirementPriority = $priority
            ProjectPriority = $projectPriority
            Body = $body
        }
    }
)

$stories = @(
    $backlog | Where-Object { $_.ID -like "US-*" }
)

$technical = @(
    $backlog | Where-Object { $_.ID -like "TECH-*" }
)

Write-Host ""
Write-Host "FOODLOOP BACKLOG PREVIEW" -ForegroundColor Cyan
Write-Host "========================"

$backlog |
    Select-Object ID, Title, ProjectPriority |
    Format-Table -AutoSize

Write-Host "User stories: $($stories.Count)"
Write-Host "Technical work items: $($technical.Count)"
Write-Host "Total work items: $($backlog.Count)"

# Check duplicate IDs
$duplicates = $backlog |
    Group-Object ID |
    Where-Object { $_.Count -gt 1 }

if ($duplicates) {
    throw "Duplicate story IDs detected."
}

# Check missing IDs
$expectedIDs = @(
    1..34 | ForEach-Object { "US-{0:D3}" -f $_ }
    1..14 | ForEach-Object { "TECH-{0:D3}" -f $_ }
)

$missingIDs = @(
    $expectedIDs | Where-Object { $_ -notin $backlog.ID }
)

if ($missingIDs.Count -gt 0) {
    Write-Host ""
    Write-Host "Missing IDs:" -ForegroundColor Red
    $missingIDs | ForEach-Object { Write-Host $_ }
}

if ($stories.Count -ne 34 -or $technical.Count -ne 14 -or $missingIDs.Count -gt 0) {
    throw "Backlog validation failed. Check the diagnostic output above."
}

Write-Host ""
Write-Host "Validation successful." -ForegroundColor Green


# ==========================================
# FOODLOOP BACKLOG CONFIGURATION
# ==========================================

$repo = "FATHIMA-SHAFEEKA/foodloop"

# Retrieve actual milestone names from GitHub
$milestoneData = gh api "repos/$repo/milestones" --paginate

if ($LASTEXITCODE -ne 0) {
    throw "Unable to retrieve milestones."
}

$milestones = $milestoneData | ConvertFrom-Json

$plan = @(
    foreach ($item in $backlog) {

        $number = [int]($item.ID.Split("-")[1])
        $labels = @()

        if ($item.ID -like "US-*") {

            $labels += "feature", "user-story"

            if ($number -le 8) {
                $epic = "EP01"
                $milestone = "M1"
                $labels += "frontend", "backend"

                if ($number -ne 1) {
                    $labels += "security"
                }
            }
            elseif ($number -le 14) {
                $epic = "EP02"
                $milestone = "M2"
                $labels += "frontend", "backend"
            }
            elseif ($number -le 21) {
                $epic = "EP03"
                $milestone = "M2"
                $labels += "frontend", "backend"
            }
            elseif ($number -le 27) {
                $epic = "EP04"
                $milestone = "M3"
                $labels += "backend", "database"

                if ($number -notin @(25,26)) {
                    $labels += "frontend"
                }
            }
            elseif ($number -le 31) {
                $epic = "EP05"
                $milestone = "M4"
                $labels += "backend", "security"

                if ($number -ne 31) {
                    $labels += "frontend"
                }
            }
            else {
                $epic = "EP06"
                $milestone = "M5"
                $labels += "frontend", "backend"
            }

            if ($item.ProjectPriority -eq "P2") {
                $milestone = "M5"
            }

            $points = 3

            if ($number -in @(2,3,10,12,13,24,29,30,31,32,34)) {
                $points = 5
            }

            if ($number -in @(22,25,26)) {
                $points = 8
            }

            if ($number -in @(1,4,17)) {
                $points = 2
            }

        }
        else {

            $labels += "technical-task"

            switch ($number) {
                1 {
                    $epic = "EP07"
                    $milestone = "M0"
                    $labels += "chore","frontend","backend"
                    $points = 3
                }
                2 {
                    $epic = "EP07"
                    $milestone = "M0"
                    $labels += "architecture"
                    $points = 5
                }
                3 {
                    $epic = "EP07"
                    $milestone = "M0"
                    $labels += "database","backend"
                    $points = 5
                }
                4 {
                    $epic = "EP07"
                    $milestone = "M0"
                    $labels += "frontend"
                    $points = 5
                }
                5 {
                    $epic = "EP07"
                    $milestone = "M0"
                    $labels += "backend","api"
                    $points = 5
                }
                6 {
                    $epic = "EP08"
                    $milestone = "M1"
                    $labels += "security","backend"
                    $points = 5
                }
                7 {
                    $epic = "EP08"
                    $milestone = "M3"
                    $labels += "database","backend","testing"
                    $points = 8
                }
                8 {
                    $epic = "EP08"
                    $milestone = "M6"
                    $labels += "testing"
                    $points = 8
                }
                9 {
                    $epic = "EP08"
                    $milestone = "M6"
                    $labels += "accessibility","frontend","testing"
                    $points = 5
                }
                10 {
                    $epic = "EP08"
                    $milestone = "M6"
                    $labels += "security","testing"
                    $points = 5
                }
                11 {
                    $epic = "EP09"
                    $milestone = "M6"
                    $labels += "devops"
                    $points = 5
                }
                12 {
                    $epic = "EP09"
                    $milestone = "M6"
                    $labels += "devops","testing"
                    $points = 5
                }
                13 {
                    $epic = "EP09"
                    $milestone = "M7"
                    $labels += "documentation"
                    $points = 3
                }
                14 {
                    $epic = "EP09"
                    $milestone = "M7"
                    $labels += "documentation"
                    $points = 3
                }
                default {
                    throw "Unknown technical item: $number"
                }
            }
        }

        if ($item.ProjectPriority -eq "P1") {
            $labels += "mvp"
        }
        else {
            $labels += "post-mvp"
        }

        $target = @(
            $milestones |
            Where-Object { $_.title -like "$milestone *" }
        )

        if ($target.Count -ne 1) {
            throw "Invalid milestone mapping: $milestone"
        }

        [PSCustomObject]@{
            ID = $item.ID
            Title = "$($item.ID) - $($item.Title)"
            Body = $item.Body
            Epic = $epic
            Priority = $item.ProjectPriority
            Points = $points
            Milestone = $target[0].title
            Labels = ($labels | Select-Object -Unique) -join ","
        }
    }
)

# Validate repository labels
$labelJson = gh label list --repo $repo --limit 100 --json name

if ($LASTEXITCODE -ne 0) {
    throw "Unable to retrieve repository labels."
}

$availableLabels = @(
    ($labelJson | ConvertFrom-Json).name
)

foreach ($item in $plan) {
    foreach ($label in $item.Labels.Split(",")) {
        if ($label -notin $availableLabels) {
            throw "Missing repository label: $label"
        }
    }
}

# Retrieve existing issues to prevent duplicates
$existingJson = gh issue list --repo $repo --state all --limit 1000 --json number,title,url

if ($LASTEXITCODE -ne 0) {
    throw "Unable to retrieve existing issues."
}

$parsedExisting = ConvertFrom-Json -InputObject ($existingJson -join "`n")
$existing = @($parsedExisting)

$pending = @(
    foreach ($item in $plan) {

        $found = @(
            $existing | Where-Object {
                $_.title -match (
                    "^" + [regex]::Escape($item.ID) + "\b"
                )
            }
        )

        if ($found.Count -gt 1) {
            throw "Duplicate GitHub issues for $($item.ID)"
        }

        if ($found.Count -eq 0) {
            $item
        }
    }
)

Write-Host ""
Write-Host "FINAL BACKLOG PLAN" -ForegroundColor Cyan

$plan |
    Select-Object ID,Epic,Priority,Points,Milestone |
    Format-Table -AutoSize

Write-Host "Total planned: $($plan.Count)"
Write-Host "Already created: $($plan.Count - $pending.Count)"
Write-Host "Pending creation: $($pending.Count)"

# Require explicit approval before creating issues
$confirmation = Read-Host "Type CREATE to create missing issues, or press Enter to exit"

if ($confirmation -cne "CREATE") {
    Write-Host "Preview completed. No issues created."
    return
}

# Create missing issues
foreach ($item in $pending) {

    Write-Host "Creating $($item.ID)..." -ForegroundColor Cyan

    $issueBody = @"
$($item.Body)

## Planning Metadata

- Story ID: $($item.ID)
- Epic: $($item.Epic)
- Project Priority: $($item.Priority)
- Provisional Story Points: $($item.Points)
- Source: docs/07-user-stories.md

## Definition of Done

- [ ] Acceptance criteria satisfied.
- [ ] Applicable security and business rules verified.
- [ ] Required tests implemented and passing.
- [ ] Code reviewed and documentation updated.
- [ ] Changes committed and merged.
"@

    $tempFile = [System.IO.Path]::GetTempFileName()

    try {
        [System.IO.File]::WriteAllText(
            $tempFile,
            $issueBody,
            [System.Text.UTF8Encoding]::new($false)
        )

        $ghArgs = @(
            "issue", "create",
            "--repo", $repo,
            "--title", $item.Title,
            "--body-file", $tempFile,
            "--label", $item.Labels,
            "--milestone", $item.Milestone
        )

        $result = & gh @ghArgs

        if ($LASTEXITCODE -ne 0) {
            throw "Issue creation failed for $($item.ID)"
        }

        Write-Host $result -ForegroundColor Green

        Start-Sleep -Seconds 2
    }
    finally {
        Remove-Item $tempFile -ErrorAction SilentlyContinue
    }
}

Write-Host ""
Write-Host "Issue creation completed." -ForegroundColor Green
Write-Host "Verify the repository and project board."
