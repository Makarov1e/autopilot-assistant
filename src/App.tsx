import SimulationCanvas from './components/SimulationCanvas';
import Dashboard from './components/Dashboard';
import RadarView from './components/RadarView';
import AlertPanel from './components/AlertPanel';
import TripAnalytics from './components/TripAnalytics';
import './App.css';

export default function App() {
  return (
    <div className="app">
      <div className="col-left">
        <div className="sim-wrap">
          <SimulationCanvas />
        </div>
        <div className="radar-row">
          <RadarView />
          <div className="radar-info">
            <p className="radar-label">Радар 360°</p>
            <p className="radar-sub">Зелёный — &gt;40 м</p>
            <p className="radar-sub" style={{ color: '#facc15' }}>Жёлтый — 20–40 м</p>
            <p className="radar-sub" style={{ color: '#f87171' }}>Красный — &lt;20 м</p>
            <p className="radar-sub" style={{ color: '#3b82f6', marginTop: 6 }}>● Ваш автомобиль</p>
          </div>
        </div>
      </div>
      <div className="col-right">
        <Dashboard />
        <AlertPanel />
        <TripAnalytics />
      </div>
    </div>
  );
}
