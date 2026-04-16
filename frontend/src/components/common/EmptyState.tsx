interface EmptyStateProps {
  message?: string
}

export default function EmptyState({ message = '暂无数据' }: EmptyStateProps) {
  return (
    <div style={{ textAlign: 'center', padding: '80px 0', color: 'var(--text2)' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
      <div style={{ fontSize: 16 }}>{message}</div>
    </div>
  )
}
