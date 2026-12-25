"""Extract complete per-100 g records from USDA Foundation and Survey JSON ZIPs."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile

destination = Path(__file__).resolve().parents[1] / "server/data/usda-extra.js"
rows = {}
for archive, dataset in zip(sys.argv[1:], ("FoundationFoods", "SurveyFoods"), strict=True):
    with ZipFile(archive) as source:
        name = next(name for name in source.namelist() if name.endswith(".json"))
        foods = json.load(source.open(name))[dataset]
    for food in foods:
        nutrients = {}
        for item in food["foodNutrients"]:
            nutrient = item["nutrient"]
            amount = item.get("amount")
            unit = nutrient["unitName"].lower()
            if isinstance(amount, (float, int)) and amount >= 0:
                nutrients[nutrient["id"], unit] = amount
        energy = next((nutrients[id, "kcal"] for id in (1008, 2048, 2047)
                       if (id, "kcal") in nutrients), None)
        macros = [energy, *(nutrients.get((id, "g")) for id in (1003, 1005, 1004))]
        if None in macros or energy > 950 or max(macros[1:]) > 105:
            continue
        food_id = food["fdcId"]
        rows[food_id] = [food_id, food["description"], *macros]

with destination.open("w", encoding="utf-8") as output:
    output.write("export default [\n")
    for row in rows.values():
        output.write(json.dumps(row, ensure_ascii=False) + ",\n")
    output.write("];\n")
print(f"Imported {len(rows)} records")
