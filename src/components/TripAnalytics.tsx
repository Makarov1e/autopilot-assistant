import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { useSimStore } from '../useSimStore';
import { BarChart2 } from 'lucide-react';

export default function TripAnalytics() {
  const trip = useSimStore((s) => s.trip);

  const chartData = trip.speedHistory.map((s) => ({
    t: s.t.toFixed(0),
    speed: Math.round(s.speed),
  }));

  const dangerCount = trip.alerts.filter((a) => a.priority === 'danger').length;
  const warnCount = trip.alerts.filter((a) => a.priority === 'warning').length;

  return (
    <div className="card analytics-card">
      <div className="card-title">
        <BarChart2 size={14} /> Аналитика поездки
      </div>

      {/* Speed chart */}
      <div className="chart-wrap">
        {chartData.length < 2 ? (
          <p className="no-alerts">Запустите симуляцию для сбора данных...</p>
        ) : (
          <ResponsiveContainer width="100%" height={140}>
            <LineChart data={chartData} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="t" tick={{ fill: '#475569', fontSize: 10 }} label={{ value: 'сек', position: 'insideBottomRight', fill: '#475569', fontSize: 9 }} />
              <YAxis tick={{ fill: '#475569', fontSize: 10 }} domain={[0, 160]} />
              <Tooltip
                contentStyle={{ background: '#0f172a', border: '1px solid #1e293b', borderRadius: 6 }}
                labelStyle={{ color: '#94a3b8', fontSize: 11 }}
                itemStyle={{ color: '#3b82f6', fontSize: 11 }}
                formatter={(v) => [`${v} км/ч`, 'Скорость']}
              />
              <ReferenceLine y={90} stroke="#facc1550" strokeDasharray="4 4" label={{ value: '90', fill: '#facc15', fontSize: 9 }} />
              <Line
                type="monotone"
                dataKey="speed"
                stroke="#3b82f6"
                dot={false}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Stats row */}
      <div className="stats-row">
        <div className="stat-box">
          <span className="stat-val">{trip.distanceTravelled.toFixed(2)}</span>
          <span className="stat-key">км</span>
        </div>
        <div className="stat-box">
          <span className="stat-val" style={{ color: '#f87171' }}>{dangerCount}</span>
          <span className="stat-key">Опасных</span>
        </div>
        <div className="stat-box">
          <span className="stat-val" style={{ color: '#facc15' }}>{warnCount}</span>
          <span className="stat-key">Предупр.</span>
        </div>
        <div className="stat-box">
          <span className="stat-val" style={{ color: trip.safetyScore > 75 ? '#4ade80' : '#facc15' }}>
            {trip.safetyScore}
          </span>
          <span className="stat-key">Балл</span>
        </div>
      </div>

      {/* Event log */}
      {trip.alerts.length > 0 && (
        <div className="event-log">
          <div className="event-log-title">Лог событий</div>
          <div className="event-scroll">
            {[...trip.alerts].reverse().slice(0, 15).map((a) => (
              <div key={a.id} className="event-row">
                <span
                  className="event-dot"
                  style={{
                    background:
                      a.priority === 'danger' ? '#f87171' : a.priority === 'warning' ? '#facc15' : '#60a5fa',
                  }}
                />
                <span className="event-time">{new Date(a.timestamp).toLocaleTimeString()}</span>
                <span className="event-msg">{a.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
