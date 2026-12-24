import { MaintenanceError } from "../lib/gameApi";

export function MaintenanceScreen({ error }: { error: MaintenanceError }) {
  return (
    <div className="app">
      <div className="banned-screen">
        <img className="event-status-image" src="/AB5D68E2-5C40-4291-9667-D568EC1D122E.png" alt="" draggable={false} />
        <h1 className="banned-title">Технический перерыв</h1>
        <p className="banned-message">{error.message}</p>
        <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>
          Обновить страницу
        </button>
      </div>
    </div>
  );
}
