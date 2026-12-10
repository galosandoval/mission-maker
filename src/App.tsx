import { useEffect, useRef } from "react";
import type { FormEvent } from "react";
import { MissionMap } from "./MissionMap";
import { getMissionStatus, useMissionPlanner } from "./mission-planner";
import type { Destination } from "./mission-planner";
import type { Mission, Waypoint } from "./mission-storage";

function App() {
  const planner = useMissionPlanner();
  const { saved, canSave, dirty } = getMissionStatus(planner);
  const unsaved = planner.mission && (dirty || !saved) ? "Unsaved changes." : "";
  const status = [planner.notice, unsaved].filter(Boolean).join(" ");
  const missionsSheet = useRef<HTMLDialogElement>(null);
  const switchDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (planner.pending !== null) switchDialog.current?.showModal();
    else switchDialog.current?.close();
  }, [planner.pending]);

  function select(destination: Destination) {
    missionsSheet.current?.close();
    planner.select(destination);
  }

  const missionList = (
    <MissionList
      missions={planner.missions}
      current={planner.mission?.id}
      onSelect={select}
    />
  );

  return (
    <div className="planner">
      <header className="topbar">
        <h1>Mission Maker</h1>
        <button
          className="mobile-missions"
          onClick={() => missionsSheet.current?.showModal()}
        >
          Missions
        </button>
      </header>
      <aside className="desktop-missions">{missionList}</aside>
      <dialog
        ref={missionsSheet}
        className="missions-sheet"
        aria-label="Missions"
      >
        <button onClick={() => missionsSheet.current?.close()}>Close</button>
        {missionList}
      </dialog>
      <main className="workspace">
        <MissionMap />
        {planner.mission ? (
          <>
            <div className="mission-header">
              <label>
                Mission name
                <input
                  value={planner.mission.name}
                  onChange={(event) => planner.rename(event.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={!canSave}
                onClick={planner.save}
              >
                Save
              </button>
            </div>
            <WaypointEditor key={planner.mission.id} />
          </>
        ) : (
          <div className="start">
            <h2>Plan a mission</h2>
            <button
              className="primary mobile-missions"
              onClick={() => select("new")}
            >
              New mission
            </button>
          </div>
        )}
        <p role="status">{status}</p>
        {planner.error && planner.pending === null && (
          <p role="alert">{planner.error}</p>
        )}
      </main>
      <dialog
        ref={switchDialog}
        aria-labelledby="switch-heading"
        onCancel={(event) => {
          event.preventDefault();
          planner.cancelSwitch();
        }}
      >
        <h2 id="switch-heading">Unsaved changes</h2>
        <p>Save your current mission before switching?</p>
        {planner.error && <p role="alert">{planner.error}</p>}
        <div className="dialog-actions">
          <button autoFocus onClick={planner.cancelSwitch}>
            Keep editing
          </button>
          <button onClick={planner.discardAndSwitch}>Discard and switch</button>
          <button
            className="primary"
            disabled={!canSave}
            onClick={planner.saveAndSwitch}
          >
            Save and switch
          </button>
        </div>
      </dialog>
    </div>
  );
}

function MissionList({
  missions,
  current,
  onSelect,
}: {
  missions: Mission[];
  current: string | undefined;
  onSelect: (destination: Destination) => void;
}) {
  return (
    <nav aria-label="Saved missions">
      <h2>Saved missions</h2>
      {missions.length === 0 && <p>No saved missions yet.</p>}
      {missions.length > 0 && (
        <ul className="mission-list">
          {missions.map((mission) => (
            <li key={mission.id}>
              <button
                aria-current={current === mission.id ? "true" : undefined}
                onClick={() => onSelect(mission.id)}
              >
                {mission.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" onClick={() => onSelect("new")}>
        New mission
      </button>
    </nav>
  );
}

function WaypointEditor() {
  const { mission, placement, armPlacement, armMove, remove, cancelPlacement, place } =
    useMissionPlanner();
  if (!mission) return null;

  const { waypoints } = mission;
  const moving = placement?.kind === "move" ? placement.index : null;
  let prompt = "Place a waypoint";
  if (moving !== null) prompt = `Move waypoint ${moving + 1}`;
  else if (waypoints.length === 0) prompt = "Place your first waypoint";

  return (
    <section className="waypoints" aria-label="Waypoints">
      <h2>Waypoints</h2>
      <ol>
        {waypoints.map(({ latitude, longitude }, index) => (
          <li key={index}>
            <div className="waypoint-row">
              <span>{latitude}, {longitude}</span>
              <button aria-label={`Move waypoint ${index + 1}`} onClick={() => armMove(index)}>
                Move
              </button>
              <button aria-label={`Remove waypoint ${index + 1}`} onClick={() => remove(index)}>
                Remove
              </button>
            </div>
          </li>
        ))}
      </ol>
      {placement ? (
        <WaypointCoordinates
          key={moving === null ? "add" : `move-${moving}`}
          prompt={prompt}
          waypoint={moving === null ? undefined : waypoints[moving]}
          onSubmit={place}
          onCancel={cancelPlacement}
        />
      ) : (
        <button onClick={armPlacement}>Add waypoint</button>
      )}
    </section>
  );
}

function WaypointCoordinates({
  prompt,
  waypoint,
  onSubmit,
  onCancel,
}: {
  prompt: string;
  waypoint: Waypoint | undefined;
  onSubmit: (waypoint: Waypoint) => void;
  onCancel: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    onSubmit({
      latitude: Number(fields.get("latitude")),
      longitude: Number(fields.get("longitude")),
    });
  }

  return (
    <form onSubmit={submit}>
      <h3>{prompt}</h3>
      <p>Click the map or enter coordinates.</p>
      <div className="coordinates">
        <label>
          Latitude
          <input name="latitude" type="number" min="-90" max="90" step="any" required
            defaultValue={waypoint?.latitude} />
        </label>
        <label>
          Longitude
          <input name="longitude" type="number" min="-180" max="180" step="any" required
            defaultValue={waypoint?.longitude} />
        </label>
      </div>
      <div className="dialog-actions">
        <button type="submit" className="primary">{waypoint ? "Move waypoint" : "Place waypoint"}</button>
        <button type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default App;
