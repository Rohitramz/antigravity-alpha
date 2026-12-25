import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  Brain,
  Search,
  X,
  Plus,
  ChevronDown,
  Check,
  Bookmark,
  RotateCcw,
} from "lucide-react";
import { useStore } from "./store";
import { createReview, materialize, fromItem, sum } from "./meal";
import "./MealAssistant.css";
async function lookup(mode, text, items = []) {
  const response = await fetch("/api/nutrition", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode,
      text,
      base: items.map((i) => ({
        name: i.name,
        portion: i.portion || i.amount + " " + i.unit,
      })),
    }),
    signal: AbortSignal.timeout(35000),
  });
  const result = await response.json().catch(() => ({
    error:
      "Online lookup unavailable. Try the deployed preview or manual entry.",
  }));
  if (result.error || !response.ok)
    throw Error(result.error || "Try again later.");
  return result;
}
function Totals({ items }) {
  const t = sum(items);
  return (
    <div className="ag-totals">
      {[
        [Math.round(t.calories), "kcal"],
        [t.protein + "g", "Protein"],
        [t.carbs + "g", "Carbs"],
        [t.fat + "g", "Fat"],
      ].map(([v, k]) => (
        <span key={k}>
          <strong>{v}</strong>
          {k}
        </span>
      ))}
    </div>
  );
}
function Part({ part: p, update, remove, relative }) {
  const [text, set] = useState(p.query),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  async function replace() {
    if (!text.trim() || busy) return;
    wait(true);
    say("");
    try {
      const { choices } = await lookup("search", text);
      if (!choices.length) say("No complete match. Try a simpler food name.");
      else update({ query: text, choices, choice: null, failed: false });
    } catch (e) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ag-part">
      <div className="ag-row">
        <b>{p.query}</b>
        <button aria-label={"Remove " + p.query} onClick={remove}>
          <X size={16} />
        </button>
      </div>
      {p.failed && (
        <p role="alert">
          Lookup unavailable. Search again or remove this item.
        </p>
      )}
      <div className="ag-row">
        <select
          aria-label={"Match for " + p.query}
          value={p.choice ? p.choices.indexOf(p.choice) : ""}
          onChange={(e) =>
            update({ choice: p.choices[Number(e.target.value)] })
          }
        >
          <option value="" disabled>
            {p.choices.length ? "Choose a match" : "No food found"}
          </option>
          {p.choices.map((o, i) => (
            <option value={i} key={i}>
              {o.label}
            </option>
          ))}
        </select>
        <label>
          <input
            aria-label={"Amount for " + p.query}
            type="number"
            min=".01"
            max="5000"
            step="any"
            value={relative ? p.grams / 100 : p.grams}
            onChange={(e) =>
              update({
                grams: relative ? 100 * Number(e.target.value) : e.target.value,
              })
            }
          />
          {relative ? "×" : "g"}
        </label>
      </div>
      {p.choice && (
        <small>
          {p.choice.source === "USDA" ? (
            <a
              href={
                "https://fdc.nal.usda.gov/food-details/" +
                p.choice.id +
                "/nutrients"
              }
              target="_blank"
              rel="noreferrer"
            >
              USDA #{p.choice.id} ↗
            </a>
          ) : p.choice.source === "INDB" ? (
            <a
              href="https://www.anuvaad.org.in/indian-nutrient-databank/"
              target="_blank"
              rel="noreferrer"
            >
              INDB · {p.choice.id} ↗
            </a>
          ) : (
            p.choice.source
          )}{" "}
          · {Math.round((p.choice.macros.calories * p.grams) / 100)} kcal ·{" "}
          {Math.round((p.choice.macros.protein * p.grams) / 10) / 10}g protein
        </small>
      )}
      {!relative && (
        <details open={!p.choices.length || undefined}>
          <summary>Search another match</summary>
          <div className="ag-row">
            <input
              aria-label="Replacement food"
              value={text}
              maxLength={90}
              onChange={(e) => set(e.target.value)}
            />
            <button disabled={busy} onClick={replace}>
              {busy ? "Finding…" : "Find"}
            </button>
          </div>
          {notice && <p>{notice}</p>}
        </details>
      )}
    </div>
  );
}
function Review({ initial, onClose, onSave }) {
  const [foods, set] = useState(initial.foods),
    [name, rename] = useState(initial.name);
  const items = foods.map(materialize);
  const valid = items.length > 0 && items.every(Boolean) && name.trim();
  const dialog = useRef(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  return createPortal(
    <dialog
      className="ag ag-dialog"
      ref={dialog}
      onCancel={onClose}
      aria-label="Review meal"
    >
      <header className="ag-row">
        <div>
          <small>MEAL REVIEW</small>
          <h2>Check your portions</h2>
        </div>
        <button aria-label="Close review" onClick={onClose}>
          <X size={21} />
        </button>
      </header>
      <div className="ag-scroll">
        {!initial.locked && (
          <input
            aria-label="Meal name"
            value={name}
            maxLength={48}
            onChange={(e) => rename(e.target.value)}
          />
        )}
        <p>
          Review the matches and edit the grams below. Portions and recipe
          values are estimates.
        </p>
        {initial.fallback && (
          <p>Indian lookup unavailable. Check the USDA ingredients below.</p>
        )}
        {foods.map((food, i) => {
          const edit = (change) =>
            set((prev) =>
              prev.map((f, j) => (i === j ? { ...f, ...change } : f)),
            );
          return (
            <section key={food.name + i} className="ag-food">
              <div className="ag-row">
                <h3>{food.name}</h3>
                <button
                  aria-label={"Remove dish " + food.name}
                  onClick={() => set(foods.filter((_, j) => j !== i))}
                >
                  <X size={18} />
                </button>
              </div>
              <small>
                {food.portion} ·{" "}
                {food.parts.length > 1 ? "Estimated recipe" : "Check serving"}
              </small>
              {food.question && (
                <p className="ag-hint">
                  {food.question} Adjust the quantities below.
                </p>
              )}
              <div className="ag-chips">
                {[0.5, 1, 1.5, 2].map((n) => (
                  <button
                    key={n}
                    aria-pressed={food.scale === n}
                    onClick={() =>
                      edit({
                        scale: n,
                        parts: food.parts.map((p) => ({
                          ...p,
                          grams:
                            Math.round(((+p.grams * n) / food.scale) * 100) /
                            100,
                        })),
                      })
                    }
                  >
                    {n}×
                  </button>
                ))}
              </div>
              {food.parts.map((p, j) => (
                <Part
                  key={j + "-" + p.query}
                  part={p}
                  relative={food.relative}
                  update={(change) =>
                    edit({
                      parts: food.parts.map((part, k) =>
                        k === j ? { ...part, ...change } : part,
                      ),
                    })
                  }
                  remove={() =>
                    food.parts.length === 1
                      ? set(foods.filter((_, j) => j !== i))
                      : edit({ parts: food.parts.filter((_, k) => k !== j) })
                  }
                />
              ))}
              {!food.relative && (
                <button
                  className="ag-link"
                  onClick={() =>
                    edit({
                      parts: [
                        ...food.parts,
                        { query: "", choices: [], grams: 100 },
                      ],
                    })
                  }
                >
                  <Plus size={14} /> Add ingredient
                </button>
              )}
            </section>
          );
        })}
        {!foods.length && <p>All items removed. Close to start again.</p>}
      </div>
      <footer>
        {valid ? (
          <Totals items={items} />
        ) : (
          <p>Confirm each match and quantity or remove it to continue.</p>
        )}
        <button
          className="ag-save"
          disabled={!valid}
          onClick={() =>
            onSave(
              name.trim(),
              items.map((m, i) => ({
                ...m,
                ...(foods[i].singleLookup || foods[i].catalogFood
                  ? { name: m.parts[0].choice.label }
                  : {}),
                portion: foods[i].relative
                  ? foods[i].parts[0].grams / 100 + " × " + foods[i].name
                  : m.amount + " g ingredients",
                ...(foods[i].relative
                  ? {
                      amount: foods[i].parts[0].grams / 100,
                      unit: " serving",
                      parts: undefined,
                    }
                  : {}),
              })),
            )
          }
        >
          <Check size={18} /> {initial.edit ? "Update items" : "Add to Meal"}
        </button>
      </footer>
    </dialog>,
    document.body,
  );
}
export default function MealAssistant({ suggest, manual, day }) {
  const {
    nutritionLog,
    activeMeal,
    startMeal,
    updateActiveMeal,
    mealTemplates = [],
    setTemplates,
  } = useStore();
  const [query, type] = useState(""),
    [mode, setMode] = useState("analyse"),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [review, show] = useState(null),
    [base, select] = useState(null),
    [message, note] = useState("");
  const input = useRef(null),
    lock = useRef(false);
  const recent = [...nutritionLog]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 6);
  const choices = [...mealTemplates, ...recent];
  async function run(e) {
    e.preventDefault();
    if (lock.current || !query.trim()) return;
    lock.current = true;
    wait(true);
    say("");
    note("");
    try {
      const text = query.trim();
      let context = base;
      if (
        !context &&
        mode === "analyse" &&
        /\b(yesterday|usual|last meal|same as|again)\b/i.test(text)
      ) {
        const yesterday = new Date(day);
        yesterday.setDate(yesterday.getDate() - 1);
        const match = choices.find(
          (m) =>
            m.name &&
            text.toLowerCase().includes(m.name.toLowerCase()) &&
            (!/yesterday/i.test(text) ||
              new Date(m.timestamp).toDateString() ===
                yesterday.toDateString()),
        );
        if (!match && (!/last meal/i.test(text) || !recent[0]))
          throw Error(
            "Choose a saved or recent meal below, then describe your changes.",
          );
        select(match || recent[0]);
        input.current?.focus();
        throw Error(
          "Check the selected meal above and tap the arrow again to share its items for editing.",
        );
      }
      const r = await lookup(mode, text, context?.items);
      if (mode === "search" && !r.choices.length)
        throw Error("No complete match. Try another food or manual entry.");
      const foods =
        mode === "search"
          ? [
              {
                name: text,
                singleLookup: true,
                portion: "100 g reference",
                scale: 1,
                parts: [
                  {
                    query: text,
                    grams: 100,
                    choices: r.choices,
                    choice: r.exact && r.choices.length ? r.choices[0] : null,
                  },
                ],
              },
            ]
          : createReview(r.foods, context?.items);
      show({
        foods,
        name: activeMeal?.name || r.meal || context?.name || suggest(),
        locked: !!activeMeal,
        fallback: r.fallback,
      });
    } catch (e) {
      say(
        e.name === "TimeoutError"
          ? "Lookup timed out. Try one dish at a time."
          : e.name === "TypeError"
            ? "Offline or provider unavailable. Try manual entry."
            : e.message,
      );
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  function commit(name, items) {
    if (!activeMeal) startMeal(name, day);
    const current = useStore.getState().activeMeal;
    updateActiveMeal({
      items: [
        ...(review.edit ? [] : current.items),
        ...items.map((x) => ({ ...x, id: crypto.randomUUID() })),
      ],
      day: current.day ?? day,
    });
    show(null);
    type("");
    select(null);
    say("");
    requestAnimationFrame(() =>
      document
        .querySelector(".active-meal-inline")
        ?.scrollIntoView({ block: "center", behavior: "smooth" }),
    );
  }
  return (
    <div className="ag">
      <div className="ag-chips ag-center">
        {[
          ["analyse", "AI meal"],
          ["search", "Food search"],
        ].map(([id, s]) => (
          <button
            disabled={busy}
            key={id}
            aria-pressed={mode === id}
            onClick={() => {
              setMode(id);
              select(null);
              say("");
              type("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {base && (
        <button
          className="ag-link"
          disabled={busy}
          onClick={() => select(null)}
        >
          Using {base.name} · {base.items.map((x) => x.name).join(", ")}{" "}
          <X size={13} />
        </button>
      )}
      <form onSubmit={run} className="search-bar-elite glass-heavy shadow-glow">
        {mode === "analyse" ? (
          <Brain className="ai-icon" size={22} />
        ) : (
          <Search size={22} />
        )}
        <input
          ref={input}
          aria-label="Food description"
          autoComplete="off"
          placeholder={
            mode === "search"
              ? "Search one food, e.g. mango"
              : base
                ? "e.g. double the rice"
                : "Describe your meal…"
          }
          value={query}
          disabled={busy}
          maxLength={mode === "search" ? 90 : 500}
          onChange={(e) => type(e.target.value)}
        />
        <button
          type="submit"
          aria-label="Analyse food"
          className="search-btn-circle"
          disabled={!query.trim() || busy}
        >
          {busy ? <div className="spinner-small" /> : <ArrowRight size={20} />}
        </button>
      </form>
      <p className="ag-note">
        {busy
          ? "Checking portions and food records…"
          : mode === "search"
            ? "Indian Nutrient Databank + USDA · no AI required"
            : "Common meals use INDB and USDA records. Other descriptions and selected meals go to Groq, with food lookups via USDA or optional Bon Happetee."}
      </p>
      {mode === "analyse" && !base && !busy && (
        <div className="ag-chips ag-center">
          {["2 rotis and dal", "2 eggs and a banana"].map((q) => (
            <button
              key={q}
              onClick={() => {
                type(q);
                input.current.focus();
              }}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button className="ag-link" onClick={manual}>
            Enter manually →
          </button>
        </div>
      )}
      {activeMeal?.items.length > 0 && (
        <>
          <Totals items={activeMeal.items} />
          <button
            className="ag-link"
            disabled={busy}
            onClick={() =>
              show({
                foods: activeMeal.items.map((i) => fromItem(i)),
                name: activeMeal.name,
                locked: true,
                edit: true,
              })
            }
          >
            Adjust portions
          </button>{" "}
          ·{" "}
          <button
            className="ag-link"
            onClick={() => {
              if (
                mealTemplates.some((m) => m.name === activeMeal.name) &&
                !confirm("Replace the saved meal with this name?")
              )
                return;
              setTemplates(
                [
                  { ...activeMeal, id: crypto.randomUUID() },
                  ...mealTemplates.filter((m) => m.name !== activeMeal.name),
                ].slice(0, 15),
              );
              note("Saved to your meals on this device.");
            }}
          >
            <Bookmark size={14} /> Remember meal
          </button>
        </>
      )}
      {message && <small role="status">{message}</small>}
      {!!choices.length && (
        <details className="ag-library">
          <summary>
            <RotateCcw size={15} /> Saved & recent meals{" "}
            <ChevronDown size={15} />
          </summary>
          {choices.map((m, i) => (
            <div className="ag-row" key={i}>
              <div>
                <b>{m.name}</b>
                <small>
                  {i < mealTemplates.length
                    ? "Saved"
                    : new Date(m.timestamp).toLocaleDateString()}{" "}
                  · {m.items.map((x) => x.name).join(", ")}
                </small>
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  show({
                    name: m.name,
                    foods: m.items.map((x) => fromItem(x)),
                    locked: !!activeMeal,
                  })
                }
              >
                Repeat
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  setMode("analyse");
                  select(m);
                  say("");
                  input.current.focus();
                }}
              >
                Modify
              </button>
              {i < mealTemplates.length && (
                <button
                  aria-label={"Forget " + m.name}
                  onClick={() => {
                    setTemplates(mealTemplates.filter((x) => x.id !== m.id));
                    if (base === m) select(null);
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </details>
      )}
      {review && (
        <Review initial={review} onClose={() => show(null)} onSave={commit} />
      )}
    </div>
  );
}
