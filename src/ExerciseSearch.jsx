import React, { useState, useMemo } from 'react'
import { Search, X, ChevronRight, Dumbbell } from 'lucide-react'
import exercisesData from './exercises.json'

const ExerciseSearch = ({ onSelect, onBack }) => {
    const [search, setSearch] = useState('')
    const [category, setCategory] = useState('all')

    const filteredExercises = useMemo(() => {
        return exercisesData.filter(ex => {
            const matchSearch = ex.name.toLowerCase().includes(search.toLowerCase())
            let matchCategory = category === 'all'

            if (category === 'back') {
                matchCategory = ex.primaryMuscles.some(m => ['lats', 'middle back', 'lower back', 'traps'].includes(m))
            } else if (category !== 'all') {
                matchCategory = ex.primaryMuscles.includes(category)
            }

            return matchSearch && matchCategory
        }).slice(0, 50) // Limit for performance
    }, [search, category])

    const categories = ['all', 'abdominals', 'hamstrings', 'quadriceps', 'shoulders', 'chest', 'back', 'biceps', 'triceps']

    return (
        <div className="exercise-search-screen">
            <header className="search-header">
                <button className="back-btn" onClick={onBack}><X size={24} /></button>
                <div className="search-input-wrapper glass">
                    <Search size={18} className="search-icon" />
                    <input
                        type="text"
                        placeholder="Search exercises..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        autoFocus
                    />
                </div>
            </header>

            <div className="category-scroll">
                {categories.map(cat => (
                    <button
                        key={cat}
                        className={`cat-chip ${category === cat ? 'active' : ''}`}
                        onClick={() => setCategory(cat)}
                    >
                        {cat}
                    </button>
                ))}
            </div>

            <div className="exercise-list">
                {filteredExercises.map(ex => (
                    <div key={ex.id} className="exercise-item glass" onClick={() => onSelect(ex)}>
                        <div className="ex-info">
                            <span className="ex-name">{ex.name}</span>
                            <span className="ex-meta">{ex.primaryMuscles.join(', ')} • {ex.equipment}</span>
                        </div>
                        <ChevronRight size={20} color="var(--text-dim)" />
                    </div>
                ))}
            </div>
        </div>
    )
}

export default ExerciseSearch
