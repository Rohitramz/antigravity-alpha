import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Timer, Plus, Check, MoreVertical, X, ChevronDown,
    ChevronUp, Settings, Trash2, History, Trophy, Link
} from 'lucide-react'
import ExerciseSearch from './ExerciseSearch'
import { useStore } from './store'
import confetti from 'canvas-confetti'
import './WorkoutLogger.css'

const WorkoutLogger = ({ onCancel, onFinish }) => {
    const {
        ongoingWorkout,
        updateOngoingWorkout,
        userProfile,
        exerciseConfigs,
        updateExerciseConfig,
        getExerciseHistory,
        checkPR
    } = useStore()

    const exercises = ongoingWorkout?.exercises || []
    const setExercises = (newExs) => {
        if (typeof newExs === 'function') {
            updateOngoingWorkout({ exercises: newExs(exercises) })
        } else {
            updateOngoingWorkout({ exercises: newExs })
        }
    }

    const startTime = ongoingWorkout?.startTime || Date.now()
    const [timer, setTimer] = useState(Math.floor((Date.now() - startTime) / 1000))
    const [isAddingExercise, setIsAddingExercise] = useState(false)
    const [activeSetMenu, setActiveSetMenu] = useState(null)
    const [activeExMenu, setActiveExMenu] = useState(null)
    const [restTimer, setRestTimer] = useState({ remaining: 0, isActive: false, total: 0 })
    const [showHistory, setShowHistory] = useState({})
    const defaultRestTime = userProfile?.defaultRestTime || 120
    const [prAlert, setPrAlert] = useState(null)

    useEffect(() => {
        const interval = setInterval(() => {
            setTimer(Math.floor((Date.now() - startTime) / 1000))
        }, 1000)
        return () => clearInterval(interval)
    }, [startTime])

    useEffect(() => {
        let interval
        if (restTimer.isActive && restTimer.remaining > 0) {
            interval = setInterval(() => {
                setRestTimer(prev => ({ ...prev, remaining: prev.remaining - 1 }))
            }, 1000)
        } else if (restTimer.remaining === 0 && restTimer.isActive) {
            setRestTimer(prev => ({ ...prev, isActive: false }))
            if (navigator.vibrate) navigator.vibrate([200, 100, 200])
        }
        return () => clearInterval(interval)
    }, [restTimer.isActive, restTimer.remaining])

    const addRestTime = (seconds) => {
        setRestTimer(prev => ({
            ...prev,
            remaining: prev.remaining + seconds,
            total: prev.total + seconds
        }))
    }

    const skipRest = () => {
        setRestTimer({ remaining: 0, isActive: false, total: 0 })
    }

    const totalVolume = exercises.reduce((acc, ex) => {
        return acc + ex.sets.reduce((sAcc, s) => {
            if (s.completed && s.weight && s.reps) {
                return sAcc + (parseFloat(s.weight) * parseInt(s.reps))
            }
            return sAcc
        }, 0)
    }, 0)

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60)
        const secs = seconds % 60
        return `${mins}:${secs.toString().padStart(2, '0')} `
    }

    const addExercise = (ex) => {
        setExercises([...exercises, {
            ...ex,
            workoutExId: Date.now(),
            sets: [{ id: Date.now(), weight: '', reps: '', rpe: '', completed: false, type: 'normal' }],
            restTime: exerciseConfigs[ex.name]?.restTime || null,
            supersetId: null
        }])
        setIsAddingExercise(false)
    }

    const toggleSuperset = (fromId, toId) => {
        setExercises(prev => {
            const fromEx = prev.find(e => e.workoutExId === fromId)
            const toEx = prev.find(e => e.workoutExId === toId)
            const existingSid = fromEx?.supersetId || toEx?.supersetId || Date.now()

            return prev.map(ex => {
                if (ex.workoutExId === fromId || ex.workoutExId === toId) {
                    return { ...ex, supersetId: existingSid }
                }
                return ex
            })
        })
        setActiveExMenu(null)
    }

    const unlinkExercise = (workoutExId) => {
        setExercises(prev => {
            const exToUnlink = prev.find(e => e.workoutExId === workoutExId)
            const sid = exToUnlink?.supersetId
            if (!sid) return prev

            const updated = prev.map(ex => {
                if (ex.workoutExId === workoutExId) return { ...ex, supersetId: null }
                return ex
            })

            // If only one (or zero) exercises remain in that group, fully dissolve the group
            const remainingInGroup = updated.filter(ex => ex.supersetId === sid)
            if (remainingInGroup.length < 2) {
                return updated.map(ex => ex.supersetId === sid ? { ...ex, supersetId: null } : ex)
            }
            return updated
        })
        setActiveExMenu(null)
    }

    const removeExercise = (workoutExId) => {
        setExercises(prev => {
            const exToRemove = prev.find(e => e.workoutExId === workoutExId)
            const sid = exToRemove?.supersetId
            const filtered = prev.filter(ex => ex.workoutExId !== workoutExId)

            if (sid) {
                const remainingInGroup = filtered.filter(ex => ex.supersetId === sid)
                if (remainingInGroup.length < 2) {
                    return filtered.map(ex => ex.supersetId === sid ? { ...ex, supersetId: null } : ex)
                }
            }
            return filtered
        })
        setActiveExMenu(null)
    }

    const addSet = (workoutExId) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                return { ...ex, sets: [...ex.sets, { id: Date.now(), weight: '', reps: '', rpe: '', completed: false, type: 'normal' }] }
            }
            return ex
        }))
    }

    const removeSet = (workoutExId, setId) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                return { ...ex, sets: ex.sets.filter(s => s.id !== setId) }
            }
            return ex
        }))
        setActiveSetMenu(null)
    }

    const changeSetType = (workoutExId, setId, type) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                return {
                    ...ex,
                    sets: ex.sets.map(s => s.id === setId ? { ...s, type } : s)
                }
            }
            return ex
        }))
        setActiveSetMenu(null)
    }

    const updateSet = (workoutExId, setId, field, value) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                const updatedSets = ex.sets.map(s => {
                    if (s.id === setId) {
                        const newSet = { ...s, [field]: value }
                        // Check for PR if weight is entered
                        if (field === 'weight' && value) {
                            const isPR = checkPR(ex.name, parseFloat(value))
                            if (isPR) {
                                setPrAlert(`New PR for ${ex.name}! 🎉`)
                                confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } })
                                setTimeout(() => setPrAlert(null), 3000)
                            }
                        }
                        return newSet
                    }
                    return s
                })
                return { ...ex, sets: updatedSets }
            }
            return ex
        }))
    }

    const toggleSet = (workoutExId, setId, exName) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                const updatedSets = ex.sets.map(s => {
                    if (s.id === setId) {
                        const newCompleted = !s.completed
                        if (newCompleted) {
                            const exSpecificRest = exerciseConfigs[exName]?.restTime || defaultRestTime
                            startRestTimer(exSpecificRest)
                        }
                        return { ...s, completed: newCompleted }
                    }
                    return s
                })
                return { ...ex, sets: updatedSets }
            }
            return ex
        }))
    }

    const startRestTimer = (duration) => {
        setRestTimer({
            remaining: duration,
            isActive: true,
            total: duration
        })
    }

    const updateExRestTime = (workoutExId, exName, seconds) => {
        setExercises(exercises.map(ex => {
            if (ex.workoutExId === workoutExId) {
                return { ...ex, restTime: seconds }
            }
            return ex
        }))
        updateExerciseConfig(exName, { restTime: seconds })
    }

    const getSetBadge = (type) => {
        switch (type) {
            case 'warmup': return 'W';
            case 'drop': return 'D';
            case 'failure': return 'F';
            default: return null;
        }
    }

    return (
        <>
            {(activeExMenu || activeSetMenu) && (
                <div className="menu-backdrop" onClick={() => { setActiveExMenu(null); setActiveSetMenu(null); }} />
            )}
            <div className="workout-logger-full">
                <header className="logger-header">
                    <button className="text-btn" onClick={onCancel}>Cancel</button>
                    <div className="header-stats">
                        {restTimer.isActive ? (
                            <div className="rest-timer-pill glass-heavy shadow-glow">
                                <div className="rest-progress-bg" style={{ width: `${(restTimer.remaining / restTimer.total) * 100}% ` }} />
                                <div className="rest-timer-content">
                                    <span className="rest-label">REST</span>
                                    <span className="rest-val">{formatTime(restTimer.remaining)}</span>
                                    <div className="rest-actions">
                                        <button onClick={(e) => { e.stopPropagation(); addRestTime(30); }}>+30s</button>
                                        <button onClick={(e) => { e.stopPropagation(); skipRest(); }} className="skip-btn">Skip</button>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="timer-display">
                                    <Timer size={14} />
                                    <span>{formatTime(timer)}</span>
                                </div>
                                <div className="volume-display">
                                    <span className="volume-val">{totalVolume.toLocaleString()}</span>
                                    <span className="volume-unit">KG</span>
                                </div>
                            </>
                        )}
                    </div>
                    <button className="finish-btn" onClick={() => onFinish()}>Finish</button>
                </header>

                <div className="logger-content">
                    {(() => {
                        const rendered = []
                        let currentSupersetId = null
                        let currentSupersetExercises = []

                        const renderExercise = (ex, exIdx, isWithinSuperset = false) => {
                            return (
                                <div key={ex.workoutExId} className={`exercise-block ${isWithinSuperset ? 'in-superset-group' : ''}`}>
                                    <div className="ex-block-header">
                                        <div className="ex-title-row">
                                            <h3>{ex.name}</h3>
                                            <button
                                                className={`icon-btn-ghost history-toggle ${showHistory[ex.name] ? 'active' : ''}`}
                                                onClick={() => setShowHistory(prev => ({ ...prev, [ex.name]: !prev[ex.name] }))}
                                            >
                                                <History size={16} />
                                            </button>
                                        </div>
                                        <div className="ex-actions" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                className="icon-btn-ghost"
                                                onClick={() => setActiveExMenu(activeExMenu === ex.workoutExId ? null : ex.workoutExId)}
                                            >
                                                <MoreVertical size={20} />
                                            </button>

                                            <AnimatePresence>
                                                {activeExMenu === ex.workoutExId && (
                                                    <motion.div
                                                        initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                                        animate={{ opacity: 1, scale: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.9, y: 10 }}
                                                        className="ex-menu-popover glass-heavy"
                                                    >
                                                        <div className="menu-section">
                                                            <label><Timer size={14} /> Rest Time</label>
                                                            <div className="menu-input-row">
                                                                <input
                                                                    type="number"
                                                                    inputMode="numeric"
                                                                    value={exerciseConfigs[ex.name]?.restTime || ''}
                                                                    placeholder={defaultRestTime}
                                                                    onChange={(e) => updateExRestTime(ex.workoutExId, ex.name, parseInt(e.target.value) || 0)}
                                                                />
                                                                <span>s</span>
                                                            </div>
                                                        </div>

                                                        <div className="menu-section">
                                                            <label><Link size={14} /> Superset With</label>
                                                            <div className="superset-options">
                                                                {ex.supersetId && (
                                                                    <button className="menu-unlink" onClick={() => unlinkExercise(ex.workoutExId)}>
                                                                        <X size={12} /> Unlink from Superset
                                                                    </button>
                                                                )}
                                                                {exercises.map(other => {
                                                                    if (other.workoutExId === ex.workoutExId) return null
                                                                    if (other.supersetId && other.supersetId === ex.supersetId) return null
                                                                    return (
                                                                        <button
                                                                            key={other.workoutExId}
                                                                            className="link-opt"
                                                                            onClick={() => toggleSuperset(ex.workoutExId, other.workoutExId)}
                                                                        >
                                                                            {other.name}
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                        </div>

                                                        <div className="menu-divider" />
                                                        <div className="menu-section">
                                                            <button className="menu-delete-integrated" onClick={() => removeExercise(ex.workoutExId)}>
                                                                <Trash2 size={16} /> Remove Exercise
                                                            </button>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </div>
                                    </div>


                                    <AnimatePresence>
                                        {showHistory[ex.name] && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }}
                                                animate={{ height: 'auto', opacity: 1 }}
                                                exit={{ height: 0, opacity: 0 }}
                                                className="ex-history-mini glass-heavy"
                                            >
                                                <div className="history-grid">
                                                    <div className="h-header">DATE</div>
                                                    <div className="h-header">WEIGHT</div>
                                                    <div className="h-header">REPS</div>
                                                    {getExerciseHistory(ex.name).map((h, i) => (
                                                        <React.Fragment key={i}>
                                                            <div className="h-val">{h.date}</div>
                                                            <div className="h-val">{h.weight}kg</div>
                                                            <div className="h-val">{h.reps || '-'}</div>
                                                        </React.Fragment>
                                                    ))}
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    <div className="set-labels">
                                        <span className="set-col">SET</span>
                                        <span className="weight-col">KG</span>
                                        <span className="reps-col">REPS</span>
                                        <span className="rpe-col">RPE</span>
                                        <span className="check-col"></span>
                                    </div>

                                    <div className="sets-list">
                                        {ex.sets.map((set, sIdx) => (
                                            <div key={set.id} className={`set-row ${set.completed ? 'completed' : ''} type-${set.type}`}>
                                                <div className="set-num-container" onClick={(e) => {
                                                    e.stopPropagation();
                                                    setActiveSetMenu(activeSetMenu?.setId === set.id ? null : { exId: ex.workoutExId, setId: set.id })
                                                }}>
                                                    <span className="set-num">{sIdx + 1}{getSetBadge(set.type) && <span className="set-badge">{getSetBadge(set.type)}</span>}</span>

                                                    <AnimatePresence>
                                                        {activeSetMenu?.setId === set.id && (
                                                            <motion.div
                                                                initial={{ opacity: 0, scale: 0.9, y: -10 }}
                                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                                                                className="set-options-popover glass-heavy"
                                                            >
                                                                <button onClick={() => changeSetType(ex.workoutExId, set.id, 'warmup')} className="opt-warmup">Warmup</button>
                                                                <button onClick={() => changeSetType(ex.workoutExId, set.id, 'drop')} className="opt-drop">Drop Set</button>
                                                                <button onClick={() => changeSetType(ex.workoutExId, set.id, 'failure')} className="opt-failure">Failure</button>
                                                                <button onClick={() => changeSetType(ex.workoutExId, set.id, 'normal')} className="opt-normal">Normal</button>
                                                                <div className="opt-divider" />
                                                                <button onClick={() => removeSet(ex.workoutExId, set.id)} className="opt-delete">Remove Set</button>
                                                            </motion.div>
                                                        )}
                                                    </AnimatePresence>
                                                </div>
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    placeholder="0"
                                                    value={set.weight}
                                                    onChange={(e) => updateSet(ex.workoutExId, set.id, 'weight', e.target.value)}
                                                />
                                                <input
                                                    type="number"
                                                    inputMode="numeric"
                                                    placeholder="0"
                                                    value={set.reps}
                                                    onChange={(e) => updateSet(ex.workoutExId, set.id, 'reps', e.target.value)}
                                                />
                                                <input
                                                    type="number"
                                                    inputMode="decimal"
                                                    placeholder="-"
                                                    className="rpe-input"
                                                    value={set.rpe}
                                                    onChange={(e) => updateSet(ex.workoutExId, set.id, 'rpe', e.target.value)}
                                                />
                                                <button
                                                    className={`check-btn ${set.completed ? 'checked' : ''}`}
                                                    onClick={() => {
                                                        toggleSet(ex.workoutExId, set.id, ex.name)
                                                        if (navigator.vibrate) navigator.vibrate(50)
                                                    }}
                                                >
                                                    <motion.div
                                                        initial={false}
                                                        animate={set.completed ? { scale: [1, 1.4, 1] } : {}}
                                                    >
                                                        <Check size={16} />
                                                    </motion.div>
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    <button className="add-set-btn" onClick={() => addSet(ex.workoutExId)}>
                                        + Add Set
                                    </button>
                                </div>
                            )
                        }

                        exercises.forEach((ex, idx) => {
                            if (ex.supersetId) {
                                if (currentSupersetId === ex.supersetId) {
                                    currentSupersetExercises.push(ex)
                                } else {
                                    // Close previous superset if any
                                    if (currentSupersetExercises.length > 0) {
                                        const sid = currentSupersetId
                                        const sexs = [...currentSupersetExercises]
                                        rendered.push(
                                            <div className="superset-group-container glass-heavy" key={`ss-${sid}`}>
                                                <div className="superset-inner-badge">SUPERSET</div>
                                                {sexs.map((sex, sidx) => (
                                                    <React.Fragment key={sex.workoutExId}>
                                                        {renderExercise(sex, sidx, true)}
                                                        {sidx < sexs.length - 1 && <div className="superset-visual-link"><div className="link-cable" /></div>}
                                                    </React.Fragment>
                                                ))}
                                            </div>
                                        )
                                    }
                                    currentSupersetId = ex.supersetId
                                    currentSupersetExercises = [ex]
                                }
                            } else {
                                // Close existing superset before adding regular exercise
                                if (currentSupersetId) {
                                    const sid = currentSupersetId
                                    const sexs = [...currentSupersetExercises]
                                    rendered.push(
                                        <div className="superset-group-container glass-heavy" key={`ss-${sid}`}>
                                            <div className="superset-inner-badge">SUPERSET</div>
                                            {sexs.map((sex, sidx) => (
                                                <React.Fragment key={sex.workoutExId}>
                                                    {renderExercise(sex, sidx, true)}
                                                    {sidx < sexs.length - 1 && <div className="superset-visual-link"><div className="link-cable" /></div>}
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    )
                                    currentSupersetId = null
                                    currentSupersetExercises = []
                                }
                                rendered.push(renderExercise(ex, idx))
                            }
                        })

                        // Final cleanup
                        if (currentSupersetId) {
                            const sid = currentSupersetId
                            const sexs = [...currentSupersetExercises]
                            rendered.push(
                                <div className="superset-group-container glass-heavy" key={`ss-${sid}`}>
                                    <div className="superset-inner-badge">SUPERSET</div>
                                    {sexs.map((sex, sidx) => (
                                        <React.Fragment key={sex.workoutExId}>
                                            {renderExercise(sex, sidx, true)}
                                            {sidx < sexs.length - 1 && <div className="superset-visual-link"><div className="link-cable" /></div>}
                                        </React.Fragment>
                                    ))}
                                </div>
                            )
                        }

                        return rendered
                    })()}
                </div>

                <button className="add-ex-big-btn" onClick={() => setIsAddingExercise(true)}>
                    <Plus size={18} />
                    Add Exercise
                </button>
            </div>

            <AnimatePresence>
                {prAlert && (
                    <motion.div
                        initial={{ y: -50, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -50, opacity: 0 }}
                        className="pr-toast primary-glow"
                    >
                        <Trophy size={18} />
                        <span>{prAlert}</span>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {isAddingExercise && (
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        style={{ position: 'fixed', inset: 0, zIndex: 3000 }}
                    >
                        <ExerciseSearch
                            onSelect={addExercise}
                            onBack={() => setIsAddingExercise(false)}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    )
}

export default WorkoutLogger
