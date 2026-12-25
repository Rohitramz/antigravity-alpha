import React, { useMemo, useState } from 'react'
import {
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    RadarChart,
    PolarGrid,
    PolarAngleAxis,
    Radar,
    BarChart,
    Bar,
    Cell
} from 'recharts'
import { motion, AnimatePresence } from 'framer-motion'
import { Activity, Flame, Utensils, Zap, Trophy, TrendingUp, Calendar as CalendarIcon, Target, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore } from './store'
import './Analytics.css'

const ALL_ACHIEVEMENTS = [
    { id: 'first_workout', name: 'First Steps', desc: 'Logged your first workout!', icon: <Zap size={18} /> },
    { id: 'consistency_3', name: 'Habit Builder', desc: 'Logged 3 workouts!', icon: <Activity size={18} /> },
    { id: 'consistency_10', name: 'Iron Veteran', desc: 'Logged 10 workouts!', icon: <Trophy size={18} /> },
    { id: 'heavy_bench', name: 'Bench King', desc: 'Bench Pressed over 100kg!', icon: <Trophy size={18} /> },
    { id: 'heavy_deadlift', name: 'Earth Shaker', desc: 'Deadlifted over 180kg!', icon: <Zap size={18} /> },
    { id: 'heavy_squat', name: 'Quadzilla', desc: 'Squatted over 140kg!', icon: <Activity size={18} /> },
    { id: 'protein_pro', name: 'Protein Pro', desc: 'Logged a single meal with 50g+ protein!', icon: <Utensils size={18} /> },
    { id: 'volume_10k', name: 'Volume Warrior', desc: 'Accumulated 10,000kg total volume!', icon: <Trophy size={18} /> }
]

