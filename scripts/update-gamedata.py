#!/usr/bin/env python3
"""Regenerate the offline catalogue. See docs/sources.md for versions and scope."""
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from itertools import accumulate
import json
from pathlib import Path
import re
from urllib.request import urlopen


OUTPUT = Path(__file__).resolve().parents[1] / "public" / "gamedata"
RAW = "https://raw.githubusercontent.com/"
CLASHKING = RAW + "ClashKingInc/ClashKingAssets/996a639ec887560bead815f76bc3942d1c931930/"
CAMPS = RAW + "chiefpansancolt/clash-of-clans-data/7afaa0375e5865c04021836a3a4192ffcfea092d/"
GOBLINS = RAW + "GoblinsFarm/clash-of-clans-data/25ebfb777bf7aab497fc23873bc3fc2298f4cc39/"
TABLES = ["buildings", "traps", "troops", "spells", "heroes", "pets", "equipment", "guardians"]
URLS = {
    **{k: CLASHKING + f"assets/static_data/{k}.json" for k in TABLES},
    "de": CLASHKING + "assets/translations/DE.json",
    "Army Camp": CAMPS + "data/builder/army-buildings/army-camp.json",
    "Reinforcement Camp": CAMPS + "data/builder/army-buildings/reinforcement-camp.json",
    "extras": GOBLINS + "data/equipment.json",
    "ClashKing-LICENSE.txt": CLASHKING + "LICENSE",
    "Camps-LICENSE.txt": CAMPS + "LICENSE",
    "GoblinsFarm-LICENSE.txt": GOBLINS + "LICENSE",
}
RESOURCES = {
    "Gold": "gold", "Builder Gold": "gold", "Elixir": "elixir",
    "Builder Elixir": "elixir", "Dark Elixir": "dark",
}


def fetch(key):
    with urlopen(URLS[key], timeout=30) as response:
        payload = response.read().decode("utf-8")
    if key.endswith(".txt"):
        return key, payload
    parsed = json.loads(payload)
    return key, parsed["items"] if key in TABLES else parsed


def slug(name, village):
    stem = re.sub("[^a-z0-9]+", "-", re.sub(r"[.’']", "", name.lower())).strip("-")
    return ("builder-" if village == "builder" else "") + stem


def quantities(hall, building, buildings):
    # Unlock quantities in the source are increments, not cumulative totals.
    increments = [0] + [sum(x["quantity"] for x in level["unlocks"] if x["_id"] == building["_id"])
                        for level in hall["levels"]]
    if building == hall:
        increments[1] = 1
    if building["name"] == "O.T.T.O's Outpost":
        increments[6] = 1
    # Count remaining buildings in a fully merged base, not spent ingredients.
    for level in hall["levels"]:
        th = level["level"]
        ingredients = list(level.get("merge_requirement", []))
        for unlock in level["unlocks"]:
            target = buildings.get(unlock["_id"])
            if target:
                ingredients.extend(target["levels"][0].get("merge_requirement", []) * unlock["quantity"])
        increments[th] -= sum(x["_id"] == building["_id"] for x in ingredients)
    return list(accumulate(increments))


def level(th, seconds=0, amount=0, resource=None):
    if isinstance(amount, dict):
        cost = {k.removesuffix("_ore"): v for k, v in amount.items() if v}
    else:
        cost = {RESOURCES[resource]: amount} if amount else {}
    return {"th": th, "seconds": seconds, "cost": cost}


def camp_costs(camp):
    instances = []
    for row in camp["instances"]:
        time = row["buildTime"]
        seconds = sum(time[k] * n for k, n in {"days": 86400, "hours": 3600, "minutes": 60, "seconds": 1}.items())
        instances.append(level(row["builderHallRequired"], seconds, row["buildCost"], row["buildCostResource"]))
    return instances


