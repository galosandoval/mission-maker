import { create } from "zustand";
import { loadLastMissionViewed, loadMissions, rememberMissionViewed, saveMission, waypointSchema } from "./mission-storage";
import type { Mission, Waypoint } from "./mission-storage";

export type Destination = string | Mission;

type Placement = { kind: "add" } | { kind: "move"; index: number; resumeAdding: boolean };

function addingPlacement(placement: Placement | null): Placement | null {
  if (placement?.kind === "add") return placement;
  return placement?.resumeAdding ? { kind: "add" } : null;
}

type MissionPlanner = {
  missions: Mission[];
  mission: Mission | null;
  placement: Placement | null;
  guide: "first" | "second" | "review" | null;
  pending: Destination | null;
  selectionVersion: number;
  error: string;
  notice: string;
  select: (destination: Destination) => void;
  save: () => void;
  saveAndSwitch: () => void;
  discardAndSwitch: () => void;
  cancelSwitch: () => void;
  resetChanges: () => void;
  armPlacement: () => void;
  armMove: (index: number) => void;
  cancelPlacement: () => void;
  place: (waypoint: Waypoint) => void;
  rename: (name: string) => void;
  reorder: (index: number, direction: -1 | 1) => void;
  remove: (index: number) => void;
};

function guideForWaypointCount(guide: MissionPlanner["guide"], count: number): MissionPlanner["guide"] {
  if (guide === null) return null;
  if (count === 0) return "first";
  if (count === 1) return "second";
  return "review";
}

export function getMissionStatus({
  mission,
  missions,
  placement,
}: Pick<MissionPlanner, "mission" | "missions" | "placement">) {
  const saved = missions.find((candidate) => candidate.id === mission?.id);
  const dirty = Boolean(
    mission &&
      (saved
        ? saved.name !== mission.name ||
          JSON.stringify(saved.waypoints) !== JSON.stringify(mission.waypoints)
        : mission.waypoints.length > 0 ||
          mission.name !== `Mission ${mission.number}`),
  );
  const canSave = Boolean(
    dirty && mission && (saved || mission.waypoints.length > 0),
  );
  const label = dirty ? "Unsaved changes" : saved ? undefined : "Draft";
  const exportableMission =
    saved && !dirty && placement === null && saved.waypoints.length > 0
      ? saved
      : undefined;
  return { saved, canSave, dirty, exportableMission, label: mission ? label : undefined };
}

function createMissionId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}

