import {sampleMode} from './sample'
import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Activity,
  Utensils,
  BarChart2,
  User,
  Plus,
  Flame,
  Target,
  Dumbbell,
  Edit3,
  Trash2,
  Trophy,
  Check,
  ChevronRight,
  ArrowLeft,
  Zap
} from 'lucide-react'
import { useStore } from './store'
import WorkoutLogger from './WorkoutLogger'
import WorkoutHistory from './WorkoutHistory'
import NutritionLogger from './NutritionLogger'
import './Analytics.css'
const Analytics = React.lazy(()=>import('./Analytics'))
import RoutineBuilder from './RoutineBuilder'
import MuscleHeatmap from './MuscleHeatmap'
import './App.css'
import './ExerciseSearch.css'

const TabIcon = ({ name, active, onClick, icon: Icon, label }) => (
  <button
    className={`nav-item ${active ? 'active' : ''}`}
    onClick={onClick}
  >
    <Icon size={24} color={active ? 'var(--primary)' : 'var(--text-dim)'} />
    <span className="nav-label">{label}</span>
    {active && (
      <motion.div
        layoutId="nav-pill"
        className="nav-pill"
        transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
      />
    )}
  </button>
)

const NutrientProgress = ({ id, current, goal, color, glow, icon: Icon }) => {
  const percent = Math.min(100, Math.round((current / (goal || 1)) * 100));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percent / 100) * circumference;
  const gradientId = `grad-${id}`;

  return (
    <div className="nutrient-card-premium glass">
      <div className="nutrient-header-row">
        <div className="nutrient-icon-box" style={{ background: `${color}15`, color: color }}>
          <Icon size={16} />
        </div>
        <span className="nutrient-label-premium">{id}</span>
      </div>

      <div className="nutrient-visual-section">
        <div className="nutrient-ring-box">
          <svg className="progress-ring" width="88" height="88" viewBox="0 0 88 88">
            <defs>
              <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={color} />
                <stop offset="100%" stopColor={glow} />
              </linearGradient>
            </defs>
            <circle
              className="progress-ring-circle-bg"
              stroke="rgba(255,255,255,0.03)"
              strokeWidth="6"
              fill="transparent"
              r={radius}
              cx="44"
              cy="44"
            />
            <motion.circle
              className="progress-ring-circle"
              stroke={`url(#${gradientId})`}
              strokeWidth="7"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset }}
              strokeLinecap="round"
              fill="transparent"
              r={radius}
              cx="44"
              cy="44"
              style={{ filter: `drop-shadow(0 0 6px ${color}50)` }}
              transition={{ duration: 1.5, ease: "easeOut" }}
            />
          </svg>
          <div className="nutrient-center-content">
            <span className="nutrient-percent-premium">{percent}%</span>
          </div>
        </div>
      </div>

      <div className="nutrient-footer-values">
        <span className="current-val" style={{ color: color }}>{Math.round(current)}</span>
        <span className="goal-val">/ {goal}{id === 'calories' ? '' : 'g'}</span>
      </div>
    </div>
  );
};

