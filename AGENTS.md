# Tanmay’s Archipelago · Codex instructions

Build an original, playable Konkan harbour portfolio for Tanmay Ubhare. Visitors may pilot a motorboat or read the same work immediately in accessible HTML. Keep the first crossing memorable and the work easy to find.

## Primary experience for all stages

The primary website must become a fullscreen, real-time, interactive Three.js world inspired by Bruno Simon’s portfolio. Keep the design and assets original. All boats, islands, buildings, vegetation, the ocean and other environmental objects must exist in actual 3D world space.

The existing 2D illustrated website may remain as the Quick Portfolio fallback or loading screen. Preserve immediate access to the accessible HTML portfolio. Never substitute SVG illustrations, CSS animations, pre-rendered backgrounds or 2.5D parallax for the primary 3D experience. Check future 3D stages against the live scene.

## Start or resume

1. Read docs/NEXT.md and check working-tree status, including untracked files. Respect existing project instructions and user edits. In an empty folder record that Git is absent. Never reset, stash, delete or replace unrelated work.
2. Read just the active card in docs/STAGES.md, then the files named in its **Read** line under docs/. Use only relevant sections and source files. Skip old chats, whole repo dumps, full logs and unrelated specs. The stage defines scope. Specifications define behaviour. Later features can wait.
3. Before edits set the checkpoint to IN_PROGRESS with stage, step, touched paths and next action. Implement one stage per session. If large, split into A for smallest working change, B for integration, C for checks. Checkpoint after each substep and before expensive commands.
4. Run the narrowest meaningful test. Build after dependency changes and stages 03, 08, 15, 19, 24, 30 and 35. If graphics are available inspect the relevant view. Label unavailable checks UNTESTED. On failure retain the stage, record the reproduction and fix within scope.
5. Append one line to docs/BUILD-LOG.md with stage, change, test result, gap and next action. Keep docs/NEXT.md under 180 words. Advance only after acceptance, or record a deferred external check and proceed with independent work. Preserve unresolved release blockers. Repeat 23 per eligible project. Stop at 35 unless optional work was requested.
6. Report stage, result, checks and next action in 80 words or fewer. Never claim a test you did not run. No deployment or remote pushes without explicit authorization.

## Extract a card from the repository root

PowerShell on Windows

```powershell
$id = ((Select-String -Path docs/NEXT.md -Pattern '^Stage: [0-9]{2}$').Line -split ' ')[1]
$show = $false
foreach ($line in Get-Content docs/STAGES.md -Encoding UTF8) {
    if ($line -match '^#{2,3} ') { $show = $line -match "^### Stage $id " }
    if ($show) { Write-Output $line }
}
```

Bash

```bash
id=$(awk '/^Stage: / {print $2; exit}' docs/NEXT.md | tr -d '\r')
awk -v id="$id" '/^## / || /^### / {p=index($0,"### Stage " id " ")==1} p' docs/STAGES.md
```

## If interrupted

Reconcile the checkpoint against the latest log line, staged and unstaged changes and relevant untracked files. Verify the last completed action before repeating it. If NEXT.md is missing, reconstruct it from these sources. Save the first incomplete action immediately. On a low budget complete one substep only and mark PARTIAL.

## Boundaries

Preserve the existing framework and lockfile. For a fresh app use Vite, strict TypeScript, Three.js, WebGL2, GLSL and semantic HTML/CSS. Keep the 3D entry lazy. One animation loop owns simulation and rendering. Use only original or permitted assets. Keep drafts, credentials and source documents out of the public build. Never edit featured projects. Keep this guide and docs outside the public assets directory.
