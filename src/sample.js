export const sampleMode =
  new URLSearchParams(location.search).get("demo") === "1";
export function seed(store) {
  if (!sampleMode || store.getState().sampleReady) return;
  const state = store.getState(),
    nutritionLog = [],
    workoutLog = [];
  for (let day = 13; day >= 0; day--) {
    const date = new Date();
    date.setDate(date.getDate() - day);
    const timestamp = date.setHours(8, 0, 0, 0);
    const meals = [
      [
        "Breakfast",
        [
          ["Oats", 160, 6, 28, 3],
          ["Milk", 120, 8, 12, 4],
          ["Banana", 90, 1, 23, 0],
        ],
      ],
      [
        "Lunch",
        [
          ["Rajma", 285, 15, 42, 6],
          ["Rice", 260, 5, 57, 1],
        ],
      ],
      ["Dinner", [["Paneer wrap", 480, 27, 47, 20]]],
    ];
    for (const [index, [name, lines]] of meals.entries()) {
      if (!day && index === 2) continue;
      const items = lines.map(([name, calories, protein, carbs, fat], i) => ({
        id: i + 1,
        name,
        unit: " serving",
        amount: 1,
        sample: true,
        calories,
        protein,
        carbs,
        fat,
      }));
      if (day % 2 === 0 && index === 0)
        items.push({
          id: 4,
          name: "Eggs",
          amount: 1,
          unit: " serving",
          sample: true,
          calories: 144,
          protein: 13,
          carbs: 1,
          fat: 10,
        });
      const sums = (k) => items.reduce((s, i) => s + i[k], 0);
      const id = day
        ? timestamp + index * 5 * 3600000
        : Date.now() - 60000 * (2 - index);
      nutritionLog.push({
        id,
        timestamp: id,
        name,
        items,
        totalCalories: sums("calories"),
        totalProtein: sums("protein"),
        totalCarbs: sums("carbs"),
        totalFat: sums("fat"),
      });
    }
    if (day % 2 === 1) {
      const routine = state.routines[day % 3];
      workoutLog.unshift({
        name: routine.name,
        id: timestamp,
        timestamp,
        duration: 1800,
        exercises: routine.exercises.map((name, j) => ({
          name,
          sets: [1, 2, 3].map((id) => ({
            id,
            completed: true,
            weight: 40 - j * 10 - day,
            reps: 10,
            rpe: 7,
            type: "normal",
          })),
        })),
      });
    }
  }
  store.setState({
    sampleReady: true,
    userProfile: { ...state.userProfile, name: "Aarav" },
    workoutLog,
    nutritionLog,
    unlockedAchievements: ["first_workout", "consistency_3"],
    muscleFatigue: {
      ...state.muscleFatigue,
      lats: { v: 0.68, t: Date.now() },
      biceps: { v: 0.43, t: Date.now() },
      back_middle: { v: 0.52, t: Date.now() },
    },
  });
}
