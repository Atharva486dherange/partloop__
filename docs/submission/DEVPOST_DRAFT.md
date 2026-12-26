# PartLoop

**Find a repair path for one laptop. Recover more across a whole inventory.**

## Inspiration

A laptop with a failed screen, battery or keyboard can still contain working components. Repairing one device starts with identifying the exact model and issue. Across a whole inventory, the harder question is where each working part will do the most good.

## What it does

PartLoop has two connected workspaces. SecondLife helps someone identify a supported laptop, record symptoms, screen for safety concerns and save a recommendation. Recovery Lab lets a repair team record donors and recipients, inspect component passports, and compare proposed transfers under a budget. Every plan preserves its original inputs and evidence for review.

The public landing page includes an interactive hardware teardown and a synthetic comparison computed by the same solver. Device search and both workspaces are connected to the running application.

## How I built it

The Next.js and TypeScript frontend connects to FastAPI. Python rules evaluate assessments and compatibility. SQLite, SQLAlchemy and Alembic persist records. React Flow displays the relationships, and OR-Tools CP-SAT solves the allocation problem alongside a deterministic greedy baseline. Lucide supplies interface icons. Browser speech APIs provide optional voice controls. Lenovo and iFixit documentation support reviewed device information, and iFixit was an information-architecture reference. OpenAI Codex assisted with development, and OpenAI image generation produced the illustrative hardware imagery.

## Challenges

A compatible part still needs usable condition and test evidence before it belongs in an automatic plan. PartLoop keeps those checks visible and applies the same eligibility rules to both allocation strategies. The interface also needed to make asset decisions and proposed transfers readable without requiring a user to inspect raw optimizer data.

## What I’m proud of

In an actual run of the 12-device synthetic demo, greedy allocation proposed one restoration and PartLoop proposed two at the same ₹400 estimated expenditure. The app also recalculates after a budget change or donor removal and preserves the original plan for inspection. The mobile workflow can save a safety stop and withhold donor handover when the assessment includes a hazard.

## What I learned

A comparison is only meaningful when both strategies use the same constraints. Saving the input snapshot alongside the plan makes the outcome easier to explain and reproduce as the inventory changes.

## What’s next

Expand the reviewed model catalogue, pilot the workflow with a repair team and measure whether the proposed plans lead to completed repairs and observable component reuse.

**Technology tags** Next.js, TypeScript, React, Python, FastAPI, SQLite, SQLAlchemy, Alembic, React Flow, OR-Tools

## Submission fields

- **Track** Healthcare & Environmental.
- **Team** Solo.
- **Code** [PartLoop public repository](https://github.com/Atharva486dherange/partloop_). Update it with the frozen release before submission.
- **Demo video** Add the embeddable YouTube or Vimeo URL after uploading the prepared 2:50 MP4.
- **Deployment** Add a live URL if publicly hosted.
- **Screenshots** Use the [verified application captures](README.md#application-captures).
