# Product specification

PartLoop supports decisions about used electronics in two workspaces.

| Workspace | Input | Intended output |
| --- | --- | --- |
| SecondLife | One device, model, symptoms, condition and proposed costs | Guided assessment, component exploration and an explainable repair, replacement, inspection, recovery or recycling recommendation |
| Recovery Lab | Devices, components, evidence and budget | Donor inventory, reviewed compatibility decisions and feasible transfer planning |
| Voice Copilot | Opt-in browser speech or typed command and the active workflow | Hands-free navigation and review of documented workflow state |

## Implemented

SecondLife supports the Lenovo ThinkPad T480 with sourced component specifications and schematic exploration. The six-stage process screens for safety, gathers observations and test evidence, compares user estimates, and persists the results. An explicitly confirmed cleared assessment can register a donor in the local Recovery Lab inventory. The shared copilot selects the supported device and symptoms, reads questions or recommendations and moves between steps. Recovery Lab registers assets and part passports, evaluates verified FRU relationships, compares CP-SAT and greedy plans, and records transfers only after explicit confirmation. Manual controls remain available.

## Planned

Additional devices require source review. Expand compatibility only after reviewing new exact part and configuration evidence. Environmental comparisons will disclose source, scope and uncertainty if quantitative estimates are introduced. Keep actual compatibility, user observations and assumptions distinguishable in each workspace.