def structure(item, row, hall, sources, buildings):
    item["counts"] = quantities(hall, row, buildings)
    first = next(th for th, count in enumerate(item["counts"]) if count)
    kind = {"Resource": "economy", "Army": "offense", "Defense": "defense", "Worker": "defense"}
    item["kind"] = "trap" if "type" not in row else kind.get(row["type"], "other")
    if row["name"] in ("Guard Post", "O.T.T.O's Outpost"):
        item["kind"] = "defense"
    if row.get("type") == "Wall":
        item["category"], item["kind"] = "walls", "defense"

    for record in row["levels"]:
        # For a Hall, "required_townhall" denotes the previous, not the new Hall.
        th = record["level"] if row == hall else max(first, record["required_townhall"] or first)
        step = level(th, record["build_time"], record["build_cost"], row["upgrade_resource"])
        if record.get("merge_requirement"):
            step["merge"] = [
                {"id": slug(x["name"], item["village"]), "level": x["level"], "geared": x["geared_up"]}
                for x in record["merge_requirement"]
            ]
            # Only the hall consumes a building from the *previous* TH. Other
            # merge ingredients are already removed from target counts here.
            if row == hall:
                step["requires"] = {x["id"]: x["level"] for x in step["merge"]}
        item["levels"].append(step)
    # The Clan Castle in the ruins is not yet a usable level 1 building.
    item["counts"] = [c if th >= item["levels"][0]["th"] else 0 for th, c in enumerate(item["counts"])]
    if item["id"] == "wall":
        item["levels"][19]["count"] = 150
    if item["id"] in ("builder-army-camp", "builder-reinforcement-camp"):
        item["instances"] = camp_costs(sources[row["name"]])
        item["levels"] = [item["instances"][0]]


def dependencies(row, record, village, first):
    result = {}
    if row.get("production_building"):
        result[slug(row["production_building"], village)] = row["production_building_level"]
    if not first and record.get("required_lab_level"):
        lab = "laboratory" if village == "home" else "builder-star-laboratory"
        result[lab] = record["required_lab_level"]
    for field, key in [("hero_tavern", "hero-hall"), ("pet_house", "pet-house"), ("blacksmith", "blacksmith")]:
        n = record.get(f"required_{field}_level")
        if n:
            result[key] = max(result.get(key, 0), n)
    if row.get("hero"):
        result[slug(row["hero"], village)] = 1
    if row["name"] == "Smasher" and record["required_townhall"] >= 19:
        result["guardian-shrine"] = 1
    return result


def unit(item, row, hall, items, altars):
    village = item["village"]
    # Builder Base barracks often unlock a troop above level 1. CK returns
    # compact, one-based rows even for these units and the Battle Copter.
    start = 1
    if village == "builder":
        maximum = 20 if item["category"] == "lab" else 35
        start = maximum - len(row["levels"]) + 1
    if start > 1:
        item["startLevel"] = start
    if item["category"] == "lab":
        if row["production_building"] == "Workshop":
            item["subtype"] = "siege"
        elif "Spell Factory" in row["production_building"]:
            item["subtype"] = "spells"
        else:
            item["subtype"] = "troops"
    if item["category"] == "buildings":
        item["kind"] = "defense"  # Guardian

    for idx, record in enumerate(row["levels"]):
        requires = dependencies(row, record, village, idx == 0)
        th = record["required_townhall"]
        for key, n in requires.items():
            th = max(th, items[key]["levels"][n - 1]["th"])
        # Buildings store the cost to reach this row, units the cost to
        # leave it. Take stats/requirements from the destination in both.
        if idx:
            previous = row["levels"][idx - 1]
            step = level(th, previous.get("upgrade_time", 0), previous["upgrade_cost"], row.get("upgrade_resource"))
            # CK omits the half-hour initial laboratory research (see Goblins Farm).
            if item["id"] == "barbarian" and idx == 1 and not step["seconds"]:
                step["seconds"] = 1800
        elif row["name"] in altars:
            altar = altars[row["name"]]["levels"][0]
            step = level(th, altar["build_time"], altar["build_cost"], row["upgrade_resource"])
        else:
            step = level(th)
        if requires:
            step["requires"] = requires
        if not idx:
            item["levels"].extend(level(th) for _ in range(start - 1))
            item["counts"] = [int(i >= th) for i in range(len(hall["levels"]) + 1)]
        item["levels"].append(step)


def blizzard_axe(sources, items):
    """The first legendary equipment debuted after the ClashKing snapshot."""
    data = next(x for x in sources["extras"]["entries"] if x["name"] == "Blizzard Axe")
    levels = []
    for row in data["tables"][0]["records"]:
        cost = row["upgrade_cost"]
        if isinstance(cost, dict):
            cost = f'{cost["amount"]} {cost["resource"]}'
        amounts = {ore.lower(): int(value.replace(",", "")) for value, ore in
                   re.findall(r"([\d,]+) (Shiny|Glowy|Starry) Ore", cost or "")}
        # Game data refers to an unreleased smithy level 11. The official
        # release notes specify TH18 for levels 31–33.
        smithy = min(row["blacksmith"], len(items["blacksmith"]["levels"]))
        th = 18 if row["level"] >= 31 else items["blacksmith"]["levels"][smithy - 1]["th"]
        levels.append({"th": th, "cost": amounts, "seconds": 0, "requires": {"blacksmith": smithy, "barbarian-king": 1}})
    items["blizzard-axe"] = {
        "id": "blizzard-axe", "name": "Blizzardaxt", "api": "Blizzard Axe", "village": "home",
        "category": "equipment", "kind": "offense", "counts": [int(n >= 8) for n in range(20)], "levels": levels,
    }


