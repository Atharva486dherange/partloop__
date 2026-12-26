export const secondLife = {
  name: "SecondLife",
  base: "/secondlife",
  description: "Assess a laptop, review its components and decide what to do next.",
  steps: [
    { slug: "assessment", title: "Assessment", description: "Identify the device and record its symptoms.", empty: "Device identification and symptom intake will open when the verified catalogue is available." },
    { slug: "results", title: "Results", description: "Review assessment findings and next steps.", empty: "Complete a device assessment to see evidence-backed findings here." },
  ],
};

export const recovery = {
  name: "Recovery Lab",
  base: "/recovery",
  description: "A workspace for planning component recovery across multiple devices.",
  steps: [
    { slug: "inventory", title: "Inventory", description: "Register assets and inspect component passports.", empty: "Inventory intake is in development. This workspace contains no devices." },
    { slug: "explorer", title: "Compatibility explorer", description: "Inspect the evidence for potential component transfers.", empty: "Add inventory and verified compatibility evidence to view component relationships.", },
    { slug: "optimizer", title: "Optimizer", description: "Prepare a recovery plan within your budget and available stock.", empty: "A recovery plan requires inventory, verified component matches and a budget." },
    { slug: "report", title: "Report", description: "Review and share the outcome of a recovery plan.", empty: "A report will be available after a recovery plan has been computed." },
  ],
};

export type Workspace = typeof secondLife | typeof recovery;
