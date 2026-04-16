import { memo } from 'react'
import { Radar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend)

interface RadarDataset {
  label: string
  data: number[]
  borderColor?: string
  backgroundColor?: string
  pointRadius?: number
}

interface RadarChartProps {
  labels: string[]
  datasets: RadarDataset[]
  height?: number
  max?: number
}

export default memo(function RadarChart({ labels, datasets, height = 280, max }: RadarChartProps) {
  const chartDatasets = datasets.map(ds => ({
    ...ds,
    borderColor: ds.borderColor || '#4F6BF6',
    backgroundColor: ds.backgroundColor || 'rgba(79,107,246,0.15)',
    pointRadius: ds.pointRadius ?? 4,
  }))

  return (
    <div className="chart-wrapper" style={{ height }}>
      <Radar
        data={{ labels, datasets: chartDatasets }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              beginAtZero: true,
              max,
              grid: { color: '#E2E8F0' },
              ticks: { display: false },
            },
          },
        }}
      />
    </div>
  )
})
