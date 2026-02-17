import React, { useState } from 'react'
import { X, Plus, Trash2, Search, Dumbbell } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import ExerciseSearch from './ExerciseSearch'
import { useStore } from './store'
import './RoutineBuilder.css'

const RoutineBuilder = ({ routineToEdit, onSave, onBack }) => {
    const { addRoutine, updateRoutine } = useStore()
    const [name, setName] = useState(routineToEdit?.name || '')
    const [exercises, setExercises] = useState(routineToEdit?.exercises || [])
    const [isAddingExercise, setIsAddingExercise] = useState(false)

    const handleSave = () => {
        if (!name || exercises.length === 0) return

        const routineData = { name, exercises }
        if (routineToEdit?.id) {
            updateRoutine(routineToEdit.id, routineData)
        } else {
            addRoutine(routineData)
        }
        onSave()
    }

    const removeExercise = (index) => {
        setExercises(exercises.filter((_, i) => i !== index))
    }

    return (
        <div className="routine-builder-overlay glass-heavy">
            <header className="builder-header">
                <button className="back-btn" onClick={onBack}><X size={24} /></button>
                <h2 className="title-gradient">{routineToEdit ? 'Edit Routine' : 'New Routine'}</h2>
                <button
                    className="save-btn"
                    disabled={!name || exercises.length === 0}
                    onClick={handleSave}
                >
                    Save
                </button>
            </header>

            <div className="builder-content">
                <div className="input-group glass">
                    <label>Routine Name</label>
                    <input
                        type="text"
                        placeholder="e.g. Leg Day"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoFocus
                    />
                </div>

                <div className="exercises-section">
                    <div className="section-header">
                        <h3>Exercises</h3>
                        <span className="count-pill">{exercises.length}</span>
                    </div>

                    <div className="builder-list">
                        {exercises.map((ex, idx) => (
                            <motion.div
                                layout
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                key={idx}
                                className="builder-item glass"
                            >
                                <div className="item-info">
                                    <Dumbbell size={16} className="text-primary" />
                                    <span>{typeof ex === 'string' ? ex : ex.name}</span>
                                </div>
                                <button className="remove-btn" onClick={() => removeExercise(idx)}>
                                    <Trash2 size={16} />
                                </button>
                            </motion.div>
                        ))}
                    </div>

                    <button className="add-ex-btn glass" onClick={() => setIsAddingExercise(true)}>
                        <Plus size={18} /> Add Exercise
                    </button>
                </div>
            </div>

            <AnimatePresence>
                {isAddingExercise && (
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        className="search-modal"
                    >
                        <ExerciseSearch
                            onSelect={(ex) => {
                                setExercises([...exercises, ex.name])
                                setIsAddingExercise(false)
                            }}
                            onBack={() => setIsAddingExercise(false)}
                        />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

export default RoutineBuilder
