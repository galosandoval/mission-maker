import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { MissionMap } from "./MissionMap";

const waypointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const missionSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  name: z.string(),
  waypoints: z.array(waypointSchema),
});

type Waypoint = z.infer<typeof waypointSchema>;
type Mission = z.infer<typeof missionSchema>;
type Destination = string;

const storagePrefix = "mission-maker.mission.";

function readMissions(): Mission[] {
  const missions: Mission[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;
      const mission = parseStoredMission(localStorage.getItem(key));
      if (mission) missions.push(mission);
    }
  } catch {
    return missions;
  }
  return missions.sort((left, right) => left.number - right.number);
}

function parseStoredMission(serialized: string | null) {
  if (serialized === null) return;
  try {
    const result = missionSchema.safeParse(JSON.parse(serialized));
    if (result.success) return result.data;
  } catch {
    return;
  }
}

function App() {
  const planner = useMissionPlanner();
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
                disabled={!planner.canSave}
                onClick={planner.save}
              >
                Save
              </button>
            </div>
            <WaypointEditor
              key={planner.mission.id}
              waypoints={planner.mission.waypoints}
              placing={planner.placing}
              onArm={planner.armPlacement}
              onPlace={planner.place}
              onRemove={planner.remove}
            />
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
        <p role="status">{planner.status}</p>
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
            disabled={!planner.canSave}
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

function WaypointEditor({
  waypoints,
  placing,
  onArm,
  onPlace,
  onRemove,
}: {
  waypoints: Waypoint[];
  placing: boolean;
  onArm: () => void;
  onPlace: (waypoint: Waypoint) => void;
  onRemove: (index: number) => void;
}) {
  function submitWaypoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    onPlace({
      latitude: Number(fields.get("latitude")),
      longitude: Number(fields.get("longitude")),
    });
  }

  const placementPrompt =
    waypoints.length === 0 ? "Place your first waypoint" : "Place a waypoint";

  return (
    <section className="waypoints" aria-label="Waypoints">
      <h2>Waypoints</h2>
      <ol>
        {waypoints.map(({ latitude, longitude }, index) => (
          <li key={index}>
            <span>
              {latitude}, {longitude}
            </span>
            <button
              aria-label={`Remove waypoint ${index + 1}`}
              onClick={() => onRemove(index)}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      {placing ? (
        <form onSubmit={submitWaypoint}>
          <h3>{placementPrompt}</h3>
          <div className="coordinates">
            <label>
              Latitude
              <input
                name="latitude"
                type="number"
                min="-90"
                max="90"
                step="any"
                required
              />
            </label>
            <label>
              Longitude
              <input
                name="longitude"
                type="number"
                min="-180"
                max="180"
                step="any"
                required
              />
            </label>
          </div>
          <button className="primary">Place waypoint</button>
        </form>
      ) : (
        <button onClick={onArm}>Add waypoint</button>
      )}
    </section>
  );
}

function useMissionPlanner() {
  const [missions, setMissions] = useState(readMissions);
  const [mission, setMission] = useState<Mission | null>(null);
  const [placing, setPlacing] = useState(false);
  const [pending, setPending] = useState<Destination | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const saved = missions.find((candidate) => candidate.id === mission?.id);
  const canSave = Boolean(
    mission?.name.trim() && (saved || mission.waypoints.length > 0),
  );
  const dirty = Boolean(
    mission &&
    (saved
      ? saved.name !== mission.name ||
        JSON.stringify(saved.waypoints) !== JSON.stringify(mission.waypoints)
      : mission.waypoints.length > 0 ||
        mission.name !== `Mission ${mission.number}`),
  );

  function open(destination: Destination, available = missions) {
    if (destination === "new") {
      const number = Math.max(0, ...available.map((item) => item.number)) + 1;
      setMission({
        id: crypto.randomUUID(),
        number,
        name: `Mission ${number}`,
        waypoints: [],
      });
      setPlacing(true);
    } else {
      setMission(available.find((item) => item.id === destination) ?? null);
      setPlacing(false);
    }
    setPending(null);
    setError("");
    setNotice("");
  }

  function select(destination: Destination) {
    if (destination === mission?.id) return;
    if (dirty) {
      setError("");
      setPending(destination);
      return;
    }
    open(destination);
  }

  function save(destination?: Destination) {
    if (!mission || !canSave) return;
    const latest = readMissions();
    const nextNumber = Math.max(0, ...latest.map((item) => item.number)) + 1;
    const number = saved ? mission.number : nextNumber;
    const name = mission.name.trim();
    const normalized = {
      ...mission,
      number,
      name:
        !saved && name === `Mission ${mission.number}`
          ? `Mission ${number}`
          : name,
    };

    try {
      localStorage.setItem(
        storagePrefix + mission.id,
        JSON.stringify(normalized),
      );
    } catch {
      setError("Could not save this mission. Your edits are still here.");
      return;
    }

    const updated = readMissions();
    setMissions(updated);
    setMission(normalized);
    setError("");
    if (destination !== undefined) open(destination, updated);
    setNotice(`${normalized.name} saved.`);
  }

  function changeMission(next: Mission) {
    setMission(next);
    setError("");
    setNotice("");
  }

  function place(waypoint: Waypoint) {
    if (!mission || !placing) return;
    changeMission({ ...mission, waypoints: [...mission.waypoints, waypoint] });
    setPlacing(false);
    setNotice(`Waypoint ${mission.waypoints.length + 1} placed.`);
  }

  const unsaved = mission && (dirty || !saved) ? "Unsaved changes." : "";
  const status = [notice, unsaved].filter(Boolean).join(" ");

  return {
    missions,
    mission,
    placing,
    pending,
    canSave,
    error,
    status,
    select,
    place,
    save: () => save(),
    saveAndSwitch: () => {
      if (pending !== null) save(pending);
    },
    discardAndSwitch: () => {
      if (pending !== null) open(pending);
    },
    cancelSwitch: () => setPending(null),
    armPlacement: () => setPlacing(true),
    rename: (name: string) => {
      if (mission) changeMission({ ...mission, name });
    },
    remove: (index: number) => {
      if (mission)
        changeMission({
          ...mission,
          waypoints: mission.waypoints.filter(
            (_, position) => position !== index,
          ),
        });
    },
  };
}

export default App;
