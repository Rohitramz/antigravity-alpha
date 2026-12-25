import { quickMeal, findFoods, exactMatch } from "../server/catalog.js";
import { analyse, search, limit, Problem } from "../server/providers.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET")
    return res.status(200).json({
      catalog: "INDB + USDA SR Legacy",
      groqConfigured: !!process.env.GROQ_API_KEY?.trim(),
      usdaConfigured: !!process.env.USDA_API_KEY?.trim(),
    });
  try {
    if (
      req.method !== "POST" ||
      !req.headers["content-type"]?.startsWith("application/json") ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      throw new Problem("Use the nutrition screen.", 405);
    const { text, mode, base = [] } = req.body || {};
    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > (mode === "search" ? 90 : 500) ||
      !["search", "analyse"].includes(mode) ||
      !Array.isArray(base) ||
      base.length > 20 ||
      base.some(
        (x) =>
          typeof x?.name !== "string" ||
          typeof x.portion !== "string" ||
          x.name.length + x.portion.length > 240,
      )
    )
      throw new Problem("Check your entry and try again.");
    if (mode === "search") {
      const choices = findFoods(text);
      if (choices.length || !process.env.USDA_API_KEY?.trim())
        return res.status(200).json({ choices, local: true, exact:exactMatch(text) });
    } else if (!base.length) {
      const meal = quickMeal(text);
      if (meal) return res.status(200).json(meal);
    }
    limit(
      (req.headers["x-real-ip"] || req.socket?.remoteAddress || "anonymous") +
        mode,
    );
    const result =
      mode === "search"
        ? { choices: await search(text) }
        : await analyse(
            text,
            base.map(({ name, portion }) => ({ name, portion })),
          );
    res.status(200).json(result);
  } catch (e) {
    res.status(e instanceof Problem ? e.status : 502).json({
      error:
        e instanceof Problem
          ? e.message
          : "Unable to analyse. Try food search or manual entry.",
    });
  }
}
