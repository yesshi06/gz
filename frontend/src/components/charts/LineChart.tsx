import { memo } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

interface LineDataset {
  label: string
  data: number[]
  borderColor?: string
  backgroundColor?: string
  fill?: boolean
  tension?: number
  pointRadius?: number
  yAxisID?: string
}

interface LineChartProps {
  labels: string[]
  datasets: LineDataset[]
  height?: number
  showLegend?: boolean
  yTickCallback?: (v: number | string) => string
  dualAxis?: boolean
  y1TickCallback?: (v: number | string) => string
}

export default memo(function LineChart({
  labels, datasets, height = 280, showLegend = true,
  yTickCallback, dualAxis = false, y1TickCallback,
}: LineChartProps) {
  const chartDatasets = datasets.map(ds => ({
    ...ds,
    borderColor: ds.borderColor || '#4F6BF6',
    backgroundColor: ds.backgroundColor || 'rgba(79,107,246,0.15)',
    fill: ds.fill ?? false,
    tension: ds.tension ?? 0.3,
    pointRadius: ds.pointRadius ?? 4,
  }))

  const scales: Record<string, object> = {
    x: { grid: { display: false } },
    y: {
      position: 'left' as const,
      beginAtZero: true,
      grid: { color: '#F1F5F9' },
      ticks: yTickCallback ? { callback: yTickCallback } : undefined,
    },
  }

  if (dualAxis) {
    scales.y1 = {
      position: 'right' as const,
      beginAtZero: true,
      grid: { display: false },
      ticks: y1TickCallback ? { callback: y1TickCallback } : undefined,
    }
  }

  return (
    <div className="chart-wrapper" style={{ height }}>
      <Line
        data={{ labels, datasets: chartDatasets }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: showLegend } },
          scales,
        }}
      />
    </div>
  )
})
