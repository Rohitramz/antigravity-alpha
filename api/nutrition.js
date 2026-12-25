import { analyse, search, limit, Problem } from "../server/providers.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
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
    res
      .status(e instanceof Problem ? e.status : 502)
      .json({
        error:
          e instanceof Problem
            ? e.message
            : "Unable to analyse. Try food search or manual entry.",
      });
  }
}
