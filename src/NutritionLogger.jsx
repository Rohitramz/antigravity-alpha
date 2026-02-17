import React, { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Brain, ArrowRight, Trash2, Check, AlertCircle, ChevronDown, ChevronUp, Utensils, Plus, Search, Activity, Flame } from 'lucide-react'
import { useStore } from './store'
import './NutritionLogger.css'

const CalendarWidget = ({ selectedDate, onDateSelect, nutritionLog }) => {
    const [viewDate, setViewDate] = useState(new Date(selectedDate))

    const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate()
    const firstDayOfMonth = (year, month) => new Date(year, month, 1).getDay()

    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()

    const days = useMemo(() => {
        const d = []
        const count = daysInMonth(year, month)
        const first = firstDayOfMonth(year, month)

        // Padding for start of month
        for (let i = 0; i < first; i++) d.push(null)

        for (let i = 1; i <= count; i++) {
            const timestamp = new Date(year, month, i).setHours(0, 0, 0, 0)
            const hasLogs = nutritionLog.some(m => new Date(m.timestamp).setHours(0, 0, 0, 0) === timestamp)
            d.push({ day: i, timestamp, hasLogs })
        }
        return d
    }, [year, month, nutritionLog])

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
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => <div key={d} className="weekday-label">{d}</div>)}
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

