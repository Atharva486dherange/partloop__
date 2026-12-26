from dataclasses import asdict, dataclass

from .catalogue import get_catalogue

PLATFORM = "https://psref.lenovo.com/syspool/Sys/PDF/ThinkPad/ThinkPad_T480/ThinkPad_T480_Spec.PDF"
SERVICE = "https://support.lenovo.com/us/en/solutions/ht510663"
KEYBOARD = "https://www.ifixit.com/products/01hx431-lenovo-keyboard-for-thinkpad-t480-notebook"
BATTERY_INTERNAL = "https://www.ifixit.com/Guide/Lenovo+ThinkPad+T480+Internal+Battery+Replacement/139942"
BATTERY_EXTERNAL = "https://www.ifixit.com/Guide/Lenovo+ThinkPad+T480+External+Battery+Replacement/139938"
RULES = {
    "01HX431": ("keyboard", "de-backlit", KEYBOARD),
    "01AV421": ("battery", "internal", BATTERY_INTERNAL),
    "01AV423": ("battery", "external", BATTERY_EXTERNAL),
}
REVIEWED_ON = "2026-12-25"


@dataclass(frozen=True)
class Decision:
    status: str
    reason: str
    sources: tuple[str, ...] = ()
    reviewed_on: str = REVIEWED_ON

    def record(self):
        return asdict(self)


def part_documentation(part):
    device = get_catalogue()["thinkpad-t480"]
    catalog = next(candidate for candidate in device.components if candidate.id == part["category"])
    sources = [str(device.sources[key].url) for key in catalog.source_ids]
    rule = RULES.get(part["fru"])
    if rule and rule[0] == part["category"]:
        sources.append(rule[2])
    return {"interface_form": catalog.interface_form, "constraint": catalog.constraint,
            "sources": list(dict.fromkeys(sources))}


def compatibility(donor, source, recipient, target):
    if source["category"] != target["category"]:
        return Decision("INCOMPATIBLE", "The component types serve different positions.", (SERVICE,))
    if donor["variant"] == "unknown" or recipient["variant"] == "unknown":
        return Decision("UNKNOWN", "Confirm both T480 machine types first.", (SERVICE,))
    if not source["identity_evidence"] or not target["identity_evidence"]:
        return Decision("UNKNOWN", "Record label or exact configuration evidence for both FRUs.", (PLATFORM, SERVICE))
    source_rule = RULES.get(source["fru"])
    target_rule = RULES.get(target["fru"])
    if not source_rule or not target_rule:
        return Decision("UNKNOWN", "This FRU pair is outside the reviewed parts list.", (PLATFORM, SERVICE))
    sources = (PLATFORM, SERVICE, *dict.fromkeys((source_rule[2], target_rule[2])))
    if source_rule[0] != source["category"] or target_rule[0] != target["category"]:
        return Decision("INCOMPATIBLE", "A documented FRU belongs to a different component category.", sources)
    if "unspecified" in (source["profile"], target["profile"]):
        return Decision("UNKNOWN", "Record the exact keyboard layout or battery position.", sources)
    if source_rule[1] != source["profile"] or target_rule[1] != target["profile"]:
        return Decision("INCOMPATIBLE", "The documented FRU conflicts with the recorded layout or battery position.", sources)
    if source["profile"] != target["profile"]:
        return Decision("INCOMPATIBLE", "The documented component positions or layouts differ.", sources)
    if source["fru"] != target["fru"]:
        return Decision("UNKNOWN", "No documented cross-FRU substitution is available.", sources)
    return Decision("VERIFIED", f"Exact T480 FRU {source['fru']} and documented configuration match at both ends.", sources)


def working_part(part):
    return part["condition"] == "WORKING" and part["test_status"] == "INDEPENDENT"


def required_slots(asset):
    return [part for part in asset["parts"] if part["required"] and part["condition"] in {"FAILED", "MISSING"}]


def restoration_candidate(asset):
    required = [part for part in asset["parts"] if part["required"]]
    return (asset["role"] == "RECIPIENT" and asset["safety"] == "CLEAR" and not asset["working"]
            and bool(required_slots(asset))
            and all(part["condition"] in {"FAILED", "MISSING"} or working_part(part) for part in required))


def graph_for(assets):
    sources = [(device, part) for device in assets if device["role"] == "DONOR"
               for part in device["parts"] if part["condition"] != "MISSING"]
    targets = [(device, part) for device in assets if device["role"] == "RECIPIENT"
               for part in required_slots(device)]
    edges = []
    for donor, source in sources:
        for recipient, target in targets:
            if source["category"] != target["category"]:
                continue
            decision = compatibility(donor, source, recipient, target)
            edges.append({
                "source_id": source["id"], "slot_id": target["id"], "donor_id": donor["id"],
                "recipient_id": recipient["id"], "category": source["category"], "cost_minor": target["cost_minor"],
                "damages_donor": donor["working"] and source["required"],
                "eligible": decision.status == "VERIFIED" and donor["safety"] == "CLEAR"
                and working_part(source) and restoration_candidate(recipient),
                **decision.record(),
            })
    return edges
