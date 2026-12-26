# PartLoop submission package

## Application captures

| View | Capture |
| --- | --- |
| Workbench landing hero | [Homepage](screenshots/01-home.png) |
| Scroll-linked hardware story | [Exploded laptop](screenshots/01a-hardware.png) |
| Catalogue search | [Device directory](screenshots/02-device-directory.png) |
| Device identification | [ThinkPad T480](screenshots/03-device-details.png) |
| Guided diagnosis | [SecondLife assessment](screenshots/04-assessment.png) |
| Saved recommendation | [SecondLife result](screenshots/06-secondlife-results.png) |
| Donor and recipient registry | [Recovery Lab inventory](screenshots/07-inventory.png) |
| Compatibility evidence | [Relationship and passport](screenshots/08-compatibility.png) |
| Baseline and optimizer | [₹400 comparison](screenshots/09-optimizer.png) |
| Saved snapshot | [Recovery report](screenshots/12-report.png) |
| Mobile evidence | [Compatibility inspector](screenshots/14a-mobile-compatibility.png) |
| Mobile safety screening | [Saved safety result](screenshots/15-mobile-safety.png) |

## Synthetic recovery dataset

The bundled fixture contains six potential recipients, five donors and one asset on hold. Identity labels, inventory conditions, test records and transfer costs are synthetic. Source links are used for the reviewed ThinkPad T480 model and eligible part rules. Asset photos and the component layout illustrate the hardware.

| Fresh database simulation | Greedy proposals | PartLoop proposals | PartLoop expenditure |
| --- | --- | --- | --- |
| ₹400, all 12 demo assets | 1 | 2 | ₹400 |
| ₹180, all 12 demo assets | 1 | 1 | ₹180 |
| ₹400, donor DEMO-07 archived | 1 | 1 | ₹220 |

The ₹400 run proposes a ₹180 keyboard transfer from DEMO-07 to DEMO-02 and a ₹220 battery transfer from DEMO-08 to DEMO-03. The greedy baseline spends the same ₹400 on DEMO-01. Results describe proposed plans in this fixture. No real repair or waste reduction was measured.

## Scope and limitations

- The reviewed catalogue covers Lenovo ThinkPad T480 machine types 20L5 and 20L6. Automatic allocation is limited to supported exact FRU matches with the required condition, safety and test evidence.
- SecondLife recommendations use reported observations and estimates. Original manufacturer documentation and technician inspection remain important where evidence is unavailable or safety screening stops the workflow.
- Voice controls depend on browser speech availability and microphone consent. Core functionality is available on screen. Physical microphone and speaker behavior has not been validated.
- The verified release runs as a trusted local workspace. A multi-user public service would need account and inventory isolation.

## Submission details

[Devpost draft](DEVPOST_DRAFT.md) · [Demo narration and sequence](DEMO_SCRIPT.md)

PartLoop is a solo entry. The recommended track is **Healthcare & Environmental**. GenHacks requires a public code link, an embeddable YouTube or Vimeo demo of up to three minutes, one track, and every team member on the project. The official deadline is December 26 at 5:00 p.m. EST, which is December 27 at 3:30 a.m. IST. The working deadline remains midnight IST at the end of December 26. [GenHacks submission instructions](https://genhacks-open.devpost.com/) · [Official rules](https://genhacks-open.devpost.com/rules)

## Submission checklist

- [x] Solo entry and suggested track documented.
- [x] Project description, technologies and synthetic data disclosures drafted.
- [x] Working application verified on localhost using production services.
- [x] Live application captures and a 2:50 captioned MP4 prepared.
- [ ] Publish the frozen release to the existing public repository.
- [ ] Upload the video with embedding enabled and add its URL to the entry.
- [ ] Add a public deployment link if an authorized deployment is available.
- [ ] Confirm the track, enter the draft, and submit on Devpost.

The captioned MP4 is in the workspace at `verification/PartLoop-GenHacks-Enhanced.mp4`. The earlier public repository remains available. [PartLoop on GitHub](https://github.com/Atharva486dherange/partloop_)
