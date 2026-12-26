# SecondLife assessment rules

The six stages are device, symptoms, safety, component observations, economics and review. A positive safety answer sends the user to a safety result. A pending safety screen cannot proceed to economics or evaluation. A cleared screen means the user reported no listed warning signs.

Symptoms and targeted observations identify possible components. Component condition defaults to `UNTESTED`. A user can record working, degraded or failed only with a description of the independent test. The app labels test evidence as user-reported. Catalogue verification concerns documentation. Transfer compatibility remains `UNKNOWN`.

## Recommendation order

1. A flagged hazard recommends professional inspection and suppresses component findings, economics, repair links and donor handover.
2. A recovery or recycling goal recommends the corresponding next action after the normal assessment is completed.
3. Without an independently tested degraded or failed component, the repair path recommends professional inspection.
4. For a reported tested fault, compare repair and replacement quotes. At or below the configured share of replacement cost, suggest considering repair. Above it, suggest considering replacement.

The repair threshold defaults to 80% and can be set to 1–100 using `PARTLOOP_REPAIR_MAX_PERCENT`. This is an editable product rule. User-provided repair cost, replacement cost and useful-life estimates are the inputs. Upfront savings are replacement minus repair. Repair cost per added month is rounded to the nearest minor currency unit, with halves rounded up. INR, USD, EUR and GBP use two decimal positions. Environmental impact remains qualitative in this phase.

## Persistence and handover

Results URLs contain an assessment identifier and reload the saved result. A saved assessment can be revised until donor registration. The browser saves on the final results action and the API also supports drafts. Donor handover requires explicit confirmation, then captures the catalogue identifiers, evidence status, physical condition and test evidence. One donor can exist per assessment. A registered assessment is locked against edits so its donor snapshot remains traceable.
