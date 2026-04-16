import { memo } from 'react'
import { Pie, Doughnut } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(ArcElement, Tooltip, Legend)

interface PieChartProps {
  labels: string[]
  data: number[]
  colors?: string[]
  doughnut?: boolean
  legendPosition?: 'top' | 'bottom' | 'left' | 'right'
  height?: number
}

const DEFAULT_COLORS = [
  '#4F6BF6', '#8B5CF6', '#22C55E', '#06B6D4',
  '#F59E0B', '#EF4444', '#EC4899', '#94A3B8',
]

export default memo(function PieChart({
  labels, data, colors, doughnut = false,
  legendPosition = 'right', height = 280,
}: PieChartProps) {
  const Component = doughnut ? Doughnut : Pie
  return (
    <div className="chart-wrapper" style={{ height }}>
      <Component
        data={{
          labels,
          datasets: [{
            data,
            backgroundColor: colors || DEFAULT_COLORS.slice(0, data.length),
            borderWidth: 2,
            borderColor: '#fff',
          }],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: legendPosition } },
        }}
      />
    </div>
  )
})
