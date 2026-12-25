import test from "node:test";
import assert from "node:assert/strict";
import { limit, normalize, analyse, interpret } from "../server/providers.js";
import handler from "../api/nutrition.js";
import { createReview, materialize, fromItem, sum } from "../src/meal.js";
const food = {
  description: "Egg, cooked",
  fdcId: 10,
  foodNutrients: [1008, 1003, 1005, 1004].map((nutrientId, i) => ({
    nutrientId,
    value: [150, 13, 1, 10][i],
    unitName: i ? "G" : "KCAL",
  })),
};
const row = normalize(food);
test("reject incomplete records and kJ as kcal", () => {
  assert.equal(row.macros.protein, 13);
  for (const id of [1003, 1004, 1005, 1008])
    assert.equal(
      normalize({
        ...food,
        foodNutrients: food.foodNutrients.filter((n) => n.nutrientId !== id),
      }),
      null,
    );
  assert.equal(
    normalize({
      ...food,
      foodNutrients: food.foodNutrients.map((n) => ({ ...n, unitName: "kJ" })),
    }),
    null,
  );
});
test("no unresolved entries become zeros", () => {
  for (const grams of [-1, 0, 10000, NaN, ""])
    assert.equal(materialize({ parts: [{ grams, choice: row }] }), null);
  assert.equal(materialize({ parts: [{ grams: 150 }] }), null);
});
for (let n = 1; n <= 100; n++)
  test("ingredient scaling and reuse " + n, () => {
    const meal = materialize({
      parts: [
        { grams: n, choice: row },
        { grams: n, choice: row },
      ],
    });
    assert.equal(meal.calories, n * 3);
    assert.equal(materialize(fromItem(meal, 2)).calories, n * 6);
    assert.equal(sum([meal, meal]).calories, n * 6);
  });
test("bound requests and allow the following window", () => {
  for (let i = 0; i < 8; i++) limit("test", 0);
  assert.throws(() => limit("test", 59999));
  limit("test", 60000);
});
test("API rejects malformed requests before fetching", async () => {
  for (const body of [
    {},
    { text: "x".repeat(501), mode: "analyse" },
    { mode: "search", text: "egg", base: [null] },
  ]) {
    const res = {
      setHeader() {},
      status(n) {
        this.code = n;
        return this;
      },
      json(x) {
        this.data = x;
      },
    };
    await handler(
      { method: "POST", headers: { "content-type": "application/json" }, body },
      res,
    );
    assert.equal(res.code, 400);
  }
});
const dish = {
  name: "Dosa",
  indian: true,
  portion: "1 dosa",
  question: "Oil?",
  scale: 1,
  reuse: -1,
  parts: [{ query: "rice", grams: 120 }],
};
const groq = (foods) =>
  Response.json({
    choices: [
      { message: { content: JSON.stringify({ meal: "Lunch", foods }) } },
    ],
  });
function setup(t, fn) {
  const old = global.fetch,
    env = { ...process.env };
  process.env.GROQ_API_KEY = "test";
  process.env.USDA_API_KEY = "test";
  delete process.env.BONHAPPETEE_API_KEY;
  global.fetch = fn;
  t.after(() => {
    global.fetch = old;
    process.env = env;
  });
}
test("Hinglish request path, schema and database response", async (t) => {
  setup(t, (url, options) => {
    if (url.includes("groq.com")) {
      const req = JSON.parse(options.body);
      assert.equal(req.response_format.json_schema.strict, true);
      assert.match(req.messages[1].content, /anda/);
      return groq([
        { ...dish, name: "Egg", parts: [{ query: "egg", grams: 110 }] },
      ]);
    }
    return Response.json({ foods: [food] });
  });
  const r = await analyse("do anda", []);
  assert.equal(materialize(createReview(r.foods)[0]).calories, 165);
});
test("missing groq key is explicit", async (t) => {
  setup(t, () => assert.fail());
  delete process.env.GROQ_API_KEY;
  await assert.rejects(interpret("food", []), /AI unavailable/);
});
test("failure of optional provider falls back, mismatched USDA requires selection", async (t) => {
  setup(t, (url) =>
    url.includes("groq.com")
      ? groq([dish])
      : url.includes("bonhappetee")
        ? new Response("", { status: 429 })
        : Response.json({ foods: [food] }),
  );
  process.env.BONHAPPETEE_API_KEY = "test";
  process.env.BON_NUTRIENT_BASIS = "100g";
  const r = await analyse("one dosa", []);
  assert.equal(r.fallback, true);
  assert.equal(materialize(createReview(r.foods)[0]), null);
});
test("recipe match with explicit basis", async (t) => {
  setup(t, (url) =>
    url.includes("groq.com")
      ? groq([dish])
      : url.includes("search?")
        ? Response.json({ items: [{ food_name: "dosa", food_id: "123" }] })
        : Response.json([
            {
              food_name: "Dosa",
              food_id: "123",
              nutrition: ["ENERC_KCAL", "PROCNT", "CHOCDF", "FAT"].map(
                (tag, i) => ({
                  nutrient_tag_name: tag,
                  measure: [180, 5, 24, 6][i],
                  unit_of_measure: i ? "g" : "kcal",
                }),
              ),
            },
          ]),
  );
  process.env.BONHAPPETEE_API_KEY = "test";
  process.env.BON_NUTRIENT_BASIS = "100g";
  const r = await analyse("dosa", []);
  assert.equal(r.foods[0].parts[0].choices[0].source, "Bon Happetee");
});
test("reject invented base index and invalid grams", async (t) => {
  let plan;
  setup(t, () => groq([plan]));
  for (plan of [
    { ...dish, reuse: 1 },
    { ...dish, parts: [{ query: "flour", grams: -1 }] },
  ])
    await assert.rejects(interpret("dosa", []));
});
test("provider quota produces an actionable error", async (t) => {
  setup(t, () => new Response("", { status: 429 }));
  await assert.rejects(interpret("eggs", []), (e) => e.status === 429);
});
