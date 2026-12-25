import { quickMeal, findFoods, exactMatch } from "../server/catalog.js";
import { analyse, search, limit, Problem } from "../server/providers.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "GET")
    return res.status(200).json({
      catalog: "INDB + USDA SR Legacy, Foundation and FNDDS",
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
      !["find", "search", "analyse"].includes(mode) ||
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
    const lookupOnly = mode === "search";
    if (!lookupOnly && !base.length) {
      const meal = quickMeal(text);
      if (meal) return res.status(200).json(meal);
    }

    // Separate plain food names from descriptions that need interpretation.
    const plainName = text.length <= 90 &&
      /^[\p{L}\p{M} -]+$/u.test(text.trim()) &&
      !/\b(and|aur|with|plus|a|an|one|two|half|ek|do|aadha|had|ate|katori|bowl|cup)\b| और /i.test(text);
    const directLookup = lookupOnly || (mode === "find" && !base.length && plainName);
    if (directLookup) {
      const choices = findFoods(text);
      if (choices.length)
        return res.status(200).json({ choices, exact: exactMatch(text) });
      if (lookupOnly && !process.env.USDA_API_KEY?.trim())
        return res.status(200).json({ choices });
    }

    limit(
      (req.headers["x-real-ip"] || req.socket?.remoteAddress || "anonymous") + mode,
    );
    if (lookupOnly) return res.status(200).json({ choices: await search(text) });
    if (directLookup && process.env.USDA_API_KEY?.trim()) {
      try {
        const choices = await search(text, { requireMatch: true });
        if (choices.length) return res.status(200).json({ choices });
      } catch (error) {
        if (!process.env.GROQ_API_KEY?.trim()) throw error;
      }
    }
    const result = await analyse(text, base.map(({ name, portion }) => ({ name, portion })));
    res.status(200).json(result);
  } catch (e) {
    res.status(e instanceof Problem ? e.status : 502).json({
      error:
        e instanceof Problem
          ? e.message
          : "Unable to analyse. Try a simpler food name or enter it manually.",
    });
  }
}