export const useMissionPlanner = create<MissionPlanner>((set, get) => {
  const missions = loadMissions();
  const lastViewed = loadLastMissionViewed();
  let saveNoticeTimer: ReturnType<typeof setTimeout> | undefined;

  function open(destination: Destination, available = get().missions, notice = "") {
    if (typeof destination !== "string") {
      const imported = saveMission({ ...destination, id: createMissionId() }, "import");
      if (!imported) {
        set({ error: "Could not save the imported mission. Check that browser storage is available and try again." });
        return;
      }

      open(imported.mission.id, imported.missions, `${imported.mission.name} imported.`);
      return;
    }

    let mission = available.find((item) => item.id === destination) ?? null;
    if (destination === "new") {
      const number = Math.max(0, ...available.map((item) => item.number)) + 1;
      mission = { id: createMissionId(), number, name: `Mission ${number}`, waypoints: [] };
    }
    if (mission && destination !== "new") rememberMissionViewed(mission.id);
    set({
      missions: available,
      guide: destination === "new" ? "first" : null,
      mission,
      placement: destination === "new" ? { kind: "add" } : null,
      pending: null,
      error: "",
      notice,
    });
  }

  function save(destination?: Destination) {
    const state = get();
    const { mission } = state;
    const { saved, canSave } = getMissionStatus(state);
    if (!mission || !canSave) return;
    const result = saveMission(mission, saved ? "update" : "create");
    if (!result) {
      set({ error: "Could not save this mission. Your edits are still here.", notice: "" });
      return;
    }

    const notice = destination === undefined ? "Mission saved" : `${result.mission.name} saved.`;
    rememberMissionViewed(result.mission.id);
    set({ ...result, guide: null, placement: null, error: "", notice });
    if (destination !== undefined) open(destination, result.missions, notice);
    clearTimeout(saveNoticeTimer);
    saveNoticeTimer = setTimeout(() => {
      if (get().notice === notice) set({ notice: "" });
    }, 3000);
  }

  return {
    missions,
    mission: missions.find((mission) => mission.id === lastViewed) ?? null,
    guide: null,
    placement: null,
    pending: null,
    selectionVersion: 0,
    error: "",
    notice: "",
    select(destination) {
      const state = get();
      set({ selectionVersion: state.selectionVersion + 1 });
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
    resetChanges() {
      const state = get();
      const { mission } = state;
      const { saved, dirty } = getMissionStatus(state);
      if (!mission || !dirty) return;
      set({
        mission: saved ?? { ...mission, name: `Mission ${mission.number}`, waypoints: [] },
        guide: saved ? null : "first",
        placement: saved ? null : { kind: "add" },
        error: "",
        notice: saved ? "Restored the last save." : "Reset the mission draft.",
      });
    },
    armPlacement() {
      if (get().mission) set({ placement: { kind: "add" }, notice: "" });
    },
    armMove(index) {
      const { mission, placement } = get();
      if (mission?.waypoints[index]) {
        set({
          placement: { kind: "move", index, resumeAdding: addingPlacement(placement) !== null },
          notice: "",
        });
      }
    },
    cancelPlacement: () => set(({ guide, placement }) => ({
      placement: placement?.kind === "move" ? addingPlacement(placement) : guide === "first" ? placement : null,
    })),
    place(waypoint) {
      const { mission, placement, guide } = get();
      if (!mission || !placement) return;
      const result = waypointSchema.safeParse(waypoint);
      if (!result.success) return;

      const waypoints = [...mission.waypoints];
      const index = placement.kind === "add" ? waypoints.length : placement.index;
      waypoints[index] = result.data;
      const action = placement.kind === "add" ? "placed" : "moved";
      set({
        mission: { ...mission, waypoints },
        guide: guideForWaypointCount(guide, waypoints.length),
        placement: addingPlacement(placement),
        error: "",
        notice: `Waypoint ${index + 1} ${action}.`,
      });
    },
    rename(name) {
      const { mission } = get();
      if (mission) set({ mission: { ...mission, name }, error: "", notice: "" });
    },
    reorder(index, direction) {
      const { mission, placement } = get();
      const destination = index + direction;
      if (!mission?.waypoints[index] || !mission.waypoints[destination]) return;

      const waypoints = [...mission.waypoints];
      [waypoints[index], waypoints[destination]] = [waypoints[destination], waypoints[index]];

      let nextPlacement = placement;
      if (placement?.kind === "move") {
        if (placement.index === index) nextPlacement = { ...placement, index: destination };
        if (placement.index === destination) nextPlacement = { ...placement, index };
      }

      set({
        mission: { ...mission, waypoints },
        placement: nextPlacement,
        error: "",
        notice: `Waypoint ${index + 1} reordered to position ${destination + 1}.`,
      });
    },
    remove(index) {
      const { mission, placement, guide } = get();
      if (!mission?.waypoints[index]) return;
      const waypoints = mission.waypoints.filter((_, position) => position !== index);
      let nextPlacement = placement;
      if (placement?.kind === "move") {
        if (placement.index === index) nextPlacement = addingPlacement(placement);
        else if (placement.index > index) {
          nextPlacement = { ...placement, index: placement.index - 1 };
        }
      }
      set({
        mission: { ...mission, waypoints },
        guide: guideForWaypointCount(guide, waypoints.length),
        placement: nextPlacement,
        error: "",
        notice: `Waypoint ${index + 1} removed.`,
      });
    },
  };
});
