from collections import Counter, defaultdict
from time import monotonic

from ortools.sat.python import cp_model

from .recovery_compatibility import graph_for, required_slots, restoration_candidate, working_part


class SolverError(Exception):
    pass


def compare_plans(assets, budget, *, time_limit=3.0, baseline_only=False):
    graph = graph_for(assets)
    eligible_edges = [edge for edge in graph if edge["eligible"]]
    grouped = defaultdict(list)
    for index, edge in enumerate(eligible_edges):
        grouped[edge["slot_id"]].append(index)
    candidates = {asset["id"]: required_slots(asset) for asset in assets if restoration_candidate(asset)}
    baseline = greedy(candidates, grouped, eligible_edges, budget)
    states = Counter(edge["status"] for edge in graph)
    result = {
        "baseline": summarize(assets, baseline, eligible_edges, candidates, budget),
        "compatibility_summary": {
            "verified": states["VERIFIED"], "unknown": states["UNKNOWN"],
            "incompatible": states["INCOMPATIBLE"],
            "eligible": len(eligible_edges),
        },
    }
    if not baseline_only:
        optimized, status = optimize(candidates, grouped, eligible_edges, budget, time_limit, baseline)
        result.update(optimized=summarize(assets, optimized, eligible_edges, candidates, budget), solver=status)
    return result


def greedy(candidates, grouped, edges, budget):
    allocated = set()
    selected = []
    for slots in candidates.values():
        batch = []
        for slot in slots:
            options = [index for index in grouped[slot["id"]] if edges[index]["source_id"] not in allocated]
            if not options:
                break
            batch.append(min(options, key=lambda index: (
                edges[index]["cost_minor"], edges[index]["damages_donor"], index,
            )))
        expense = sum(edges[index]["cost_minor"] for index in batch)
        if len(batch) == len(slots) and expense <= budget:
            selected.extend(batch)
            allocated.update(edges[index]["source_id"] for index in batch)
            budget -= expense
    return selected


def optimize(candidates, grouped, edges, budget, time_limit, baseline):
    if not edges:
        return [], {"status": "OPTIMAL", "stages_optimal": 5, "upper_bound": 0}
    model = cp_model.CpModel()
    use = [model.new_bool_var(f"x{i}") for i in range(len(edges))]
    restored = {device: model.new_bool_var(f"restored_{device}") for device in candidates}
    by_part = defaultdict(list)
    donor_losses = defaultdict(list)
    for index, edge in enumerate(edges):
        by_part[edge["source_id"]].append(use[index])
        if edge["damages_donor"]:
            donor_losses[edge["donor_id"]].append(use[index])
    for choices in by_part.values():
        model.add_at_most_one(choices)
    for device, slots in candidates.items():
        for slot in slots:
            model.add(sum(use[index] for index in grouped[slot["id"]]) == restored[device])
    losses = []
    for device, choices in donor_losses.items():
        loss = model.new_bool_var(f"donor_loss_{device}")
        model.add_max_equality(loss, choices)
        losses.append(loss)

    count = sum(restored.values())
    cost = sum(edge["cost_minor"] * variable for edge, variable in zip(edges, use))
    model.add(cost <= budget)
    objectives = [
        (count, True), (cost, False), (sum(use), False), (sum(losses), False),
        (sum((index + 1) * variable for index, variable in enumerate(use)), False),
    ]
    completed = 0
    upper = len(candidates)
    selected = baseline
    deadline = monotonic() + time_limit
    for expression, maximize in objectives:
        remaining = deadline - monotonic()
        if remaining <= 0:
            break
        (model.maximize if maximize else model.minimize)(expression)
        solver = cp_model.CpSolver()
        solver.parameters.num_search_workers = 1
        solver.parameters.random_seed = 0
        solver.parameters.max_time_in_seconds = remaining
        status = solver.solve(model)
        if status in (cp_model.MODEL_INVALID, cp_model.INFEASIBLE):
            raise SolverError(f"Unexpected solver status: {solver.status_name(status)}")
        if status == cp_model.UNKNOWN:
            break
        proposal = [i for i, variable in enumerate(use) if solver.value(variable)]
        if completed == 0:
            upper = int(solver.best_objective_bound)
            if len({edges[i]["recipient_id"] for i in proposal}) < len({edges[i]["recipient_id"] for i in baseline}):
                break
        selected = proposal
        if status != cp_model.OPTIMAL:
            break
        model.add(expression == solver.value(expression))
        completed += 1
    return selected, {"status": "OPTIMAL" if completed == 5 else "FEASIBLE",
                      "stages_optimal": completed, "upper_bound": upper}


def summarize(assets, selected, edges, candidates, budget):
    transfers = [edges[index] for index in selected]
    restored = {edge["recipient_id"] for edge in transfers}
    used = {edge["source_id"] for edge in transfers}
    targets = {edge["slot_id"] for edge in transfers}
    losses = {edge["donor_id"] for edge in transfers if edge["damages_donor"]}
    spent = sum(edge["cost_minor"] for edge in transfers)
    if (len(transfers) != len(used) or len(transfers) != len(targets) or spent > budget
            or targets != {slot["id"] for asset in restored for slot in candidates[asset]}):
        raise SolverError("The generated plan did not pass allocation validation.")
    states = []
    for asset in assets:
        before = "Unsafe" if asset["safety"] == "UNSAFE" else "Working" if asset["working"] else "Needs review"
        after = "Proposed restored" if asset["id"] in restored else "Loses required part" if asset["id"] in losses else before
        states.append({"id": asset["id"], "tag": asset["tag"], "before": before, "after": after})
    stock = {part["id"] for asset in assets if asset["role"] == "DONOR" and asset["safety"] == "CLEAR"
             for part in asset["parts"] if working_part(part)}
    eligible = {asset for asset, slots in candidates.items()
                if all(any(edge["slot_id"] == slot["id"] for edge in edges) for slot in slots)}
    return {"transfers": transfers, "restored": len(restored), "cost_minor": spent,
            "remaining_reusable": len(stock - used), "reused": len(used), "eligible": len(eligible),
            "unresolved": sum(asset["role"] == "RECIPIENT" and asset["id"] not in restored for asset in assets),
            "assets": states}
