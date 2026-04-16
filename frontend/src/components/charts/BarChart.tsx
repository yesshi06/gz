import { memo } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

interface BarDataset {
  label: string
  data: number[]
  backgroundColor?: string
  borderColor?: string
  borderWidth?: number
  borderRadius?: number
}

interface BarChartProps {
  labels: string[]
  datasets: BarDataset[]
  height?: number
  showLegend?: boolean
  yTickCallback?: (v: number | string) => string
  horizontal?: boolean
  stacked?: boolean
}

export default memo(function BarChart({
  labels, datasets, height = 280, showLegend = false,
  yTickCallback, horizontal = false, stacked = false,
}: BarChartProps) {
  const chartDatasets = datasets.map(ds => ({
    ...ds,
    backgroundColor: ds.backgroundColor || 'rgba(79,107,246,0.15)',
    borderColor: ds.borderColor || '#4F6BF6',
    borderWidth: ds.borderWidth ?? 1.5,
    borderRadius: ds.borderRadius ?? 6,
  }))

  return (
    <div className="chart-wrapper" style={{ height }}>
      <Bar
        data={{ labels, datasets: chartDatasets }}
        options={{
          indexAxis: horizontal ? 'y' : 'x',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: showLegend } },
          scales: {
            x: {
              stacked,
              grid: { display: horizontal },
            },
            y: {
              stacked,
              beginAtZero: true,
              grid: { color: '#F1F5F9' },
              ticks: yTickCallback ? { callback: yTickCallback } : undefined,
            },
          },
        }}
      />
    </div>
  )
})
