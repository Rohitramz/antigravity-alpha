import React, { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, ArrowRight, Dumbbell, Activity, TrendingUp, Clock, Trash2 } from 'lucide-react'
import { useStore } from './store'
import './WorkoutLogger.css'

const CalendarWidget = ({ selectedDate, onDateSelect, workoutLog }) => {
    const [viewDate, setViewDate] = useState(new Date(selectedDate))

    const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate()
    const firstDayOfMonth = (year, month) => new Date(year, month, 1).getDay()

    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()

    const days = useMemo(() => {
        const d = []
        const count = daysInMonth(year, month)
        const first = firstDayOfMonth(year, month)

        for (let i = 0; i < first; i++) d.push(null)

        for (let i = 1; i <= count; i++) {
            const timestamp = new Date(year, month, i).setHours(0, 0, 0, 0)
            const hasLogs = workoutLog.some(w => new Date(w.timestamp).setHours(0, 0, 0, 0) === timestamp)
            d.push({ day: i, timestamp, hasLogs })
        }
        return d
    }, [year, month, workoutLog])

    const monthName = viewDate.toLocaleString('default', { month: 'long' })

    const changeMonth = (offset) => {
        const next = new Date(viewDate)
        next.setMonth(next.getMonth() + offset)
        setViewDate(next)
    }

    return (
        <div className="calendar-widget glass-heavy">
            <div className="calendar-header">
                <button onClick={() => changeMonth(-1)}><ArrowRight size={18} style={{ transform: 'rotate(180deg)' }} /></button>
                <h3>{monthName} {year}</h3>
                <button onClick={() => changeMonth(1)}><ArrowRight size={18} /></button>
            </div>
            <div className="calendar-grid">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d,i) => <div key={i} className="weekday-label">{d}</div>)}
                {days.map((d, i) => d ? (
                    <button
                        key={i}
                        className={`calendar-day ${selectedDate === d.timestamp ? 'active' : ''} ${d.hasLogs ? 'has-logs' : ''}`}
                        onClick={() => onDateSelect(d.timestamp)}
                    >
                        <span>{d.day}</span>
                        {d.hasLogs && <div className="log-indicator" />}
                    </button>
                ) : <div key={i} className="calendar-day empty" />)}
            </div>
        </div>
    )
}

