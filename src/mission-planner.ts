import { create } from "zustand";
import { z } from "zod";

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

export type Waypoint = z.infer<typeof waypointSchema>;
export type Mission = z.infer<typeof missionSchema>;
export type Destination = string;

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


type Placement = { kind: "add" } | { kind: "move"; index: number };

type MissionPlanner = {
  missions: Mission[];
  mission: Mission | null;
  placement: Placement | null;
  pending: Destination | null;
  error: string;
  notice: string;
  select: (destination: Destination) => void;
  save: () => void;
  saveAndSwitch: () => void;
  discardAndSwitch: () => void;
  cancelSwitch: () => void;
  armPlacement: () => void;
  armMove: (index: number) => void;
  cancelPlacement: () => void;
  place: (waypoint: Waypoint) => void;
  rename: (name: string) => void;
  remove: (index: number) => void;
};

export function getMissionStatus({
  mission,
  missions,
}: Pick<MissionPlanner, "mission" | "missions">) {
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
  return { saved, canSave, dirty };
}

export const useMissionPlanner = create<MissionPlanner>((set, get) => {
  function open(destination: Destination, available = get().missions) {
    let mission = available.find((item) => item.id === destination) ?? null;
    if (destination === "new") {
      const number = Math.max(0, ...available.map((item) => item.number)) + 1;
      mission = { id: crypto.randomUUID(), number, name: `Mission ${number}`, waypoints: [] };
    }
    set({
      mission,
      placement: destination === "new" ? { kind: "add" } : null,
      pending: null,
      error: "",
      notice: "",
    });
  }

  function save(destination?: Destination) {
    const state = get();
    const { mission } = state;
    const { saved, canSave } = getMissionStatus(state);
    if (!mission || !canSave) return;
    const latest = readMissions();
    const nextNumber = Math.max(0, ...latest.map((item) => item.number)) + 1;
    const number = saved ? mission.number : nextNumber;
    const name = mission.name.trim();
    const normalized = {
      ...mission,
      number,
      name: !saved && name === `Mission ${mission.number}` ? `Mission ${number}` : name,
    };

    try {
      localStorage.setItem(storagePrefix + mission.id, JSON.stringify(normalized));
    } catch {
      set({ error: "Could not save this mission. Your edits are still here." });
      return;
    }

    const missions = readMissions();
    set({ missions, mission: normalized, error: "" });
    if (destination !== undefined) open(destination, missions);
    set({ notice: `${normalized.name} saved.` });
  }

  return {
    missions: readMissions(),
    mission: null,
    placement: null,
    pending: null,
    error: "",
    notice: "",
    select(destination) {
      const state = get();
      if (destination === state.mission?.id) return;
      if (getMissionStatus(state).dirty) set({ pending: destination, error: "" });
      else open(destination);
    },
    save: () => save(),
    saveAndSwitch() {
      const { pending } = get();
      if (pending !== null) save(pending);
    },
    discardAndSwitch() {
      const { pending } = get();
      if (pending !== null) open(pending);
    },
    cancelSwitch: () => set({ pending: null }),
    armPlacement() {
      if (get().mission) set({ placement: { kind: "add" }, notice: "" });
    },
    armMove(index) {
      if (get().mission?.waypoints[index]) {
        set({ placement: { kind: "move", index }, notice: "" });
      }
    },
    cancelPlacement: () => set({ placement: null }),
    place(waypoint) {
      const { mission, placement } = get();
      if (!mission || !placement) return;
      const result = waypointSchema.safeParse(waypoint);
      if (!result.success) return;

      const waypoints = [...mission.waypoints];
      const index = placement.kind === "add" ? waypoints.length : placement.index;
      waypoints[index] = result.data;
      const action = placement.kind === "add" ? "placed" : "moved";
      set({
        mission: { ...mission, waypoints },
        placement: null,
        error: "",
        notice: `Waypoint ${index + 1} ${action}.`,
      });
    },
    rename(name) {
      const { mission } = get();
      if (mission) set({ mission: { ...mission, name }, error: "", notice: "" });
    },
    remove(index) {
      const { mission, placement } = get();
      if (!mission?.waypoints[index]) return;
      let nextPlacement = placement;
      if (placement?.kind === "move") {
        if (placement.index === index) nextPlacement = null;
        else if (placement.index > index) {
          nextPlacement = { kind: "move", index: placement.index - 1 };
        }
      }
      set({
        mission: { ...mission, waypoints: mission.waypoints.filter((_, position) => position !== index) },
        placement: nextPlacement,
        error: "",
        notice: `Waypoint ${index + 1} removed.`,
      });
    },
  };
});