const Analytics = () => {
    const { workoutLog, nutritionLog, unlockedAchievements } = useStore()
    const [macroFocus, setMacroFocus] = useState('calories')
    const [showFullCalendar, setShowFullCalendar] = useState(false)
    const [showPRModal, setShowPRModal] = useState(false)

    // Data Processing
    const workoutDates = useMemo(() => {
        return new Set((workoutLog || []).map(w => new Date(w.timestamp).setHours(0, 0, 0, 0)))
    }, [workoutLog])

    const calendarDays = useMemo(() => {
        const today = new Date()
        const year = today.getFullYear()
        const month = today.getMonth()
        const firstDay = new Date(year, month, 1).getDay()
        const daysInMonth = new Date(year, month + 1, 0).getDate()
        const days = []
        for (let i = 0; i < firstDay; i++) days.push({ empty: true })
        for (let i = 1; i <= daysInMonth; i++) {
            const date = new Date(year, month, i).setHours(0, 0, 0, 0)
            days.push({ day: i, active: workoutDates.has(date), date })
        }
        return days
    }, [workoutDates])

    const trailingMacroData = useMemo(() => {
        const data = []
        for (let i = 13; i >= 0; i--) {
            const d = new Date()
            d.setDate(d.getDate() - i)
            const dateStr = d.toLocaleDateString([], { month: 'short', day: 'numeric' })
            const timestamp = d.setHours(0, 0, 0, 0)
            const dayMeals = (nutritionLog || []).filter(m => new Date(m.timestamp).setHours(0, 0, 0, 0) === timestamp)
            const totals = dayMeals.reduce((acc, m) => ({
                calories: acc.calories + (m.totalCalories || 0),
                protein: acc.protein + (m.totalProtein || 0),
                carbs: acc.carbs + (m.totalCarbs || 0),
                fat: acc.fat + (m.totalFat || 0),
            }), { calories: 0, protein: 0, carbs: 0, fat: 0 })
            data.push({ name: dateStr, ...totals })
        }
        return data
    }, [nutritionLog])

    const totalVolume = useMemo(() => {
        return workoutLog.reduce((acc, w) => acc + (w.exercises || []).reduce((eAcc, ex) =>
            eAcc + (ex.sets || []).reduce((sAcc, s) => sAcc + (Number(s.weight) * Number(s.reps) || 0), 0), 0), 0)
    }, [workoutLog])

    const currentStreak = useMemo(() => {
        let streak = 0
        const today = new Date().setHours(0, 0, 0, 0)
        let checkDate = workoutDates.has(today)?today:today-86400000
        while (workoutDates.has(checkDate)) {
            streak++
            checkDate -= 86400000
        }
        return streak
    }, [workoutDates])

    const muscleMap = {
        'Chest': ['Bench', 'Push', 'Chest', 'Pec', 'Fly'],
        'Back': ['Row', 'Pull', 'Lat', 'Deadlift', 'Back'],
        'Legs': ['Squat', 'Leg', 'Quad', 'Calf', 'Ham', 'Lunge'],
        'Shoulders': ['Press', 'Shoulder', 'Lateral', 'Deltoid'],
        'Arms': ['Curl', 'Tricep', 'Bicep', 'Extension', 'Dip']
    }

    const muscleVolumeData = useMemo(() => {
        const volumeByGroup = { 'Chest': 0, 'Back': 0, 'Legs': 0, 'Shoulders': 0, 'Arms': 0, 'Other': 0 }
        workoutLog.forEach(workout => {
            (workout.exercises || []).forEach(ex => {
                let group = 'Other'
                for (const [g, keywords] of Object.entries(muscleMap)) {
                    if (keywords.some(k => ex.name.toLowerCase().includes(k.toLowerCase()))) {
                        group = g
                        break
                    }
                }
                const volume = (ex.sets || []).reduce((sum, s) => sum + (Number(s.weight) * Number(s.reps) || 0), 0)
                volumeByGroup[group] = (volumeByGroup[group] || 0) + volume
            })
        })
        return Object.entries(volumeByGroup).map(([name, value]) => ({ name, value }))
    }, [workoutLog])

    const weeklyMuscleSets = useMemo(() => {
        const setsByGroup = { 'Chest': 0, 'Back': 0, 'Legs': 0, 'Shoulders': 0, 'Arms': 0 }
        const sevenDaysAgo = Date.now() - 7 * 86400000
        workoutLog.filter(w => w.timestamp > sevenDaysAgo).forEach(workout => {
            (workout.exercises || []).forEach(ex => {
                let group = null
                for (const [g, keywords] of Object.entries(muscleMap)) {
                    if (keywords.some(k => ex.name.toLowerCase().includes(k.toLowerCase()))) {
                        group = g
                        break
                    }
                }
                if (group && setsByGroup[group] !== undefined) {
                    setsByGroup[group] += (ex.sets || []).length
                }
            })
        })
        return Object.entries(setsByGroup).map(([name, sets]) => ({ name, sets }))
    }, [workoutLog])

    return (
        <div className="analytics-screen dark-theme">
            <header className="stats-header">
                <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                    <h2 className="section-title">Performance Insights</h2>
                    <p className="section-subtitle">Your training and nutrition history</p>
                </motion.div>
                <div className="stats-header-pills">
                    <div className="header-stat-pill glass">
                        <Zap size={14} className="streak-icon" />
                        <span>{currentStreak} Day Streak</span>
                    </div>
                </div>
            </header>

            <div className="stats-dashboard-grid">
                <div className="scorecard glass-heavy">
                    <div className="scorecard-icon volume"><TrendingUp size={20} /></div>
                    <div className="scorecard-data">
                        <span className="label">Total Volume</span>
                        <span className="value">{(totalVolume).toLocaleString()} <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginLeft: '4px' }}>kgs</span></span>
                    </div>
                </div>
                <div className="scorecard glass-heavy">
                    <div className="scorecard-icon workouts"><Activity size={20} /></div>
                    <div className="scorecard-data">
                        <span className="label">Workouts</span>
                        <span className="value">{workoutLog.length}</span>
                    </div>
                </div>

                <div className="dashboard-widget heatmap-widget glass-heavy" onClick={() => setShowFullCalendar(true)}>
                    <div className="widget-header">
                        <CalendarIcon size={16} />
                        <h4>Consistency</h4>
                    </div>
                    <div className="mini-heatmap">
                        {calendarDays.map((d, i) => (
                            <div key={i} className={`mini-cell ${d.empty ? 'empty' : ''} ${d.active ? 'active' : ''}`} />
                        ))}
                    </div>
                    <div className="widget-footer">
                        <span>{new Date().toLocaleString('default', { month: 'short' })} Active</span>
                        <strong>{Array.from(workoutDates).filter(d => new Date(d).getMonth() === new Date().getMonth()).length}</strong>
                    </div>
                </div>

                <div className="dashboard-widget glass-heavy achievements-widget" onClick={() => setShowPRModal(true)}>
                    <div className="widget-header">
                        <Trophy size={16} />
                        <h4>Achievements</h4>
                    </div>
                    <div className="achievements-scroll">
                        {unlockedAchievements.slice(-3).reverse().map(id => {
                            const ach = ALL_ACHIEVEMENTS.find(a => a.id === id)
                            return ach ? (
                                <div key={id} className="achievement-row">
                                    <div className="ach-icon"><Zap size={12} /></div>
                                    <div className="ach-info">
                                        <span className="ach-title">{ach.name}</span>
                                        <span className="ach-desc">{ach.desc}</span>
                                    </div>
                                </div>
                            ) : null
                        })}
                        {unlockedAchievements.length === 0 && <div className="achievement-empty">Log more to unlock milestones!</div>}
                    </div>
                </div>

                <div className="dashboard-widget macro-trends-widget glass-heavy wide">
                    <div className="widget-header">
                        <div className="title-group"><Flame size={16} /><h4>Nutrition Trends</h4></div>
                        <div className="macro-tab-group">
                            {['calories', 'protein', 'carbs', 'fat'].map(m => (
                                <button key={m} className={`macro-tab ${macroFocus === m ? 'active' : ''}`} onClick={() => setMacroFocus(m)}>
                                    {m === 'calories' ? 'CAL' : m.charAt(0).toUpperCase()}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trailingMacroData}>
                                <defs>
                                    <linearGradient id="colorMacro" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" vertical={false} />
                                <XAxis dataKey="name" hide />
                                <YAxis hide />
                                <Tooltip contentStyle={{ background: 'rgba(15, 23, 42, 0.95)', border: 'none', borderRadius: '12px' }} />
                                <Area type="monotone" dataKey={macroFocus} stroke="var(--primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorMacro)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="dashboard-widget weekly-sets-widget glass-heavy wide">
                    <div className="widget-header">
                        <div className="title-group"><Activity size={16} /><h4>Weekly Volume (Sets)</h4></div>
                        <span className="target-pill">Target: 10-20 Sets</span>
                    </div>
                    <div className="sets-chart-container" style={{ height: '180px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={weeklyMuscleSets} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-dim)', fontSize: 10 }} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--text-dim)', fontSize: 10 }} />
                                <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }} />
                                <Bar dataKey="sets" radius={[4, 4, 0, 0]}>
                                    {weeklyMuscleSets.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.sets >= 10 ? 'var(--primary)' : 'rgba(99, 102, 241, 0.4)'} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="dashboard-widget distribution-widget glass-heavy wide">
                    <div className="widget-header">
                        <Target size={16} />
                        <h4>Muscle Balance</h4>
                        <span className="target-pill">Target: Balanced Focus</span>
                    </div>
                    <div className="radar-container" style={{ height: '300px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={muscleVolumeData}>
                                <PolarGrid stroke="rgba(255,255,255,0.05)" />
                                <PolarAngleAxis dataKey="name" tick={{ fill: 'var(--text-dim)', fontSize: 12, fontWeight: 700 }} />
                                <Radar name="Volume" dataKey="value" stroke="var(--primary)" fill="var(--primary)" fillOpacity={0.3} />
                                <Tooltip contentStyle={{ background: '#1e293b', border: 'none', borderRadius: '12px' }} />
                            </RadarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {showFullCalendar && <FullCalendarModal workoutLog={workoutLog} workoutDates={workoutDates} onClose={() => setShowFullCalendar(false)} />}
                {showPRModal && <PRAchievementsModal onClose={() => setShowPRModal(false)} />}
            </AnimatePresence>
        </div>
    )
}