const WorkoutHistory = ({ workoutLog, onSelectWorkout }) => {
    const { removeWorkout } = useStore()
    const [selectedDate, setSelectedDate] = useState(new Date().setHours(0, 0, 0, 0))
    const [showCalendar, setShowCalendar] = useState(false)
    const [workoutToDeleteId, setWorkoutToDeleteId] = useState(null)

    const filteredWorkouts = useMemo(() => {
        return workoutLog.filter(w => new Date(w.timestamp).setHours(0, 0, 0, 0) === selectedDate)
    }, [workoutLog, selectedDate])

    const quickDates = useMemo(() => {
        const dates = []
        for (let i = 0; i < 7; i++) {
            const d = new Date()
            d.setDate(d.getDate() - i)
            d.setHours(0, 0, 0, 0)
            dates.push(d.getTime())
        }
        return dates
    }, [])

    const formatDateHeader = (timestamp) => {
        const d = new Date(timestamp)
        const today = new Date().setHours(0, 0, 0, 0)
        const yesterday = new Date(today - 86400000).setHours(0, 0, 0, 0)

        if (timestamp === today) return 'Today'
        if (timestamp === yesterday) return 'Yesterday'
        return d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })
    }

    const formatDateShort = (timestamp) => {
        const d = new Date(timestamp)
        const today = new Date().setHours(0, 0, 0, 0)
        const yesterday = new Date(today - 86400000).setHours(0, 0, 0, 0)

        if (timestamp === today) return 'Today'
        if (timestamp === yesterday) return 'Yesterday'
        return d.toLocaleDateString([], { weekday: 'short', day: 'numeric' })
    }

    const calculateStats = (workouts) => {
        const totalExercises = workouts.reduce((sum, w) => sum + (w.exercises?.length || 0), 0)
        const totalSets = workouts.reduce((sum, w) =>
            sum + w.exercises.reduce((s, ex) => s + (ex.sets?.length || 0), 0), 0)
        const totalVolume = workouts.reduce((sum, w) =>
            sum + w.exercises.reduce((s, ex) =>
                s + ex.sets.reduce((v, set) => v + (parseFloat(set.weight) || 0) * (parseInt(set.reps) || 0), 0), 0), 0)

        return { totalExercises, totalSets, totalVolume: Math.round(totalVolume) }
    }

    const stats = calculateStats(filteredWorkouts)

    const confirmDelete = () => {
        if (workoutToDeleteId) {
            removeWorkout(workoutToDeleteId)
            setWorkoutToDeleteId(null)
        }
    }

    return (
        <div className="workout-history-premium">
            <section className="history-controls">
                <div className="history-nav-row">
                    <h1 className="history-date-display">{formatDateHeader(selectedDate)}</h1>
                    <button className={`calendar-toggle-btn glass ${showCalendar ? 'active' : ''}`} onClick={() => setShowCalendar(!showCalendar)}>
                        <Search size={18} />
                    </button>
                </div>

                <AnimatePresence mode="wait">
                    {showCalendar ? (
                        <motion.div
                            key="calendar"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <CalendarWidget selectedDate={selectedDate} onDateSelect={(d) => { setSelectedDate(d); setShowCalendar(false); }} workoutLog={workoutLog} />
                        </motion.div>
                    ) : (
                        <motion.div
                            key="chips"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="quick-date-chips"
                        >
                            {quickDates.map(date => (
                                <button key={date} className={`date-chip glass ${selectedDate === date ? 'active' : ''}`} onClick={() => setSelectedDate(date)}>
                                    {formatDateShort(date)}
                                </button>
                            ))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </section>

            <div className="history-summary-elite">
                <div className="summary-stat-card glass-glow">
                    <div className="stat-icon"><Dumbbell size={24} /></div>
                    <div className="stat-info">
                        <span className="stat-val">{stats.totalExercises}</span>
                        <span className="stat-lbl">Exercises</span>
                    </div>
                </div>
                <div className="summary-stat-card glass-glow primary">
                    <div className="stat-icon"><TrendingUp size={24} /></div>
                    <div className="stat-info">
                        <span className="stat-val">{stats.totalVolume}</span>
                        <span className="stat-lbl">Volume (kg)</span>
                    </div>
                </div>
            </div>

            <div className="workout-list-premium">
                {filteredWorkouts.length === 0 ? (
                    <div className="empty-history-premium glass">
                        <Activity size={40} className="text-dim" />
                        <h3>Rest day</h3>
                        <p>No workouts logged for this date.</p>
                    </div>
                ) : (
                    filteredWorkouts.map(workout => (
                        <WorkoutCard key={workout.id} workout={workout} onClick={() => onSelectWorkout(workout)} onDelete={() => setWorkoutToDeleteId(workout.id)} />
                    ))
                )}
            </div>

            <AnimatePresence>
                {workoutToDeleteId && (
                    <div className="modal-overlay" style={{ zIndex: 6000 }}>
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="cancel-modal glass-heavy"
                        >
                            <div className="modal-icon-warning">
                                <Trash2 size={32} color="#ef4444" />
                            </div>
                            <h2>Delete Workout?</h2>
                            <p>This will remove the workout from your history and reverse the muscle fatigue calculated from this session.</p>
                            <div className="modal-actions">
                                <button className="modal-btn-secondary" onClick={() => setWorkoutToDeleteId(null)}>Keep Workout</button>
                                <button className="modal-btn-danger" onClick={confirmDelete}>Delete Forever</button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    )
}

const WorkoutCard = ({ workout, onClick, onDelete }) => {
    const totalSets = workout.exercises.reduce((sum, ex) => sum + (ex.sets?.length || 0), 0)
    const duration = workout.duration || 0

    return (
        <motion.div layout className="workout-card-elite glass" onClick={onClick}>
            <div className="workout-card-main">
                <div className="workout-info">
                    <span className="workout-name">{workout.name}</span>
                    <span className="workout-meta">{workout.exercises.length} exercises • {totalSets} sets</span>
                </div>
                <div className="workout-actions">
                    {duration > 0 && (
                        <div className="workout-duration-tag">
                            <Clock size={14} />
                            {Math.floor(duration / 60)}m
                        </div>
                    )}
                    <button
                        className="delete-workout-btn"
                        onClick={(e) => {
                            e.stopPropagation()
                            onDelete()
                        }}
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </div>
        </motion.div>
    )
}

export default WorkoutHistory
