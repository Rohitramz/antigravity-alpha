# Antigravity Alpha

Track workouts, build routines, review progress and log food. Open `/?demo=1` for a separate example profile with fictional activity. Exit sample mode to return to your own profile. Both profiles live in this browser only. Clearing site storage removes them.

## Find food

Use the same field for a food name, a weighed portion or a meal description.
`pasta` offers choices, while `200 g pasta` carries the weight into review.
Recognised combinations such as `2 rotis and dal` open directly in meal review.
Simple names without a catalogue match can use USDA online search first.
Groq interprets descriptions and edits when the catalogue and direct search
cannot handle them. The review uses source records to calculate nutrients.

The bundled catalogue adds USDA Foundation Foods (October 2026) and Survey
Foods (FNDDS 2021–2023, October 2024 release) to INDB and SR Legacy. The importer
keeps records that have energy in kcal and protein, carbs and fat in grams per
100 g. To refresh the supplement, download the two JSON ZIPs from
https://fdc.nal.usda.gov/download-datasets/ and run
`python scripts/import-usda.py foundation.zip survey.zip`.

## India nutrition update

The server first checks its bundled records. Try "2 rotis and dal", "do roti aur ek katori dal", "2 idlis with sambar" or search for "mango". These work without third-party keys and still require the app server. Exact matches can be reviewed immediately. Choose a result for ambiguous searches. Household measures are editable approximations. A katori defaults to 150 g and a bowl to 180 g. A generic dal defaults to mixed dal. These assumptions vary by kitchen.

Unrecognized descriptions and edits use Groq. A missing key limits complex descriptions. Use individual food searches or manual entry in that case. USDA online search extends the catalog when there are no local results. GET /api/nutrition reports whether both variables are present without displaying values or testing provider authorization.

### Sources

- Indian Nutrient Databank (INDB), Anuvaad Solutions. Vijayakumar A, Dubasi HB, Awasthi A, Jaacks LM. Development of an Indian Food Composition Database. Current Developments in Nutrition (2024), 103790. https://www.anuvaad.org.in/indian-nutrient-databank/ . The INDB 2024.11 workbook supplies 1,014 recipe records, with food codes and rounded energy, protein, carbohydrate and fat per 100 g.
- USDA Agricultural Research Service, FoodData Central, SR Legacy April 2018. https://fdc.nal.usda.gov/download-datasets/ . 7,793 records with complete values for nutrients 1008, 1003, 1005 and 1004 per 100 g. The app links records to their source. Check reuse terms before a commercial release.

## Try a meal

In Nutrition, describe a meal in English or Hinglish, for example “2 rotis, aadha katori dal and 1 boiled egg”. Review the dishes, inspect food matches and correct portions before adding them to a meal. Save to update your log. Use Remember meal to keep a reusable version. Repeat a meal or choose Modify to describe changes.

Groq (openai/gpt-oss-20b) parses descriptions and estimates portions and ingredients. USDA FoodData Central supplies nutrient records. The app scales them by weight. Recipes, oil and portion sizes vary. Check matches and grams, especially for mixed dishes. Type a food name for a direct lookup or enter values from a label manually. Results are estimates for personal tracking.

## Setup

Use Node 22.12+ or 24. Run `npm ci`. For expanded coverage add the following server variables in a local .env.local file or Vercel project settings for Preview and Production.

- GROQ_API_KEY from https://console.groq.com/keys
- USDA_API_KEY from https://fdc.nal.usda.gov/api-key-signup/

Keep keys private. Never prefix them with VITE_ or commit local environment files. No other provider is required.

Run `npm run dev` for development, `npm test` for offline tests and `npm run build` followed by `npm run preview` to check the production bundle locally. Vite includes a local API handler. On Vercel deploy the repository root with the Vite preset so api/nutrition.js runs as a server function. Uploading dist alone omits that function. Redeploy after editing environment variables.

## Data and limits

Analysis sends the submitted text and any selected meal names and portions to Groq through the server. Search terms go to USDA. Avoid personal information in entries. USDA search results can be cached in memory for one hour. For external lookups the server allows eight requests per minute per IP per mode within one instance. For larger public launches configure distributed limits and monitor usage. Manual entries and saved repeats work without provider access.

Optional experimental Bon Happetee lookup is off by default. Only enable after confirming data retention rights and the nutrient basis with the provider. It requires BONHAPPETEE_API_KEY and BON_NUTRIENT_BASIS set to 100g or serving as confirmed. It sends dish lookups to that provider and falls back to USDA ingredient matching when unavailable.

## Verification

Offline tests exercise calculations, validation, provider fixtures and failure handling. To check live parsing with local credentials, run `node --env-file=.env.local tests/evaluate.mjs 0 1`. The arguments select a starting index and count from 100 meal prompts. Each run consumes provider quota. Inspect matches manually. These checks do not establish nutritional accuracy.
