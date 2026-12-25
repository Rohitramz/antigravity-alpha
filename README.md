# Antigravity Alpha

Track workouts, build routines, review progress and log food. Open `/?demo=1` for a separate example profile with fictional activity. Exit sample mode to return to your own profile. Both profiles live in this browser only. Clearing site storage removes them.

## Try a meal

In Nutrition, describe a meal in English or Hinglish, for example “2 rotis, aadha katori dal and 1 boiled egg”. Review the dishes, inspect food matches and correct portions before adding them to a meal. Save to update your log. Use Remember meal to keep a reusable version. Repeat a meal or choose Modify to describe changes.

Groq (openai/gpt-oss-20b) parses descriptions and estimates portions and ingredients. USDA FoodData Central supplies nutrient records. The app scales them by weight. Recipes, oil and portion sizes vary. Check matches and grams, especially for mixed dishes. Use Food search for a direct lookup or enter values from a label manually. Results are estimates for personal tracking.

## Setup

Use Node 22.12+ or 24. Run `npm ci`. Add the following server variables in a local .env.local file or Vercel project settings for Preview and Production.

- GROQ_API_KEY from https://console.groq.com/keys
- USDA_API_KEY from https://fdc.nal.usda.gov/api-key-signup/

Keep keys private. Never prefix them with VITE_ or commit local environment files. No other provider is required.

Run `npm run dev` for development, `npm test` for offline tests and `npm run build` followed by `npm run preview` to check the production bundle locally. Vite includes a local API handler. On Vercel deploy the repository root with the Vite preset so api/nutrition.js runs as a server function. Uploading dist alone omits that function. Redeploy after editing environment variables.

## Data and limits

Analysis sends the submitted text and any selected meal names and portions to Groq through the server. Search terms go to USDA. Avoid personal information in entries. USDA search results can be cached in memory for one hour. The server allows eight requests per minute per IP per mode within one instance. For larger public launches configure distributed limits and monitor usage. Manual entries and saved repeats work without provider access.

Optional experimental Bon Happetee lookup is off by default. Only enable after confirming data retention rights and the nutrient basis with the provider. It requires BONHAPPETEE_API_KEY and BON_NUTRIENT_BASIS set to 100g or serving as confirmed. It sends dish lookups to that provider and falls back to USDA ingredient matching when unavailable.

## Verification

Offline tests exercise calculations, validation, provider fixtures and failure handling. To check live parsing with local credentials, run `node --env-file=.env.local tests/evaluate.mjs 0 1`. The arguments select a starting index and count from 100 meal prompts. Each run consumes provider quota. Inspect matches manually. These checks do not establish nutritional accuracy.