const NutritionLogger = () => {
    const {
        userProfile,
        updateProfile,
        nutritionLog,
        activeMeal,
        startMeal,
        cancelActiveMeal,
        addToActiveMeal,
        removeFromActiveMeal,
        saveActiveMeal,
        updateActiveMeal,
        updateMeal,
        removeMeal,
        savedDishes,
        addSavedDish,
        removeSavedDish
    } = useStore()

    const trackedNutrients = userProfile?.trackedNutrients || ['calories', 'protein']
    const [nlpInput, setNlpInput] = useState('')
    const [pendingReview, setPendingReview] = useState(null)
    const [nutritionTab, setNutritionTab] = useState('track') // 'track', 'history'
    const [mode, setMode] = useState('daily') // 'daily', 'manual'
    const [selectedDate, setSelectedDate] = useState(new Date().setHours(0, 0, 0, 0))
    const [showCalendar, setShowCalendar] = useState(false)

    // Manual Entry State
    const [manualName, setManualName] = useState('')
    const [manualProtein, setManualProtein] = useState('')
    const [manualCalories, setManualCalories] = useState('')
    const [manualCarbs, setManualCarbs] = useState('')
    const [manualFat, setManualFat] = useState('')
    const [manualAmount, setManualAmount] = useState('1')
    const [manualUnit, setManualUnit] = useState('qty')
    const [saveForLater, setSaveForLater] = useState(false)
    const [manualTab, setManualTab] = useState('new') // 'new', 'saved'

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [expandedMeals, setExpandedMeals] = useState({})
    const [showSettings, setShowSettings] = useState(false)
    const [isOnline, setIsOnline] = useState(window.navigator.onLine)
    const [itemToDelete, setItemToDelete] = useState(null) // { id: timestamp, type: 'meal' }
    const [isEditingMeal, setIsEditingMeal] = useState(false)

    const API_KEY = import.meta.env.VITE_CALORIENINJAS_API_KEY || ''

    React.useEffect(() => {
        const handleOnline = () => setIsOnline(true)
        const handleOffline = () => setIsOnline(false)
        window.addEventListener('online', handleOnline)
        window.addEventListener('offline', handleOffline)
        return () => {
            window.removeEventListener('online', handleOnline)
            window.removeEventListener('offline', handleOffline)
        }
    }, [])

    // Filter meals for the selected date
    const filteredMeals = useMemo(() => {
        return nutritionLog.filter(meal => new Date(meal.timestamp).setHours(0, 0, 0, 0) === selectedDate)
    }, [nutritionLog, selectedDate])

    // Recent dates for the quick nav (last 7 days)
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

    const daySummary = useMemo(() => {
        return filteredMeals.reduce((acc, meal) => ({
            protein: acc.protein + (meal.totalProtein || 0),
            calories: acc.calories + (meal.totalCalories || 0),
            carbs: acc.carbs + (meal.totalCarbs || 0),
            fat: acc.fat + (meal.totalFat || 0)
        }), { protein: 0, calories: 0, carbs: 0, fat: 0 })
    }, [filteredMeals])

    const getSuggestedMealName = () => {
        const hour = new Date().getHours()
        if (hour < 11) return 'Breakfast'
        if (hour < 15) return 'Lunch'
        if (hour < 19) return 'Snack'
        return 'Dinner'
    }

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

    const handleNlpSearch = async (e) => {
        if (e) e.preventDefault()
        if (!nlpInput) return

        setLoading(true)
        setError('')

        if (!API_KEY) {
            setError('Missing API Key. Please add VITE_CALORIENINJAS_API_KEY to your .env file.')
            setLoading(false)
            return
        }

        const performFetch = async (retryCount = 0) => {
            try {
                const controller = new AbortController()
                const timeoutId = setTimeout(() => controller.abort(), 10000)

                const response = await fetch(`https://api.calorieninjas.com/v1/nutrition?query=${encodeURIComponent(nlpInput)}`, {
                    method: 'GET',
                    headers: { 'X-Api-Key': API_KEY },
                    signal: controller.signal
                })

                clearTimeout(timeoutId)

                if (!response.ok) {
                    if (response.status === 401) throw new Error('Invalid API Key. Please check your .env file.')
                    if (response.status === 429) throw new Error('Daily limit reached. Try again tomorrow.')
                    throw new Error(`Server error: ${response.status}`)
                }

                const data = await response.json()

                if (data && data.items && data.items.length > 0) {
                    const results = data.items.map(item => {
                        return {
                            name: item.name,
                            amount: item.serving_size_g,
                            unit: 'g',
                            originalAmount: item.serving_size_g,
                            baseMacros: {
                                calories: item.calories,
                                protein: item.protein_g,
                                carbs: item.carbohydrates_total_g,
                                fat: item.fat_total_g
                            }
                        }
                    })

                    setPendingReview(results.map(r => ({
                        ...r,
                        calories: Math.round((r.baseMacros.calories || 0)),
                        protein: Math.round((r.baseMacros.protein || 0)),
                        carbs: Math.round((r.baseMacros.carbs || 0)),
                        fat: Math.round((r.baseMacros.fat || 0))
                    })))
                    setNlpInput('')
                } else {
                    setError('Could not understand those ingredients. Try specifying amounts (e.g., "6 egg whites").')
                }
            } catch (err) {
                if (retryCount < 1 && (err.name === 'AbortError' || err.name === 'TypeError')) {
                    console.warn('Retrying search due to transient error...', err)
                    return performFetch(retryCount + 1)
                }

                console.error('Search Error:', err)
                if (err.name === 'AbortError') {
                    setError('Request timed out. Please check your internet connection.')
                } else if (err.message.includes('fetch') || err.name === 'TypeError') {
                    setError('Connection closed by server. This may be due to an adblocker, firewall, or offline network.')
                } else {
                    setError(err.message || 'API connection failed.')
                }
            } finally {
                setLoading(false)
            }
        }

        performFetch()
    }

    const commitReview = () => {
        if (!activeMeal) {
            startMeal(getSuggestedMealName())
        }
        if (pendingReview) {
            pendingReview.forEach(item => addToActiveMeal(item))
            setPendingReview(null)
        }
    }

    const handleSaveMeal = () => {
        if (!activeMeal) return

        if (isEditingMeal) {
            updateMeal(activeMeal)
            setIsEditingMeal(false)
            cancelActiveMeal()
        } else {
            const today = new Date().setHours(0, 0, 0, 0)
            const customTimestamp = selectedDate !== today ? selectedDate : null
            saveActiveMeal(customTimestamp)
        }
    }

    const handleEditMeal = (meal) => {
        // Load meal into active state
        startMeal(meal.name)
        meal.items.forEach(item => addToActiveMeal(item))
        // We need to keep the ID to update it
        updateActiveMeal({ id: meal.id, timestamp: meal.timestamp })
        setIsEditingMeal(true)
        setNutritionTab('track')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const updatePendingItem = (index, field, value) => {
        setPendingReview(prev => {
            const updated = [...prev]
            const item = updated[index]

            if (field === 'amount') {
                const ratio = value / (item.originalAmount || 1)
                updated[index] = {
                    ...item,
                    amount: value,
                    protein: Math.round((item.baseMacros.protein || 0) * ratio),
                    calories: Math.round((item.baseMacros.calories || 0) * ratio),
                    carbs: Math.round((item.baseMacros.carbs || 0) * ratio),
                    fat: Math.round((item.baseMacros.fat || 0) * ratio)
                }
            } else {
                updated[index] = { ...item, [field]: value }
            }
            return updated
        })
    }

    return (
        <div className="nutrition-logger-screen">
            <header className="nutrition-header-premium">
                <div style={{ width: '44px' }} /> {/* Spacer */}
                <div className="nutrition-segmented-control glass">
                    <button
                        className={`segment-btn ${nutritionTab === 'track' ? 'active' : ''}`}
                        onClick={() => setNutritionTab('track')}
                    >
                        Track
                    </button>
                    <button
                        className={`segment-btn ${nutritionTab === 'history' ? 'active' : ''}`}
                        onClick={() => setNutritionTab('history')}
                    >
                        History
                    </button>
                    <motion.div
                        className="segment-pill"
                        animate={{ x: nutritionTab === 'track' ? 0 : '100%' }}
                        transition={{ type: 'spring', bounce: 0.2, duration: 0.6 }}
                    />
                </div>
                <div className="header-actions">
                    {!isOnline && (
                        <div className="offline-badge">
                            <AlertCircle size={14} /> Offline
                        </div>
                    )}
                    <button className="settings-toggle-btn glass" onClick={() => setShowSettings(true)}>
                        <Activity size={20} />
                    </button>
                </div>
            </header>

            <div className="nutrition-scroll-view">
                {nutritionTab === 'track' ? (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="track-tab">
                        <section className="search-landing">
                            {selectedDate !== new Date().setHours(0, 0, 0, 0) && (
                                <div className="past-date-badge glass">
                                    <Activity size={14} />
                                    <span>Logging for {formatDateHeader(selectedDate)}</span>
                                    <button onClick={() => setSelectedDate(new Date().setHours(0, 0, 0, 0))}>Reset to Today</button>
                                </div>
                            )}
                            <h1 className="landing-title">{isEditingMeal ? 'Editing Meal' : "What's on the menu?"}</h1>
                            <form className="nlp-form-premium" onSubmit={handleNlpSearch}>
                                <div className="search-bar-elite glass-heavy shadow-glow">
                                    <Brain size={24} className="ai-icon" />
                                    <input
                                        type="text"
                                        placeholder={activeMeal ? `Add to ${activeMeal.name}...` : "Ex: 2 eggs and a banana"}
                                        value={nlpInput}
                                        onChange={(e) => setNlpInput(e.target.value)}
                                        autoFocus
                                    />
                                    <button type="submit" className="search-btn-circle" disabled={loading || !nlpInput}>
                                        {loading ? <div className="spinner-small" /> : <ArrowRight size={20} />}
                                    </button>
                                </div>
                            </form>
                            {error && <p className="error-note"><AlertCircle size={14} /> {error}</p>}

                            {!activeMeal && (
                                <div style={{ marginTop: '24px', textAlign: 'center' }}>
                                    <button
                                        className="btn-start-meal-cta"
                                        onClick={() => startMeal(getSuggestedMealName())}
                                    >
                                        <Utensils size={18} />
                                        Start New Meal
                                    </button>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-dim)', marginTop: '12px' }}>
                                        Start a meal to add multiple dishes before saving
                                    </p>
                                </div>
                            )}
                        </section>

                        <AnimatePresence>
                            {pendingReview && (
                                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="modal-overlay">
                                    <motion.div initial={{ scale: 0.9, y: 30 }} animate={{ scale: 1, y: 0 }} className="review-card-premium glass-heavy">
                                        <div className="review-header">
                                            <div className="review-title-section">
                                                <h3>Review & Confirm</h3>
                                                <p className="review-subtitle">{pendingReview.length} item{pendingReview.length > 1 ? 's' : ''} detected</p>
                                            </div>
                                            <button className="close-btn-premium" onClick={() => setPendingReview(null)}>
                                                <X size={20} />
                                            </button>
                                        </div>

                                        <div className="review-items-premium">
                                            {pendingReview.map((item, idx) => (
                                                <div key={idx} className="food-item-card glass">
                                                    <div className="food-item-header">
                                                        <span className="food-name">{item.name}</span>
                                                        <div className="food-serving-edit shadow-glow-soft">
                                                            <button
                                                                className="stepper-btn"
                                                                onClick={() => updatePendingItem(idx, 'amount', Math.max(0, (item.amount || 0) - 0.5))}
                                                            >
                                                                <ChevronDown size={14} />
                                                            </button>
                                                            <input
                                                                type="number"
                                                                inputMode="decimal"
                                                                className="food-serving-input"
                                                                value={item.amount}
                                                                onChange={(e) => updatePendingItem(idx, 'amount', parseFloat(e.target.value) || 0)}
                                                            />
                                                            <button
                                                                className="stepper-btn"
                                                                onClick={() => updatePendingItem(idx, 'amount', (item.amount || 0) + 0.5)}
                                                            >
                                                                <ChevronUp size={14} />
                                                            </button>
                                                            <span className="unit-label">{item.unit}</span>
                                                        </div>
                                                    </div>
                                                    <div className="food-macros-grid">
                                                        <div className="macro-pill protein-pill">
                                                            <span className="macro-label">Protein</span>
                                                            <span className="macro-value">{item.protein}g</span>
                                                        </div>
                                                        <div className="macro-pill calories-pill">
                                                            <span className="macro-label">Calories</span>
                                                            <span className="macro-value">{item.calories}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        <button className="btn-add-premium" onClick={commitReview}>
                                            <Check size={20} />
                                            Add to Meal
                                        </button>
                                    </motion.div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {activeMeal && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="active-meal-inline glass"
                                style={{
                                    margin: '24px auto',
                                    maxWidth: '600px',
                                    padding: '20px',
                                    borderRadius: '20px',
                                    border: '1px solid rgba(99, 102, 241, 0.3)',
                                    background: 'rgba(30, 41, 59, 0.6)',
                                    overflow: 'hidden'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                                    {isEditingMeal ? <Check size={20} className="text-primary" /> : <Utensils size={20} className="text-primary" />}
                                    <input
                                        className="tray-title-input"
                                        value={activeMeal.name}
                                        onChange={e => updateActiveMeal({ name: e.target.value })}
                                        style={{
                                            background: 'none',
                                            border: 'none',
                                            color: '#fff',
                                            fontWeight: '800',
                                            fontSize: '1.1rem',
                                            flex: 1,
                                            outline: 'none',
                                            borderBottom: '1px dashed rgba(255, 255, 255, 0.2)',
                                            padding: '4px 0'
                                        }}
                                    />
                                    <span className="tray-protein">{activeMeal.items.reduce((s, i) => s + (i.protein || 0), 0)}g P</span>
                                </div>

                                {activeMeal.items.length > 0 && (
                                    <div className="tray-items-list" style={{ marginBottom: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {activeMeal.items.map((item, idx) => (
                                            <div key={idx} className="tray-item-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '8px 12px', borderRadius: '10px', fontSize: '0.9rem' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                    <span style={{ color: '#fff', fontWeight: '600' }}>{item.name}</span>
                                                    <span style={{ color: 'var(--text-dim)', fontSize: '0.8rem' }}>{item.amount}{item.unit}</span>
                                                </div>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <span style={{ color: 'var(--primary-light)', fontWeight: '700', fontSize: '0.8rem' }}>{item.protein}g P</span>
                                                    <button
                                                        onClick={() => removeFromActiveMeal(idx)}
                                                        style={{ background: 'none', border: 'none', color: 'rgba(239, 68, 68, 0.6)', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: '12px' }}>
                                    <button className="btn-cancel-flat" onClick={() => {
                                        cancelActiveMeal()
                                        setIsEditingMeal(false)
                                    }}>Cancel</button>
                                    <button className="btn-save-premium" onClick={handleSaveMeal}>
                                        {isEditingMeal ? 'Update Meal' : 'Save Meal'}
                                    </button>
                                </div>
                            </motion.div>
                        )}

                        <div className="track-options-row">
                            <div className="manual-toggle-btn glass" style={{
                                padding: '12px 20px',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                cursor: 'pointer',
                                width: 'fit-content',
                                margin: '0 auto 20px',
                                fontWeight: '700',
                                color: 'var(--text-dim)',
                                border: '1px solid rgba(255,255,255,0.05)'
                            }} onClick={() => setMode(mode === 'daily' ? 'manual' : 'daily')}>
                                {mode === 'daily' ? <Plus size={16} /> : <ArrowRight size={16} style={{ transform: 'rotate(180deg)' }} />}
                                {mode === 'daily' ? 'Manual Entry' : 'Back to Logs'}
                            </div>
                        </div>

                        {mode === 'manual' ? (
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{
                                maxWidth: '400px',
                                margin: '0 auto',
                                padding: '24px',
                                borderRadius: '24px',
                                background: 'rgba(255,255,255,0.03)',
                                border: '1px solid rgba(255,255,255,0.05)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '16px'
                            }}>
                                <div className="manual-tab-switcher" style={{ display: 'flex', background: 'rgba(0,0,0,0.2)', padding: '4px', borderRadius: '10px', marginBottom: '8px' }}>
                                    <button
                                        onClick={() => setManualTab('new')}
                                        style={{ flex: 1, padding: '8px', border: 'none', borderRadius: '8px', background: manualTab === 'new' ? 'var(--primary)' : 'transparent', color: manualTab === 'new' ? '#fff' : 'var(--text-dim)', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s' }}
                                    >New Entry</button>
                                    <button
                                        onClick={() => setManualTab('saved')}
                                        style={{ flex: 1, padding: '8px', border: 'none', borderRadius: '8px', background: manualTab === 'saved' ? 'var(--primary)' : 'transparent', color: manualTab === 'saved' ? '#fff' : 'var(--text-dim)', fontWeight: '700', fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s' }}
                                    >Saved Dishes</button>
                                </div>
                                {manualTab === 'new' ? (
                                    <>
                                        <input
                                            style={{ background: 'rgba(0,0,0,0.2)', border: 'none', padding: '14px', borderRadius: '12px', color: '#fff', fontSize: '1rem' }}
                                            placeholder="Food Name" value={manualName} onChange={e => setManualName(e.target.value)}
                                        />
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                            <CustomNumberInput placeholder="Protein (g)" value={manualProtein} onChange={e => setManualProtein(e.target.value)} />
                                            <CustomNumberInput placeholder="Calories" value={manualCalories} onChange={e => setManualCalories(e.target.value)} />
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                                            <CustomNumberInput placeholder="Carbs (g)" value={manualCarbs} onChange={e => setManualCarbs(e.target.value)} />
                                            <CustomNumberInput placeholder="Fat (g)" value={manualFat} onChange={e => setManualFat(e.target.value)} />
                                        </div>

                                        <div
                                            onClick={() => setSaveForLater(!saveForLater)}
                                            style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '4px' }}
                                        >
                                            <div style={{
                                                width: '20px', height: '20px', borderRadius: '6px',
                                                border: '2px solid var(--primary)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                background: saveForLater ? 'var(--primary)' : 'transparent',
                                                transition: 'all 0.2s'
                                            }}>
                                                {saveForLater && <Check size={14} color="#fff" />}
                                            </div>
                                            <span style={{ fontSize: '0.9rem', color: saveForLater ? '#fff' : 'var(--text-dim)', fontWeight: '600' }}>Save dish for later</span>
                                        </div>

                                        <button className="btn-save-premium" onClick={() => {
                                            if (!activeMeal) startMeal(getSuggestedMealName())
                                            const item = {
                                                name: manualName || 'Manual Entry',
                                                protein: parseInt(manualProtein) || 0,
                                                calories: parseInt(manualCalories) || 0,
                                                carbs: parseInt(manualCarbs) || 0,
                                                fat: parseInt(manualFat) || 0,
                                                amount: 1,
                                                unit: 'qty'
                                            }
                                            addToActiveMeal(item)
                                            if (saveForLater) {
                                                addSavedDish(item)
                                            }
                                            setManualName(''); setManualProtein(''); setManualCalories(''); setManualCarbs(''); setManualFat(''); setSaveForLater(false); setMode('daily')
                                        }}>Add to Meal</button>
                                    </>
                                ) : (
                                    <div className="saved-dishes-picker">
                                        {savedDishes.length === 0 ? (
                                            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-dim)', fontSize: '0.9rem' }}>No saved dishes yet.</div>
                                        ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '300px', overflowY: 'auto', paddingRight: '4px' }}>
                                                {savedDishes.map(dish => (
                                                    <div key={dish.id} className="saved-dish-row glass" style={{ padding: '16px', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                        <div onClick={() => {
                                                            if (!activeMeal) startMeal(getSuggestedMealName())
                                                            addToActiveMeal(dish)
                                                            setMode('daily')
                                                        }} style={{ flex: 1, cursor: 'pointer' }}>
                                                            <div style={{ fontWeight: '800', color: '#fff', fontSize: '1rem' }}>{dish.name}</div>
                                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>{dish.calories} kcal • {dish.protein}g P</div>
                                                        </div>
                                                        <button
                                                            onClick={() => removeSavedDish(dish.id)}
                                                            style={{ background: 'none', border: 'none', color: 'rgba(239, 68, 68, 0.4)', cursor: 'pointer', padding: '8px' }}
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        ) : (
                            <div className="todays-logs-list" style={{ marginTop: '20px' }}>
                                <h2 style={{ fontSize: '1rem', fontWeight: '800', color: 'var(--text-dim)', marginBottom: '16px', letterSpacing: '0.05em' }}>
                                    {selectedDate === new Date().setHours(0, 0, 0, 0) ? "TODAY'S LOGS" : `${formatDateHeader(selectedDate).toUpperCase()}'S LOGS`}
                                </h2>
                                {filteredMeals.length === 0 ? (
                                    <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-dim)', borderRadius: '24px', background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.1)' }}>No meals logged yet.</div>
                                ) : (
                                    [...filteredMeals].reverse().map(meal => (
                                        <MealCard key={meal.id} meal={meal} expanded={expandedMeals[meal.id]} onToggle={() => setExpandedMeals(p => ({ ...p, [meal.id]: !p[meal.id] }))} onDelete={() => setItemToDelete(meal)} onEdit={() => handleEditMeal(meal)} trackedNutrients={trackedNutrients} />
                                    ))
                                )}
                            </div>
                        )}
                    </motion.div>
                ) : (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="history-tab">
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
                                        <CalendarWidget selectedDate={selectedDate} onDateSelect={(d) => { setSelectedDate(d); setShowCalendar(false); }} nutritionLog={nutritionLog} />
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

                            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center' }}>
                                <button className="btn-start-meal-cta" onClick={() => {
                                    setNutritionTab('track')
                                    if (!activeMeal) startMeal(getSuggestedMealName())
                                }}>
                                    <Plus size={18} /> Add Entry for this day
                                </button>
                            </div>
                        </section>

                        <div className="history-summary-elite">
                            {trackedNutrients.includes('calories') && (
                                <div className="summary-stat-card glass-glow">
                                    <div className="stat-icon"><Flame size={20} /></div>
                                    <div className="stat-info">
                                        <span className="stat-val">{daySummary.calories}</span>
                                        <span className="stat-lbl">Calories</span>
                                    </div>
                                </div>
                            )}
                            {trackedNutrients.includes('protein') && (
                                <div className="summary-stat-card glass-glow primary">
                                    <div className="stat-icon"><Activity size={20} /></div>
                                    <div className="stat-info">
                                        <span className="stat-val">{daySummary.protein}g</span>
                                        <span className="stat-lbl">Protein</span>
                                    </div>
                                </div>
                            )}
                            {trackedNutrients.includes('carbs') && (
                                <div className="summary-stat-card glass-glow">
                                    <div className="stat-icon" style={{ color: '#fbbf24' }}><Utensils size={20} /></div>
                                    <div className="stat-info">
                                        <span className="stat-val">{daySummary.carbs}g</span>
                                        <span className="stat-lbl">Carbs</span>
                                    </div>
                                </div>
                            )}
                            {trackedNutrients.includes('fat') && (
                                <div className="summary-stat-card glass-glow">
                                    <div className="stat-icon" style={{ color: '#ef4444' }}><Activity size={20} /></div>
                                    <div className="stat-info">
                                        <span className="stat-val">{daySummary.fat}g</span>
                                        <span className="stat-lbl">Fat</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="history-list-premium">
                            {filteredMeals.length === 0 ? (
                                <div className="empty-history-premium glass">
                                    <Utensils size={40} className="text-dim" />
                                    <h3>Empty day</h3>
                                    <p>No nutrition data found for this date.</p>
                                </div>
                            ) : (
                                <div className="meal-history-list">
                                    {filteredMeals.map(meal => (
                                        <MealCard
                                            key={meal.id}
                                            meal={meal}
                                            expanded={expandedMeals[meal.id]}
                                            onToggle={() => setExpandedMeals(prev => ({ ...prev, [meal.id]: !prev[meal.id] }))}
                                            onDelete={() => setItemToDelete(meal)}
                                            onEdit={() => handleEditMeal(meal)}
                                            trackedNutrients={trackedNutrients}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </div>

            <AnimatePresence>
                {showSettings && (
                    <div className="modal-overlay" onClick={() => setShowSettings(false)}>
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            className="review-card-premium glass-heavy"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="review-header">
                                <div className="review-title-section" style={{ textAlign: 'left' }}>
                                    <h3>Macro Settings</h3>
                                    <p className="review-subtitle">Select nutrients to visualize</p>
                                </div>
                                <button className="close-btn-premium" onClick={() => setShowSettings(false)}><X size={20} /></button>
                            </div>

                            <div className="nutrient-settings-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '32px' }}>
                                {[
                                    { id: 'calories', label: 'Calories', icon: <Flame size={18} /> },
                                    { id: 'protein', label: 'Protein', icon: <Activity size={18} /> },
                                    { id: 'carbs', label: 'Carbs', icon: <Utensils size={18} /> },
                                    { id: 'fat', label: 'Fat', icon: <Plus size={18} /> }
                                ].map(n => (
                                    <button
                                        key={n.id}
                                        className={`nutrient-toggle-card glass ${trackedNutrients.includes(n.id) ? 'active' : ''}`}
                                        onClick={() => {
                                            const updated = trackedNutrients.includes(n.id)
                                                ? trackedNutrients.filter(t => t !== n.id)
                                                : [...trackedNutrients, n.id];
                                            updateProfile({ trackedNutrients: updated });
                                        }}
                                        style={{
                                            padding: '20px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '12px',
                                            borderRadius: '20px',
                                            border: '1px solid rgba(255,255,255,0.05)',
                                            background: trackedNutrients.includes(n.id) ? 'var(--primary-gradient)' : 'rgba(255,255,255,0.02)',
                                            color: trackedNutrients.includes(n.id) ? '#fff' : 'var(--text-dim)',
                                            cursor: 'pointer',
                                            transition: 'all 0.3s'
                                        }}
                                    >
                                        {n.icon}
                                        <span style={{ fontWeight: '800', fontSize: '0.9rem' }}>{n.label}</span>
                                    </button>
                                ))}
                            </div>

                            <button className="btn-add-premium" onClick={() => setShowSettings(false)}>
                                Done
                            </button>
                        </motion.div>
                    </div>
                )}
                <AnimatePresence>
                    {itemToDelete && (
                        <ConfirmModal
                            title="Delete Meal?"
                            message="Are you sure you want to remove this meal? This action cannot be undone."
                            onConfirm={() => {
                                removeMeal(itemToDelete.timestamp)
                                setItemToDelete(null)
                            }}
                            onCancel={() => setItemToDelete(null)}
                        />
                    )}
                </AnimatePresence>
            </AnimatePresence>
        </div>
    )
}

const ConfirmModal = ({ title, message, onConfirm, onCancel }) => (
    <div className="modal-overlay" onClick={onCancel}>
        <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="confirm-modal-box glass-heavy shadow-glow"
            onClick={e => e.stopPropagation()}
        >
            <div className="confirm-icon-wrapper">
                <Trash2 size={32} />
            </div>
            <h3>{title}</h3>
            <p>{message}</p>
            <div className="confirm-actions">
                <button className="confirm-cancel-btn" onClick={onCancel}>Cancel</button>
                <button className="confirm-delete-btn" onClick={onConfirm}>Delete</button>
            </div>
        </motion.div>
    </div>
)

const CustomNumberInput = ({ value, onChange, placeholder }) => {
    const handleStep = (step) => {
        const current = parseInt(value) || 0;
        onChange({ target: { value: Math.max(0, current + step).toString() } });
    }

    return (
        <div className="manual-input-wrapper" style={{ width: '100%' }}>
            <input
                style={{ width: '100%', boxSizing: 'border-box', background: 'rgba(0,0,0,0.2)', border: 'none', padding: '14px', paddingRight: '40px', borderRadius: '12px', color: '#fff', fontSize: '1rem' }}
                type="number"
                inputMode="decimal"
                placeholder={placeholder}
                value={value}
                onChange={onChange}
            />
            <div className="stepper-controls">
                <button className="stepper-btn-mini" onClick={() => handleStep(1)}><ChevronUp size={14} /></button>
                <button className="stepper-btn-mini" onClick={() => handleStep(-1)}><ChevronDown size={14} /></button>
            </div>
        </div>
    )
}

const MealCard = ({ meal, expanded, onToggle, onDelete, onEdit, trackedNutrients = [] }) => (
    <motion.div layout className="meal-card-elite glass">
        <div className="meal-card-main" onClick={onToggle}>
            <div className="meal-info">
                <span className="meal-name">{meal.name || 'Meal'}</span>
                <span className="meal-meta">{meal.items?.length || 0} items • {meal.totalCalories || 0} kcal</span>
            </div>
            <div className="meal-actions">
                <div className="meal-macro-pills">
                    {trackedNutrients.includes('protein') && <div className="meal-protein-tag">{meal.totalProtein || 0}g P</div>}
                    {trackedNutrients.includes('carbs') && <div className="meal-carbs-tag">{meal.totalCarbs || 0}g C</div>}
                    {trackedNutrients.includes('fat') && <div className="meal-fat-tag">{meal.totalFat || 0}g F</div>}
                </div>
                <button className="edit-btn-mini" onClick={(e) => { e.stopPropagation(); onEdit(); }}>
                    <Plus size={14} style={{ transform: 'rotate(45deg)', position: 'absolute', top: '-2px', right: '-2px', display: 'none' }} />
                    <Activity size={16} />
                </button>
                <button className="trash-btn-mini" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
                    <Trash2 size={16} />
                </button>
                <div className={`chevron ${expanded ? 'rotated' : ''}`}><ChevronDown size={18} /></div>
            </div>
        </div>
        <AnimatePresence>
            {expanded && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="meal-details-dropdown">
                    {meal.items?.map((item, i) => (
                        <div key={i} className="detail-row">
                            <span className="detail-name">{item.name} <small>{item.amount}{item.unit}</small></span>
                            <span className="detail-macros">
                                {trackedNutrients.includes('calories') && <span>{item.calories} kcal </span>}
                                {trackedNutrients.includes('protein') && <span>• {item.protein}g P</span>}
                            </span>
                        </div>
                    ))}
                </motion.div>
            )}
        </AnimatePresence>
    </motion.div>
)

export default NutritionLogger