const App = () => {
  const [activeTab, setActiveTab] = useState('dashboard')
  const [workoutTabMode, setWorkoutTabMode] = useState('routines')
  const [isBuildingRoutine, setIsBuildingRoutine] = useState(false)
  const [routineToEdit, setRoutineToEdit] = useState(null)
  const [showFinishModal, setShowFinishModal] = useState(false)
  const [pendingWorkoutLogs, setPendingWorkoutLogs] = useState(null)
  const [workoutName, setWorkoutName] = useState('')
  const [selectedHistoryWorkout, setSelectedHistoryWorkout] = useState(null)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [confirmConfig, setConfirmConfig] = useState(null) // { title, message, onConfirm }

  const {
    userProfile,
    updateProfile,
    nutritionLog,
    workoutLog,
    logWorkout,
    routines,
    removeRoutine,
    getDailyNutrition,
    newAchievement,
    clearAchievementToast,
    getStreak,
    recalculateTargets,
    ongoingWorkout,
    clearOngoingWorkout,
    startWorkout,
    muscleFatigue,
    decayFatigue
  } = useStore()

  React.useEffect(() => {
    // Run decay check every minute
    const interval = setInterval(() => {
      decayFatigue()
    }, 60000)
    return () => clearInterval(interval)
  }, [decayFatigue])

  React.useEffect(()=>{window.scrollTo(0,0)},[activeTab])
  const dailyTotal = getDailyNutrition()

  const getNutrientGoal = (id) => {
    switch (id) {
      case 'calories': return userProfile?.dailyCaloriesGoal || 2000;
      case 'protein': return userProfile?.dailyProteinGoal || 150;
      case 'carbs': return userProfile?.dailyCarbsGoal || 250;
      case 'fat': return userProfile?.dailyFatGoal || 70;
      default: return 100;
    }
  }

  const getNutrientTheme = (id) => {
    switch (id) {
      case 'calories': return { color: '#F59E0B', glow: '#FCD34D', icon: Flame }; // Amber
      case 'protein': return { color: '#3B82F6', glow: '#60A5FA', icon: Activity }; // Blue
      case 'carbs': return { color: '#10B981', glow: '#34D399', icon: Utensils };   // Emerald
      case 'fat': return { color: '#F43F5E', glow: '#FB7185', icon: Zap };           // Rose
      default: return { color: '#94A3B8', glow: '#CBD5E1', icon: Activity };
    }
  }

  const handleFinishClick = (logs) => {
    setPendingWorkoutLogs(logs)
    setWorkoutName(`Workout ${new Date().toLocaleDateString()}`)
    setShowFinishModal(true)
  }

  const handleStartWorkout = (routineExercises = []) => {
    if (ongoingWorkout) {
      setConfirmConfig({
        title: 'Overwrite Progress?',
        message: 'You have a workout in progress. Start a new one and lose current progress?',
        onConfirm: () => {
          startWorkout(routineExercises)
          setActiveTab('workout')
        }
      })
      return
    }
    startWorkout(routineExercises)
    setActiveTab('workout')
  }

  const handleSaveWorkout = () => {
    if (!ongoingWorkout) return
    logWorkout({
      name: workoutName,
      duration: Math.max(0,Math.floor((Date.now()-ongoingWorkout.startTime)/1000)),
      exercises: ongoingWorkout.exercises
    })
    clearOngoingWorkout()
    setShowFinishModal(false)
    setPendingWorkoutLogs(null)
    setWorkoutTabMode('history')
  }

  const [globalTimer, setGlobalTimer] = useState(0)

  React.useEffect(() => {
    let interval;
    if (ongoingWorkout) {
      interval = setInterval(() => {
        setGlobalTimer(Math.floor((Date.now() - ongoingWorkout.startTime) / 1000))
      }, 1000)
    }
    return () => clearInterval(interval)
  }, [ongoingWorkout])

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="screen"
          >
            <header className="home-header">
              <div className="greeting-box">
                <h1 className="text-gradient">{userProfile.name==='User'||!userProfile.name?'Welcome': 'Hello, '+userProfile.name.split(' ')[0]}</h1>
                <p className="text-muted">{sampleMode?'Sample profile · 14 days of example data':'Your training and nutrition today.'}</p>
              </div>
              <button
                onClick={() => setActiveTab('profile')}
                className="user-badge-premium glass"
              >
                <div className="streak-mini">
                  <Flame size={14} color="#F59E0B" fill="#F59E0B" />
                  <span>{getStreak()}</span>
                </div>
                <div className="user-avatar">
                  {userProfile?.name?.charAt(0) || <User size={16} />}
                </div>
              </button>
            </header>

            <a className="ag-sample" href={sampleMode?'?demo=0':'?demo=1'}>{sampleMode?'Exit sample · Return to my profile':'Explore a sample profile'} <span>→</span></a>
            <section className="dashboard-nutrient-grid">
              {(userProfile?.trackedNutrients || ['calories', 'protein', 'carbs', 'fat']).map(id => {
                const theme = getNutrientTheme(id);
                return (
                  <NutrientProgress
                    key={id}
                    id={id}
                    current={dailyTotal[id] || 0}
                    goal={getNutrientGoal(id)}
                    color={theme.color}
                    glow={theme.glow}
                    icon={theme.icon}
                  />
                );
              })}
            </section>

            <MuscleHeatmap />

            <section className="action-section">
              <h2 className="section-title">Quick Actions</h2>
              <div className="quick-actions">
                <button className="btn-secondary glass" onClick={() => setActiveTab('nutrition')}>
                  <Plus size={20} />
                  Log Meal
                </button>
                <button className="btn-primary" onClick={() => ongoingWorkout?setActiveTab("workout"):handleStartWorkout([])}>
                  <Plus size={20} />
                  {ongoingWorkout?"Resume workout":"Start Workout"}
                </button>
              </div>
            </section>
          </motion.div>
        )
      case 'workout':
        return (
          <motion.div
            key="workout"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="screen"
          >
            {ongoingWorkout ? (
              <WorkoutLogger
                onCancel={() => setShowCancelModal(true)}
                onFinish={handleFinishClick}
              />
            ) : (
              <div className="workout-hub">
                <div className="segmented-tabs glass">
                  <button className={`seg-tab ${workoutTabMode === 'routines' ? 'active' : ''}`} onClick={() => setWorkoutTabMode('routines')}>ROUTINES</button>
                  <button className={`seg-tab ${workoutTabMode === 'history' ? 'active' : ''}`} onClick={() => setWorkoutTabMode('history')}>HISTORY</button>
                </div>

                {workoutTabMode === 'routines' ? (
                  <>
                    <div className="hub-section">
                      <h2 className="section-title">Quick Start</h2>
                      <button className="empty-workout-btn glass" onClick={() => handleStartWorkout([])}>
                        <Plus size={20} /> Start Empty Workout
                      </button>
                    </div>

                    <div className="hub-section">
                      <div className="section-header-row">
                        <h2 className="section-title">My Routines</h2>
                        <button className="text-btn-small" onClick={() => { setRoutineToEdit(null); setIsBuildingRoutine(true); }}>+ Create</button>
                      </div>
                      <div className="routines-grid">
                        {routines.map(routine => (
                          <div key={routine.id} className="routine-card glass">
                            <div className="routine-content-left">
                              <h3>{routine.name}</h3>
                              <p className="exercises-preview">{routine.exercises.map(ex => typeof ex === 'string' ? ex : (ex?.name || 'Unknown')).join(', ')}</p>
                            </div>
                            <div className="routine-actions-right">
                              <button className="routine-start-btn" onClick={() => handleStartWorkout(routine.exercises.map(ex => typeof ex === 'string' ? ex : ex.name))}>Start</button>
                              <div className="routine-tools">
                                <button className="tool-btn" onClick={() => { setRoutineToEdit(routine); setIsBuildingRoutine(true); }}><Edit3 size={14} /></button>
                                <button className="tool-btn delete" onClick={() => {
                                  setConfirmConfig({
                                    title: 'Delete Routine?',
                                    message: `Are you sure you want to delete "${routine.name}"? This cannot be undone.`,
                                    onConfirm: () => removeRoutine(routine.id)
                                  })
                                }}>
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : selectedHistoryWorkout ? (
                  <div className="workout-detail-view">
                    <button className="text-btn-back" onClick={() => setSelectedHistoryWorkout(null)}>← Back to History</button>
                    <div className="detail-header">
                      <h2 className="section-title">{selectedHistoryWorkout.name}</h2>
                      <p className="detail-date">{new Date(selectedHistoryWorkout.timestamp).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
                    </div>
                    <div className="detail-exercises">
                      {selectedHistoryWorkout.exercises.map((ex, i) => (
                        <div key={i} className="detail-exercise-card glass">
                          <h3>{ex.name}</h3>
                          <div className="detail-sets-grid">
                            <div className="set-header">SET</div><div className="set-header">WEIGHT</div><div className="set-header">REPS</div>
                            {ex.sets.map((set, si) => (
                              <React.Fragment key={set.id}><div className="set-val">{si + 1}</div><div className="set-val">{set.weight || '0'} kg</div><div className="set-val">{set.reps || '0'}</div></React.Fragment>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <WorkoutHistory workoutLog={workoutLog} onSelectWorkout={setSelectedHistoryWorkout} />
                )}
              </div>
            )}
          </motion.div>
        )
      case 'nutrition':
        return (
          <motion.div key="nutrition" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="screen">
            <NutritionLogger />
          </motion.div>
        )
      case 'analytics':
        return (
          <motion.div key="analytics" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="screen">
            <React.Suspense fallback={<p role="status">Loading your progress…</p>}><Analytics /></React.Suspense>
          </motion.div>
        )
      case 'profile':
        return (
          <div className="profile-screen" style={{ paddingBottom: '120px' }}>
            <header className="screen-header">
              <button className="text-btn-back" onClick={() => setActiveTab('dashboard')} style={{ marginBottom: '16px' }}>
                <ArrowLeft size={18} /> Back
              </button>
              <h1 className="screen-title">Profile & Goals</h1>
              <p className="text-muted">Personalize your fitness targets</p>
            </header>
            <div className="profile-content">
              <div className="settings-card glass premium-card">
                <div className="settings-section">
                  <h3 className="settings-section-title">Biometrics</h3>
                  <div className="settings-grid">
                    <div className="form-group premium">
                      <label>Name</label>
                      <input
                        value={userProfile.name}
                        onChange={e => updateProfile({ name: e.target.value })}
                        placeholder="Your Name"
                      />
                    </div>
                    <div className="form-grid-row">
                      <div className="form-group premium">
                        <label>Age</label>
                        <input
                          type="number"
                          value={userProfile.age}
                          onChange={e => updateProfile({ age: parseInt(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="form-group premium">
                        <label>Gender</label>
                        <select
                          value={userProfile.gender}
                          onChange={e => updateProfile({ gender: e.target.value })}
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                    </div>
                    <div className="form-grid-row">
                      <div className="form-group premium">
                        <label>Weight (kg)</label>
                        <input
                          type="number"
                          value={userProfile.weight}
                          onChange={e => updateProfile({ weight: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                      <div className="form-group premium">
                        <label>Height (cm)</label>
                        <input
                          type="number"
                          value={userProfile.height}
                          onChange={e => updateProfile({ height: parseFloat(e.target.value) || 0 })}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="settings-section">
                  <h3 className="settings-section-title">Activity & Goals</h3>
                  <div className="settings-grid">
                    <div className="form-group premium">
                      <label>Activity Level</label>
                      <select
                        value={userProfile.activityLevel}
                        onChange={e => updateProfile({ activityLevel: e.target.value })}
                      >
                        <option value="sedentary">Sedentary</option>
                        <option value="light">Lightly Active</option>
                        <option value="moderate">Moderately Active</option>
                        <option value="active">Very Active</option>
                        <option value="extra">Extra Active</option>
                      </select>
                    </div>
                    <div className="form-group premium">
                      <label>Primary Goal</label>
                      <select
                        value={userProfile.goal}
                        onChange={e => updateProfile({ goal: e.target.value })}
                      >
                        <option value="maintain">Maintain Weight</option>
                        <option value="cut">Lose Weight (Cut)</option>
                        <option value="bulk">Gain Muscle (Bulk)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button className="btn-primary ripple-btn" onClick={() => { recalculateTargets(); setActiveTab('dashboard'); }}>
                  Calculate estimated targets
                </button>
              </div>

              <div className="settings-card glass premium-card" style={{ marginTop: '20px' }}>
                <h3 className="settings-section-title">Manual Targets</h3>
                <div className="form-grid-2">
                  <div className="form-group premium">
                    <label>Calories</label>
                    <input type="number" inputMode="numeric" value={userProfile.dailyCaloriesGoal} onChange={e => updateProfile({ dailyCaloriesGoal: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="form-group premium">
                    <label>Protein (g)</label>
                    <input type="number" inputMode="numeric" value={userProfile.dailyProteinGoal} onChange={e => updateProfile({ dailyProteinGoal: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="form-group premium">
                    <label>Carbs (g)</label>
                    <input type="number" inputMode="numeric" value={userProfile.dailyCarbsGoal} onChange={e => updateProfile({ dailyCarbsGoal: parseInt(e.target.value) || 0 })} />
                  </div>
                  <div className="form-group premium">
                    <label>Fat (g)</label>
                    <input type="number" inputMode="numeric" value={userProfile.dailyFatGoal} onChange={e => updateProfile({ dailyFatGoal: parseInt(e.target.value) || 0 })} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      default: return null
    }
  }

  return (
    <div className="app-container">
      {sampleMode&&activeTab!=='dashboard'&&<a className="ag-sample" href="?demo=0">Sample data <span>Exit sample ↗</span></a>}
      <AnimatePresence mode="wait">
        {renderContent()}
      </AnimatePresence>

      <AnimatePresence>
        {activeTab !== 'workout' && ongoingWorkout && (
          <motion.div
            initial={{ y: 50, x: '-50%', opacity: 0 }}
            animate={{ y: 0, x: '-50%', opacity: 1 }}
            exit={{ y: 50, x: '-50%', opacity: 0 }}
            className="ongoing-workout-widget-oval"
            onClick={() => setActiveTab('workout')}
          >
            <div className="widget-left">
              <div className="blink-dot"></div>
              <div className="widget-timer-box">
                <span className="widget-label">{ongoingWorkout.name}</span>
                <span className="widget-time">{formatTime(globalTimer)}</span>
              </div>
            </div>
            <div className="widget-right">
              <ChevronRight size={18} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="bottom-nav glass">
        <TabIcon name="dashboard" label="Home" icon={Activity} active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
        <TabIcon name="workout" label="Workouts" icon={Dumbbell} active={activeTab === 'workout'} onClick={() => setActiveTab('workout')} />
        <TabIcon name="nutrition" label="Nutrition" icon={Utensils} active={activeTab === 'nutrition'} onClick={() => setActiveTab('nutrition')} />
        <TabIcon name="analytics" label="Stats" icon={BarChart2} active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} />
      </nav>

      <AnimatePresence>
        {isBuildingRoutine && (
          <RoutineBuilder routineToEdit={routineToEdit} onSave={() => setIsBuildingRoutine(false)} onBack={() => setIsBuildingRoutine(false)} />
        )}

        {showCancelModal && (
          <div className="modal-overlay glass-heavy">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="confirm-modal glass">
              <h3>Cancel Workout?</h3>
              <p>Are you sure you want to quit? All progress in this session will be lost forever.</p>
              <div className="modal-actions">
                <button className="btn-text" onClick={() => setShowCancelModal(false)}>Keep Going</button>
                <button className="btn-primary delete-confirm" onClick={() => { clearOngoingWorkout(); setShowCancelModal(false); }}>Yes, Cancel</button>
              </div>
            </motion.div>
          </div>
        )}

        {showFinishModal && (
          <div className="modal-overlay glass-heavy">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="confirm-modal glass">
              <h3>Finish Workout</h3>
              <p>Great session! Give your workout a name:</p>
              <input type="text" value={workoutName} onChange={(e) => setWorkoutName(e.target.value)} className="modal-input" autoFocus />
              <div className="modal-actions">
                <button className="btn-text" onClick={() => setShowFinishModal(false)}>Cancel</button>
                <button className="btn-primary" onClick={handleSaveWorkout}>Save Workout</button>
              </div>
            </motion.div>
          </div>
        )}

        {confirmConfig && (
          <div className="modal-overlay glass-heavy" style={{ zIndex: 9999 }}>
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="confirm-modal glass">
              <h3>{confirmConfig.title}</h3>
              <p>{confirmConfig.message}</p>
              <div className="modal-actions">
                <button className="btn-text" onClick={() => setConfirmConfig(null)}>Cancel</button>
                <button className="btn-primary" onClick={() => { confirmConfig.onConfirm(); setConfirmConfig(null); }}>Confirm</button>
              </div>
            </motion.div>
          </div>
        )}

        {newAchievement && (
          <motion.div initial={{ y: 100, x: '-50%', opacity: 0 }} animate={{ y: 0, x: '-50%', opacity: 1 }} exit={{ y: 100, x: '-50%', opacity: 0 }} className="achievement-toast glass-heavy" onClick={clearAchievementToast}>
            <div className="toast-icon"><Trophy color="var(--primary)" size={32} /></div>
            <div className="toast-content">
              <span className="toast-label">Achievement Unlocked!</span>
              <h4 className="toast-title">{newAchievement.name}</h4>
              <p className="toast-desc">{newAchievement.desc}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