const FullCalendarModal = ({ workoutLog, workoutDates, onClose }) => {
    const [viewDate, setViewDate] = useState(new Date())
    const days = useMemo(() => {
        const year = viewDate.getFullYear(), month = viewDate.getMonth()
        const firstDay = new Date(year, month, 1).getDay(), daysInMonth = new Date(year, month + 1, 0).getDate()
        const res = []
        for (let i = 0; i < firstDay; i++) res.push({ empty: true })
        for (let i = 1; i <= daysInMonth; i++) {
            const d = new Date(year, month, i).setHours(0, 0, 0, 0)
            res.push({ day: i, active: workoutDates.has(d), date: d })
        }
        return res
    }, [viewDate, workoutDates])

    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="modal-overlay" onClick={onClose}>
            <motion.div initial={{ y: 50, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 50, scale: 0.95 }} className="full-calendar-box glass-heavy" onClick={e => e.stopPropagation()}>
                <div className="full-cal-header">
                    <button className="cal-nav-btn" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}><ChevronLeft size={20} /></button>
                    <h3>{viewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}</h3>
                    <button className="cal-nav-btn" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}><ChevronRight size={20} /></button>
                    <button className="cal-close-btn" onClick={onClose}><X size={20} /></button>
                </div>
                <div className="full-cal-grid">
                    {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <div key={d} className="cal-label">{d}</div>)}
                    {days.map((d, i) => <div key={i} className={`cal-day ${d.empty ? 'empty' : ''} ${d.active ? 'active' : ''}`}>{!d.empty && d.day}</div>)}
                </div>
            </motion.div>
        </motion.div>
    )
}

