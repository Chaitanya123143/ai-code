import { motion } from 'framer-motion'
import Icon from './icons'
import type { TaskTypeGroup } from '../types'
import { displayTask, taskGroups } from '../lib/tasks'

interface TaskSelectorProps {
  value: string
  onChange: (taskType: string) => void
  taskTypes: TaskTypeGroup | null
}

export default function TaskSelector({
  value,
  onChange,
  taskTypes,
}: TaskSelectorProps) {
  const groups = taskGroups(taskTypes)

  function renderGroup(label: string, provider: 'groq' | 'gemini', tasks: string[]) {
    return (
      <div className="space-y-1.5">
        <p className="label flex items-center gap-1.5">
          {label}
          <span
            className={`badge ${provider === 'groq' ? 'badge-emerald' : 'badge-violet'} !px-1.5 !text-[9px]`}
          >
            {provider === 'groq' ? 'Groq' : 'Gemini'}
          </span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {tasks.map((task) => {
            const active = value === task
            return (
              <button
                key={task}
                type="button"
                onClick={() => onChange(active ? '' : task)}
                aria-pressed={active}
                className={`chip ${active ? 'chip-active' : ''}`}
              >
                {active && <Icon name="check" size={12} />}
                <span className="capitalize">{displayTask(task)}</span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <motion.div layout className="space-y-4">
      <div className="flex items-center gap-1.5">
        <Icon name="sparkles" size={13} />
        <span className="label">Task type</span>
      </div>
      {renderGroup('Simple', 'groq', groups.simple)}
      {renderGroup('Complex', 'gemini', groups.complex)}
    </motion.div>
  )
}
