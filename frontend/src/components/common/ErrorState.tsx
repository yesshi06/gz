interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export default function ErrorState({ message = '加载失败，请稍后重试', onRetry }: ErrorStateProps) {
  return (
    <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text2)' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
      <div style={{ fontSize: 16, marginBottom: 16 }}>{message}</div>
      {onRetry && (
        <button className="btn btn-outline" onClick={onRetry}>重试</button>
      )}
    </div>
  )
}