const PRAchievementsModal = ({ onClose }) => {
    const { unlockedAchievements } = useStore()
    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="modal-overlay" onClick={onClose}>
            <motion.div initial={{ y: 50, scale: 0.95 }} animate={{ y: 0, scale: 1 }} exit={{ y: 50, scale: 0.95 }} className="full-calendar-box glass-heavy" onClick={e => e.stopPropagation()} style={{ maxHeight: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', width: '90%', maxWidth: '500px' }}>
                <div className="full-cal-header"><h3>Milestones</h3><button className="cal-close-btn" onClick={onClose}><X size={20} /></button></div>
                <div className="pr-modal-scroll" style={{ overflowY: 'auto', flex: 1, padding: '4px' }}>
                    <div style={{ display: 'grid', gap: '12px' }}>
                        {ALL_ACHIEVEMENTS.map(ach => {
                            const isUnlocked = unlockedAchievements.includes(ach.id)
                            return (
                                <div key={ach.id} className={`achievement-detail-card glass ${isUnlocked ? 'unlocked' : 'locked'}`} style={{ padding: '20px', borderRadius: '20px', display: 'flex', alignItems: 'center', gap: '16px', opacity: isUnlocked ? 1 : 0.4 }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: isUnlocked ? 'rgba(99, 102, 241, 0.1)' : 'rgba(255,255,255,0.05)', color: isUnlocked ? 'var(--primary)' : 'var(--text-dim)' }}>{isUnlocked ? ach.icon : <X size={18} />}</div>
                                    <div style={{ flex: 1 }}><h4 style={{ margin: 0, color: isUnlocked ? '#fff' : 'var(--text-dim)' }}>{ach.name}</h4><p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-dim)' }}>{ach.desc}</p></div>
                                    {isUnlocked && <div style={{ fontSize: '0.6rem', background: 'var(--primary)', color: '#fff', padding: '4px 8px', borderRadius: '4px', fontWeight: 900 }}>UNLOCKED</div>}
                                </div>
                            )
                        })}
                    </div>
                </div>
            </motion.div>
        </motion.div>
    )
}

export default Analytics
