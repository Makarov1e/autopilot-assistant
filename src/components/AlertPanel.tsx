import { AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import { useSimStore } from '../useSimStore';
import type { AlertPriority } from '../types';

function PriorityIcon({ priority }: { priority: AlertPriority }) {
  if (priority === 'danger') return <AlertCircle size={14} color="#f87171" />;
  if (priority === 'warning') return <AlertTriangle size={14} color="#facc15" />;
  return <Info size={14} color="#60a5fa" />;
}

const priorityBorder: Record<AlertPriority, string> = {
  danger: '#f8717140',
  warning: '#facc1540',
  info: '#60a5fa40',
};

export default function AlertPanel() {
  const alerts = useSimStore((s) => s.activeAlerts);
  const dismiss = useSimStore((s) => s.dismissAlert);

  return (
    <div className="card alert-panel">
      <div className="card-title">
        <AlertTriangle size={14} /> Активные предупреждения
        <span className="badge-count">{alerts.length}</span>
      </div>
      {alerts.length === 0 && (
        <p className="no-alerts">Всё в порядке — предупреждений нет</p>
      )}
      <div className="alert-list">
        {alerts.map((a) => (
          <div
            key={a.id}
            className="alert-item"
            style={{ borderLeft: `3px solid ${priorityBorder[a.priority]}` }}
          >
            <PriorityIcon priority={a.priority} />
            <div className="alert-body">
              <span className="alert-msg">{a.message}</span>
              <span className="alert-time">
                {new Date(a.timestamp).toLocaleTimeString()}
              </span>
            </div>
            <button className="alert-dismiss" onClick={() => dismiss(a.id)}>
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
