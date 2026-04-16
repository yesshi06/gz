import { memo } from 'react'
import { Bubble } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  LinearScale,
  PointElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(LinearScale, PointElement, Tooltip, Legend)

interface BubblePoint {
  label: string
  x: number
  y: number
  r: number
}

interface BubbleChartProps {
  points: BubblePoint[]
  xLabel?: string
  yLabel?: string
  height?: number
}

export default memo(function BubbleChart({ points, xLabel = 'PE', yLabel = 'P/B', height = 280 }: BubbleChartProps) {
  const colors = ['#4F6BF6', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4', '#EC4899']

  const datasets = points.map((p, i) => ({
    label: p.label,
    data: [{ x: p.x, y: p.y, r: Math.max(6, Math.min(30, p.r)) }],
    backgroundColor: colors[i % colors.length] + '88',
    borderColor: colors[i % colors.length],
    borderWidth: 2,
  }))

  return (
    <div className="chart-wrapper" style={{ height }}>
      <Bubble
        data={{ datasets }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: true, position: 'top' } },
          scales: {
            x: {
              title: { display: true, text: xLabel },
              grid: { color: '#F1F5F9' },
            },
            y: {
              title: { display: true, text: yLabel },
              grid: { color: '#F1F5F9' },
            },
          },
        }}
      />
    </div>
  )
})
