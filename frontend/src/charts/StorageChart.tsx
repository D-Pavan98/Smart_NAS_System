import { useState, useEffect } from 'react';

interface ChartData {
  name: string;
  value: number;
  color?: string;
}

interface StorageChartProps {
  data: ChartData[];
  type: 'pie' | 'bar' | 'line';
  title?: string;
  height?: number;
}

export default function StorageChart({ data, type, title, height = 300 }: StorageChartProps) {
  const [chartData, setChartData] = useState<ChartData[]>(data);

  useEffect(() => {
    setChartData(data);
  }, [data]);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const renderPieChart = () => {
    const total = chartData.reduce((sum, item) => sum + item.value, 0);
    let currentAngle = 0;

    return (
      <div className="flex flex-col items-center">
        <svg width="200" height="200" viewBox="0 0 200 200">
          {chartData.map((item, index) => {
            const percentage = (item.value / total) * 100;
            const angle = (percentage / 100) * 360;
            const startAngle = currentAngle;
            const endAngle = currentAngle + angle;
            
            const x1 = 100 + 90 * Math.cos((startAngle * Math.PI) / 180);
            const y1 = 100 + 90 * Math.sin((startAngle * Math.PI) / 180);
            const x2 = 100 + 90 * Math.cos((endAngle * Math.PI) / 180);
            const y2 = 100 + 90 * Math.sin((endAngle * Math.PI) / 180);
            
            const largeArcFlag = angle > 180 ? 1 : 0;
            
            currentAngle = endAngle;

            return (
              <g key={index}>
                <path
                  d={`M 100 100 L ${x1} ${y1} A 90 90 0 ${largeArcFlag} 1 ${x2} ${y2} Z`}
                  fill={item.color || `hsl(${index * 360 / chartData.length}, 70%, 50%)`}
                  stroke="white"
                  strokeWidth="2"
                />
              </g>
            );
          })}
        </svg>
        <div className="mt-4 space-y-2">
          {chartData.map((item, index) => (
            <div key={index} className="flex items-center space-x-2">
              <div 
                className="w-4 h-4 rounded"
                style={{ backgroundColor: item.color || `hsl(${index * 360 / chartData.length}, 70%, 50%)` }}
              ></div>
              <span className="text-sm text-gray-700">{item.name}</span>
              <span className="text-sm text-gray-500">{formatBytes(item.value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderBarChart = () => {
    const maxValue = Math.max(...chartData.map(item => item.value));
    
    return (
      <div className="w-full">
        <div className="flex items-end space-x-2" style={{ height: `${height}px` }}>
          {chartData.map((item, index) => {
            const barHeight = (item.value / maxValue) * (height - 40);
            return (
              <div key={index} className="flex-1 flex flex-col items-center">
                <div 
                  className="w-full rounded-t"
                  style={{ 
                    height: `${barHeight}px`,
                    backgroundColor: item.color || `hsl(${index * 360 / chartData.length}, 70%, 50%)`
                  }}
                ></div>
                <div className="mt-2 text-xs text-gray-600 text-center">
                  <div>{item.name}</div>
                  <div>{formatBytes(item.value)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderLineChart = () => {
    const maxValue = Math.max(...chartData.map(item => item.value));
    const points = chartData.map((item, index) => {
      const x = (index / (chartData.length - 1)) * 100;
      const y = 100 - (item.value / maxValue) * 100;
      return `${x},${y}`;
    }).join(' ');

    return (
      <div className="w-full">
        <svg width="100%" height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map(value => (
            <line
              key={value}
              x1="0"
              y1={value}
              x2="100"
              y2={value}
              stroke="#e5e7eb"
              strokeWidth="0.5"
            />
          ))}
          
          {/* Data line */}
          <polyline
            points={points}
            fill="none"
            stroke="#3b82f6"
            strokeWidth="2"
          />
          
          {/* Data points */}
          {chartData.map((item, index) => {
            const x = (index / (chartData.length - 1)) * 100;
            const y = 100 - (item.value / maxValue) * 100;
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r="2"
                fill="#3b82f6"
              />
            );
          })}
        </svg>
        
        {/* X-axis labels */}
        <div className="flex justify-between mt-2">
          {chartData.map((item, index) => (
            <div key={index} className="text-xs text-gray-600 text-center">
              {item.name}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow p-6">
      {title && (
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
      )}
      
      <div className="flex justify-center">
        {type === 'pie' && renderPieChart()}
        {type === 'bar' && renderBarChart()}
        {type === 'line' && renderLineChart()}
      </div>
    </div>
  );
}
