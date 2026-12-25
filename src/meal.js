export const keys = ["calories", "protein", "carbs", "fat"];
export function sum(items) {
  return Object.fromEntries(
    keys.map((k) => [
      k,
      Math.round(items.reduce((n, item) => n + Number(item[k] || 0), 0) * 10) /
        10,
    ]),
  );
}
export function materialize(food) {
  if (
    !food.parts.length ||
    food.parts.some((p) => !p.choice || !(+p.grams > 0 && +p.grams <= 5000))
  )
    return null;
  const parts = food.parts.map(({ query, choice, grams }) => ({
    query,
    choice,
    grams: +grams,
  }));
  const macros = sum(
    parts.map((p) =>
      Object.fromEntries(
        keys.map((k) => [k, (p.choice.macros[k] * p.grams) / 100]),
      ),
    ),
  );
  const grams = Math.round(parts.reduce((n, p) => n + p.grams, 0) * 10) / 10;
  return {
    name: food.name,
    portion: food.portion,
    amount: grams,
    unit: "g",
    parts,
    ...macros,
  };
}
export function fromItem(item, scale = 1) {
  const qty = Number(item.amount) || 1;
  const grams = item.unit === "g" ? qty : 100;
  const parts = item.parts?.length
    ? item.parts
    : [
        {
          query: item.name,
          grams,
          choice: {
            label: item.name,
            source: item.sample ? "Sample" : "Saved entry",
            macros: Object.fromEntries(
              keys.map((k) => [k, ((item[k] || 0) * 100) / grams]),
            ),
          },
        },
      ];
  return {
    name: item.name,
    portion: item.portion || qty + " " + item.unit,
    parts: parts.map((p) => ({
      ...p,
      choices: [p.choice],
      grams: Math.round(p.grams * scale * 100) / 100,
    })),
    relative: !item.parts && item.unit !== "g",
    scale,
  };
}
export function createReview(foods, base = []) {
  return foods.map((f) => {
    if (f.reuse >= 0) return fromItem(base[f.reuse], f.scale);
    return {
      ...f,
      scale: 1,
      parts: f.parts.map((p) => ({
        ...p,
        choice: p.uncertain ? null : p.choices[0],
      })),
    };
  });
}
