interface StatCardProps {
  label: string
  value: string | number
  sub?: string
  warn?: boolean
}

export default function StatCard({ label, value, sub, warn }: StatCardProps) {
  return (
    <div className="stat-card" role="status" aria-label={`${label}: ${value}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {sub && <div className={`sub${warn ? ' warn' : ''}`}>{sub}</div>}
    </div>
  )
}
