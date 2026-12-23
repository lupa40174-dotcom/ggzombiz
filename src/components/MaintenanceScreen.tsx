import { MaintenanceError } from "../lib/gameApi";

export function MaintenanceScreen({ error }: { error: MaintenanceError }) {
  return (
    <div className="app">
      <div className="banned-screen">
        <div className="banned-icon" aria-hidden="true">🛠️</div>
        <h1 className="banned-title">Технический перерыв</h1>
        <p className="banned-message">{error.message}</p>
        <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
          Обновить страницу
        </button>
      </div>
    </div>
  );
}
