const steps = [
  '选择公司',
  '公司详情',
  '可比公司',
  '估值分析',
  '估值结果',
]

interface StepBarProps {
  current: number  // 1-based
}

export default function StepBar({ current }: StepBarProps) {
  return (
    <div className="stepper" role="navigation" aria-label="估值流程步骤">
      {steps.map((label, i) => {
        const stepNum = i + 1
        const isDone = stepNum < current
        const isActive = stepNum === current
        const cls = isDone ? 'step done' : isActive ? 'step active' : 'step'

        return (
          <span key={stepNum} style={{ display: 'contents' }}>
            <div
              className={cls}
              role="listitem"
              aria-current={isActive ? 'step' : undefined}
              aria-label={`步骤 ${stepNum}: ${label}${isDone ? '（已完成）' : isActive ? '（当前步骤）' : ''}`}
            >
              <div className="circle" aria-hidden="true">{isDone ? '✓' : stepNum}</div>
              <div className="step-label">{label}</div>
            </div>
            {stepNum < steps.length && (
              <div className={`step-line${isDone ? ' done' : ''}`} aria-hidden="true" />
            )}
          </span>
        )
      })}
    </div>
  )
}
