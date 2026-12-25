import {sampleMode,seed} from './sample'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useStore = create(
    persist(
        (set, get) => ({
            // State
            routines: [
                { id: 1, name: 'Push Day', exercises: ['Bench Press', 'Shoulder Press', 'Tricep Pushdowns'] },
                { id: 2, name: 'Pull Day', exercises: ['Deadlifts', 'Pull Ups', 'Bicep Curls'] },
                { id: 3, name: 'Leg Day', exercises: ['Squats', 'Leg Press', 'Calf Raises'] }
            ],
            ongoingWorkout: null, // { name: '', exercises: [], startTime: null }
            userProfile: {
                name: 'User',
                age: 25,
                gender: 'male',
                weight: 70,
                height: 175,
                activityLevel: 'moderate',
                goal: 'maintain',
                dailyProteinGoal: 150,
                dailyCaloriesGoal: 2500,
                dailyCarbsGoal: 300,
                dailyFatGoal: 80,
                trackedNutrients: ['calories', 'protein'],
                defaultRestTime: 120
            },
            workoutLog: [],
            nutritionLog: [],
            customFoods: [],
            savedDishes: [],
            mealTemplates: [],setTemplates: mealTemplates=>set({mealTemplates}),
            activeMeal: null,
            exerciseConfigs: {},
            muscleFatigue: {
                // { value: 0..1, lastUpdated: timestamp }
                abs: { v: 0, t: Date.now() },
                chest: { v: 0, t: Date.now() },
                shoulders: { v: 0, t: Date.now() },
                traps: { v: 0, t: Date.now() },
                biceps: { v: 0, t: Date.now() },
                triceps: { v: 0, t: Date.now() },
                forearms: { v: 0, t: Date.now() },
                quads: { v: 0, t: Date.now() },
                hamstrings: { v: 0, t: Date.now() },
                glutes: { v: 0, t: Date.now() },
                calves: { v: 0, t: Date.now() },
                back_middle: { v: 0, t: Date.now() },
                back_lower: { v: 0, t: Date.now() },
                lats: { v: 0, t: Date.now() }
            },
            unlockedAchievements: [],
            newAchievement: null,

            // Actions
            updateProfile: (data) => set((state) => ({
                userProfile: { ...state.userProfile, ...data }
            })),

            recalculateTargets: () => set((state) => {
                const { age, gender, weight, height, activityLevel, goal } = state.userProfile
                let bmr = (10 * weight) + (6.25 * height) - (5 * age)
                bmr += gender === 'male' ? 5 : -161
                const multipliers = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, extra: 1.9 }
                const tdee = bmr * (multipliers[activityLevel] || 1.2)
                let targetCalories = tdee
                if (goal === 'cut') targetCalories -= 500
                else if (goal === 'bulk') targetCalories += 300
                const protein = Math.round(weight * (goal === 'cut' ? 2.2 : 1.8))
                const fat = Math.round(weight * (goal === 'cut' ? 0.8 : 1.0))
                const carbs = Math.max(0, Math.round((targetCalories - (protein * 4) - (fat * 9)) / 4))
                return {
                    userProfile: { ...state.userProfile, dailyCaloriesGoal: Math.round(targetCalories), dailyProteinGoal: Math.round(protein), dailyCarbsGoal: Math.round(carbs), dailyFatGoal: Math.round(fat) }
                }
            }),

            getStreak: () => {
                const logs = get().workoutLog
                if (!logs || logs.length === 0) return 0
                const uniqueDates = new Set(logs.map(l => new Date(l.timestamp).setHours(0, 0, 0, 0)))
                let streak = 0
                let checkDate = new Date().setHours(0, 0, 0, 0)
                if (uniqueDates.has(checkDate)) {
                    streak++
                    checkDate -= 86400000
                } else {
                    checkDate -= 86400000
                    if (!uniqueDates.has(checkDate)) return 0
                }
                while (uniqueDates.has(checkDate)) {
                    streak++
                    checkDate -= 86400000
                }
                return streak
            },

            logWorkout: (workout) => {
                set((state) => {
                    const newLog = [{ ...workout, id: Date.now(), timestamp: Date.now() }, ...state.workoutLog]
                    const currentFatigue = { ...state.muscleFatigue }
                    const now = Date.now()

                    // Recovery Factor based on goal/activity (Redundancy check)
                    const recoveryMultiplier = state.userProfile?.goal === 'bulk' ? 1.1 : 0.9

                    workout.exercises.forEach(ex => {
                        const volume = ex.sets.reduce((s, set) => s + (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0), 0)

                        // Scientific Categorization Logic
                        const mappings = {
                            abdominals: 'abs', hamstrings: 'hamstrings', calves: 'calves', glutes: 'glutes',
                            quadriceps: 'quads', biceps: 'biceps', triceps: 'triceps', shoulders: 'shoulders',
                            chest: 'chest', 'middle back': 'back_middle', lats: 'lats', forearms: 'forearms',
                            'lower back': 'back_lower', traps: 'traps', adductors: 'quads', abductors: 'glutes', neck: 'traps'
                        }

                        const updateMuscle = (muscleName, impact) => {
                            const internalName = mappings[muscleName] || mappings[muscleName.toLowerCase()]
                            if (internalName && currentFatigue[internalName]) {
                                // 10,000kg = 1.0 fatigue unit (Threshold)
                                const addedFatigue = (volume * impact) / 10000
                                currentFatigue[internalName].v = Math.min(1.5, currentFatigue[internalName].v + addedFatigue)
                                currentFatigue[internalName].t = now
                            }
                        }

                        if (ex.primaryMuscles?.length > 0) {
                            ex.primaryMuscles.forEach(m => updateMuscle(m, 1.0))
                            ex.secondaryMuscles?.forEach(m => updateMuscle(m, 0.4))
                        } else {
                            // Redundancy: Keyword Mapping Fallback
                            const name = ex.name.toLowerCase()
                            if (name.includes('bench') || name.includes('chest')) updateMuscle('chest', 1.0)
                            else if (name.includes('row') || name.includes('pull') || name.includes('deadlift')) updateMuscle('middle back', 1.0)
                            else if (name.includes('squat') || name.includes('leg')) updateMuscle('quadriceps', 1.0)
                            else if (name.includes('press') || name.includes('delt')) updateMuscle('shoulders', 1.0)
                            else if (name.includes('curl') || name.includes('bicep')) updateMuscle('biceps', 1.0)
                            else if (name.includes('tricep') || name.includes('extension')) updateMuscle('triceps', 1.0)
                        }
                    })
                    return { workoutLog: newLog, muscleFatigue: currentFatigue }
                })
                get().checkAchievements()
            },

            decayFatigue: () => {
                set((state) => {
                    const now = Date.now()
                    const updatedFatigue = { ...state.muscleFatigue }
                    let changed = false

                    Object.keys(updatedFatigue).forEach(m => {
                        const muscle = updatedFatigue[m]
                        const hoursSince = (now - muscle.t) / (1000 * 60 * 60)
                        if (hoursSince > 0.5 && muscle.v > 0) {
                            // Recover fully in 48 hours (constant linear decay for now)
                            const recoveryRate = 1 / 48
                            const recovery = hoursSince * recoveryRate
                            muscle.v = Math.max(0, muscle.v - recovery)
                            muscle.t = now
                            changed = true
                        }
                    })

                    return changed ? { muscleFatigue: updatedFatigue } : state
                })
            },

            removeWorkout: (id) => {
                set((state) => {
                    const workoutToDelete = state.workoutLog.find(w => w.id === id)
                    if (!workoutToDelete) return state

                    const updatedFatigue = { ...state.muscleFatigue }
                    const mappings = {
                        abdominals: 'abs', hamstrings: 'hamstrings', calves: 'calves', glutes: 'glutes',
                        quadriceps: 'quads', biceps: 'biceps', triceps: 'triceps', shoulders: 'shoulders',
                        chest: 'chest', 'middle back': 'back_middle', lats: 'lats', forearms: 'forearms',
                        'lower back': 'back_lower', traps: 'traps', adductors: 'quads', abductors: 'glutes', neck: 'traps'
                    }

                    workoutToDelete.exercises.forEach(ex => {
                        const volume = ex.sets.reduce((s, set) => s + (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0), 0)

                        const reverseMuscle = (muscleName, impact) => {
                            const internalName = mappings[muscleName] || mappings[muscleName.toLowerCase()]
                            if (internalName && updatedFatigue[internalName]) {
                                const subtractFatigue = (volume * impact) / 10000
                                updatedFatigue[internalName].v = Math.max(0, updatedFatigue[internalName].v - subtractFatigue)
                            }
                        }

                        if (ex.primaryMuscles?.length > 0) {
                            ex.primaryMuscles.forEach(m => reverseMuscle(m, 1.0))
                            ex.secondaryMuscles?.forEach(m => reverseMuscle(m, 0.4))
                        } else {
                            const name = ex.name.toLowerCase()
                            if (name.includes('bench') || name.includes('chest')) reverseMuscle('chest', 1.0)
                            else if (name.includes('row') || name.includes('pull') || name.includes('deadlift')) reverseMuscle('middle back', 1.0)
                            else if (name.includes('squat') || name.includes('leg')) reverseMuscle('quadriceps', 1.0)
                            else if (name.includes('press') || name.includes('delt')) reverseMuscle('shoulders', 1.0)
                            else if (name.includes('curl') || name.includes('bicep')) reverseMuscle('biceps', 1.0)
                            else if (name.includes('tricep') || name.includes('extension')) reverseMuscle('triceps', 1.0)
                        }
                    })

                    return {
                        workoutLog: state.workoutLog.filter(w => w.id !== id),
                        muscleFatigue: updatedFatigue
                    }
                })
                get().checkAchievements()
            },

            getExerciseHistory: (exerciseName) => {
                const logs = get().workoutLog
                const history = []
                logs.forEach(w => {
                    const ex = w.exercises.find(e => e.name === exerciseName)
                    if (ex) {
                        const bestSet = ex.sets.reduce((prev, curr) => (parseFloat(prev.weight) || 0) > (parseFloat(curr.weight) || 0) ? prev : curr, { weight: 0 })
                        history.push({
                            date: new Date(w.timestamp).toLocaleDateString(),
                            weight: bestSet.weight || 5,
                            reps: bestSet.reps || 0,
                            volume: ex.sets.reduce((s, set) => s + (parseFloat(set.weight) * parseInt(set.reps) || 0), 0)
                        })
                    }
                })
                const result = history.slice(0, 3)
                while (result.length < 3) result.push({ date: 'N/A', weight: 5, reps: 0, volume: 0 })
                return result
            },

            checkPR: (exerciseName, weight) => {
                const logs = get().workoutLog
                const allWeights = logs.flatMap(w => w.exercises.filter(e => e.name === exerciseName).flatMap(e => e.sets.map(s => parseFloat(s.weight) || 0)))
                const maxWeight = Math.max(0, ...allWeights)
                return weight > maxWeight && maxWeight > 0
            },

            startMeal: (name,day) => set({ activeMeal: { name,day,items: [] } }),
            updateActiveMeal: (data) => set((state) => ({ activeMeal: state.activeMeal ? { ...state.activeMeal, ...data } : null })),
            cancelActiveMeal: () => set({ activeMeal: null }),
            addToActiveMeal: (item) => set((state) => ({ activeMeal: state.activeMeal ? { ...state.activeMeal, items: [...state.activeMeal.items, { ...item, id: crypto.randomUUID() }] } : null })),
            removeFromActiveMeal: (itemId) => set((state) => ({ activeMeal: state.activeMeal ? { ...state.activeMeal, items: state.activeMeal.items.filter(i => i.id !== itemId) } : null })),
            saveActiveMeal: (customTimestamp = null) => {
                set((state) => {
                    if (!state.activeMeal || state.activeMeal.items.length === 0) return state
                    const totalProtein = Math.round(state.activeMeal.items.reduce((s, i) => s + (i.protein || 0), 0))
                    const totalCalories = Math.round(state.activeMeal.items.reduce((s, i) => s + (i.calories || 0), 0))
                    const totalCarbs = Math.round(state.activeMeal.items.reduce((s, i) => s + (i.carbs || 0), 0))
                    const totalFat = Math.round(state.activeMeal.items.reduce((s, i) => s + (i.fat || 0), 0))
                    const newLoggedMeal = { ...state.activeMeal, id: Date.now(), timestamp: customTimestamp || Date.now(), totalProtein, totalCalories, totalCarbs, totalFat }
                    return { nutritionLog: [...state.nutritionLog, newLoggedMeal], activeMeal: null }
                })
                get().checkAchievements()
            },

            updateMeal: (updatedMeal) => {
                set((state) => {
                    const totalProtein = Math.round(updatedMeal.items.reduce((s, i) => s + (i.protein || 0), 0))
                    const totalCalories = Math.round(updatedMeal.items.reduce((s, i) => s + (i.calories || 0), 0))
                    const totalCarbs = Math.round(updatedMeal.items.reduce((s, i) => s + (i.carbs || 0), 0))
                    const totalFat = Math.round(updatedMeal.items.reduce((s, i) => s + (i.fat || 0), 0))
                    const meal = { ...updatedMeal, totalProtein, totalCalories, totalCarbs, totalFat }
                    return { nutritionLog: state.nutritionLog.map(m => m.id === meal.id ? meal : m) }
                })
                get().checkAchievements()
            },

            removeMeal: (mealId) => {
                set((state) => ({ nutritionLog: state.nutritionLog.filter(m => m.id !== mealId) }))
                get().checkAchievements()
            },
            saveCustomFood: (food) => set((state) => ({ customFoods: [food, ...state.customFoods].slice(0, 50) })),
            addSavedDish: (dish) => set((state) => ({ savedDishes: [{ ...dish, id: Date.now() }, ...state.savedDishes] })),
            removeSavedDish: (id) => set((state) => ({ savedDishes: state.savedDishes.filter(d => d.id !== id) })),

            checkAchievements: () => {
                const state = get()
                const milestones = [
                    { id: 'first_workout', name: 'First Steps', desc: 'Logged your first workout!', condition: () => state.workoutLog.length >= 1 },
                    { id: 'consistency_3', name: 'Habit Builder', desc: 'Logged 3 workouts!', condition: () => state.workoutLog.length >= 3 },
                    { id: 'consistency_10', name: 'Iron Veteran', desc: 'Logged 10 workouts!', condition: () => state.workoutLog.length >= 10 },
                    { id: 'protein_pro', name: 'Protein Pro', desc: 'Logged a single meal with 50g+ protein!', condition: () => state.nutritionLog.some(m => m.totalProtein >= 50) },
                    { id: 'volume_10k', name: 'Volume Warrior', desc: 'Accumulated 10,000kg total volume!', condition: () => state.workoutLog.reduce((acc, w) => acc + (w.exercises || []).reduce((eAcc, ex) => eAcc + (ex.sets || []).reduce((sAcc, s) => sAcc + (Number(s.weight) * Number(s.reps) || 0), 0), 0), 0) >= 10000 }
                ]

                const currentlyMet = milestones.filter(m => m.condition()).map(m => m.id)
                const existing = state.unlockedAchievements || []

                // Identify truly new ones to show a toast
                const newlyUnlockedId = currentlyMet.find(id => !existing.includes(id))

                if (newlyUnlockedId) {
                    const achievement = milestones.find(m => m.id === newlyUnlockedId)
                    set({
                        unlockedAchievements: currentlyMet,
                        newAchievement: achievement
                    })
                    setTimeout(() => set({ newAchievement: null }), 5000)
                } else if (JSON.stringify(currentlyMet) !== JSON.stringify(existing)) {
                    // Just a sync/re-lock (e.g. after deletion)
                    set({ unlockedAchievements: currentlyMet })
                }
            },

            clearAchievementToast: () => set({ newAchievement: null }),
            getDailyNutrition: () => {
                const logs = get().nutritionLog
                const today = new Date().setHours(0, 0, 0, 0)
                return logs.filter(meal => new Date(meal.timestamp).setHours(0, 0, 0, 0) === today).reduce((acc, meal) => ({
                    protein: acc.protein + (meal.totalProtein || 0),
                    calories: acc.calories + (meal.totalCalories || 0),
                    carbs: acc.carbs + (meal.totalCarbs || 0),
                    fat: acc.fat + (meal.totalFat || 0)
                }), { protein: 0, calories: 0, carbs: 0, fat: 0 })
            },
            clearLogs: () => set({ workoutLog: [], nutritionLog: [] }),

            addRoutine: (routine) => set((state) => ({ routines: [...state.routines, { ...routine, id: Date.now() }] })),
            removeRoutine: (id) => set((state) => ({ routines: state.routines.filter(r => r.id !== id) })),
            updateRoutine: (id, updatedRoutine) => set((state) => ({ routines: state.routines.map(r => r.id === id ? { ...updatedRoutine, id } : r) })),
            updateExerciseConfig: (exerciseName, config) => set((state) => ({
                exerciseConfigs: { ...state.exerciseConfigs, [exerciseName]: { ...(state.exerciseConfigs[exerciseName] || {}), ...config } }
            })),

            // Ongoing Workout Actions
            startWorkout: (initialExercises = []) => set({
                ongoingWorkout: {
                    name: `Workout ${new Date().toLocaleDateString()}`,
                    exercises: initialExercises.map(exName => ({
                        workoutExId: Date.now() + Math.random(),
                        name: exName,
                        sets: [{ id: Date.now() + Math.random(), weight: '', reps: '', completed: false, type: 'normal' }],
                        supersetId: null
                    })),
                    startTime: Date.now()
                }
            }),
            updateOngoingWorkout: (update) => set(state => ({
                ongoingWorkout: state.ongoingWorkout ? { ...state.ongoingWorkout, ...update } : null
            })),
            clearOngoingWorkout: () => set({ ongoingWorkout: null })
        }),
        { name: sampleMode?'fitness-sample-v1':'fitness-store' }
    )
)

seed(useStore)