def catalogue(sources):
    buildings = {row["_id"]: row for row in sources["buildings"]}
    halls = {"home": buildings[1000001], "builder": buildings[1000034]}
    altars = {buildings[n]["name"]: buildings[n] for n in [1000053, 1000080]}
    items = {}
    for table in TABLES:
        for row in sources[table]:
            # Skip hero altars (included in the heroes), gem-only builders,
            # B.O.B. achievement unlocks, temporary events and mirrored Super Troops.
            if row["_id"] in {1000047, 1000053, 1000064, 1000065, 1000080}:
                continue
            if table in ("troops", "spells") and not any(l["upgrade_cost"] for l in row["levels"]):
                continue
            village = "builder" if row.get("village") == "builderBase" else "home"
            key = slug(row["name"], village)
            if key in items:
                raise ValueError(f"Duplicate catalogue ID: {key}")
            category = {"troops": "lab", "spells": "lab", "traps": "buildings", "guardians": "buildings"}.get(table, table)
            item = {"id": key, "sourceId": row["_id"], "name": sources["de"][row["TID"]["name"]],
                    "api": row["name"], "category": category, "kind": "offense", "village": village, "levels": []}
            if table in ("buildings", "traps"):
                structure(item, row, halls[village], sources, buildings)
            else:
                unit(item, row, halls[village], items, altars)
            items[key] = item
    if "blizzard-axe" not in items:
        blizzard_axe(sources, items)
    return items


def verify(items):
    for key, item in items.items():
        counts = item["counts"]
        if len(counts) != (20 if item["village"] == "home" else 11) or counts[0] or not any(counts) or min(counts) < 0:
            raise ValueError(f"{key}: bad counts {counts}")
        if "instances" in item and len(item["instances"]) != max(counts):
            raise ValueError(f"{key}: missing instance cost")
        last = 1
        for step in item["levels"]:
            th = step["th"]
            if not last <= th < len(counts) or step["seconds"] < 0 or not counts[th]:
                raise ValueError(f"{key}: inconsistent level {step}")
            last = th
            for res, cost in step["cost"].items():
                if res not in {"gold", "elixir", "dark", "shiny", "glowy", "starry"} or cost <= 0:
                    raise ValueError(f"{key}: invalid price {step}")
            for dep, n in step.get("requires", {}).items():
                when = th - 1 if key == "town-hall" else th
                if not n or not items[dep]["counts"][when] or items[dep]["levels"][n - 1]["th"] > when:
                    raise ValueError(f"{key}: unavailable requirement {dep} {n} at {th}")
    # Cross-check indexing and current balance. Review on every source change.
    queen = items["archer-queen"]["levels"]
    ores = sum((Counter(l["cost"]) for l in items["blizzard-axe"]["levels"]), Counter())
    if (sum(l["th"] <= 15 for l in queen) != 90 or queen[85]["cost"] != {"dark": 215000}
            or queen[85]["seconds"] != 518400 or items["wall"]["counts"][15] != 325
            or items["archer-tower"]["counts"][15:] != [8, 4, 2, 2, 0]
            or items["cannon"]["counts"][15:] != [7, 3, 0, 0, 0]
            or ores != {"shiny": 79760, "glowy": 5100, "starry": 705}):
        raise ValueError("Check TH15 and Blizzard Axe regression values against the release notes.")


def main():
    with ThreadPoolExecutor(max_workers=4) as pool:
        sources = dict(pool.map(fetch, URLS))
    items = catalogue(sources)
    verify(items)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for filename, payload in sources.items():
        if filename.endswith(".txt"):
            (OUTPUT / filename).write_text(payload.rstrip() + "\n", encoding="utf-8")
    # Keep one record per line to make balance revisions easier to diff.
    rows = (json.dumps(item, ensure_ascii=False, separators=(",", ":")) for item in items.values())
    (OUTPUT / "v1.json").write_text("[\n" + ",\n".join(rows) + "\n]\n", encoding="utf-8")
    print(f"{len(items)} items; {sum(len(x['levels']) for x in items.values())} levels")
    print(Counter((item["village"], item["category"]) for item in items.values()))


if __name__ == "__main__":
    main()
