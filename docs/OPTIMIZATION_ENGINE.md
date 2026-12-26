# Recovery optimization engine

## Evidence and eligible inventory

Recovery Lab models one position per component category per asset. A position is required when the operator marks it so. A recipient must be cleared, marked as a recipient, currently nonfunctioning, and have at least one failed or missing required position. All other recorded required positions need independent working test records before that device can be a restoration candidate. A donor and recipient are distinct roles, which rules out chained or circular transfers. A donor must be cleared and its selected physical passport must be working with an independent test record. Imported SecondLife observations remain user-reported and require new review.

Matching laptop names cannot establish compatibility. Both endpoints need known machine type, a reviewed exact FRU, documented matching profile and operator-recorded identity evidence for the FRU. This phase verifies exact pairs only. Unsupported pairs remain unknown. Documented position conflicts are incompatible.

| Exact FRU | Required profile | Evidence |
| --- | --- | --- |
| 01HX431 | German QWERTZ backlit keyboard | [iFixit OEM FRU listing](https://www.ifixit.com/products/01hx431-lenovo-keyboard-for-thinkpad-t480-notebook) |
| 01AV421 | Internal battery | [iFixit T480 internal battery reference](https://www.ifixit.com/Guide/Lenovo+ThinkPad+T480+Internal+Battery+Replacement/139942) |
| 01AV423 | External battery | [iFixit T480 external battery reference](https://www.ifixit.com/Guide/Lenovo+ThinkPad+T480+External+Battery+Replacement/139938) |

The rule set also uses [Lenovo platform specifications](https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_T480/ThinkPad_T480_Spec.PDF) and [Lenovo machine-type and service documentation](https://support.lenovo.com/us/en/solutions/ht510663). Rule sources were reviewed on 2026-12-25. Independent tests and label checks are operator attestations and can be audited via the recorded evidence. Phase 3 does not certify operator-supplied evidence independently.

## CP-SAT formulation

- A binary transfer variable represents one eligible physical donor passport to one required destination position. A binary restoration variable represents each eligible recipient device.
- For each required failed or missing position, the sum of its possible transfers equals that device's restoration variable. This enforces all-or-nothing restoration and prevents a partial plan from using inventory or budget.
- Each donor passport can be used at most once. The sum of all selected position estimates in minor currency units is bounded by the budget. Confirming a transfer moves the passport, archives the replaced position, and records loss of function if a working donor gave up a required part.
- Optimize lexicographically, fixing each proven optimum before proceeding. Maximize proposed restorations, minimize spend, minimize transfers, minimize working donors affected, then minimize a stable sum of edge ranks. CP-SAT runs with one worker and a fixed seed. The last stage gives a reproducible preference for a given snapshot.
- The solve deadline is three seconds. Report whether objective stages were proven and the first-stage bound. If the deadline expires, preserve the best validated incumbent or deterministic greedy plan. Model failures surface as errors. A zero-restoration plan is feasible when there is no complete eligible assignment. There are no minimum-restoration constraints.
- Greedy visits recipients in snapshot order, which is asset tag order for workspace inventory. It assigns the least-cost available eligible part per required position and commits the batch only if all positions can be filled within the remaining budget. Both methods use the same graph, scope, safety rule and unit costs.

## Verified scenario results

| Scenario | Greedy | CP-SAT |
| --- | --- | --- |
| Twelve-device synthetic demo, INR 400 | 1 restoration, 2 transfers, INR 400 | 2 restorations, 2 transfers, INR 400 |
| Two recipients compete for one keyboard, INR 180 | 1 restoration | 1 restoration |
| Same competition with INR 179.99 | 0 restorations | 0 restorations |
| Unknown FRU, unsafe or untested stock | 0 restorations | 0 restorations |
| Recipient needs two parts with only one eligible part available | 0 restorations | 0 restorations |

## Operational limits

The UI uses INR per position and an INR planning budget. Estimates are fixed per position, independent of which eligible donor provides it. The workspace is local and supports up to 60 active assets per scenario. Budget comparisons exclude shipping, salvage value and environmental impact. Actual repair scope, safety screening and physical completion remain operator responsibilities. Reports distinguish proposed outcomes and recorded completion. Source and recipient roles must be chosen explicitly, and a recipient cannot then donate in the same run.
