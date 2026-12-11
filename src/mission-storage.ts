import { z } from "zod";

export const missionNameSchema = z.string().trim().min(1, "Enter a mission name.");

export const waypointSchema = z.object({
  latitude: z.number().min(-90, "Enter a latitude from −90 to 90.").max(90, "Enter a latitude from −90 to 90."),
  longitude: z.number().min(-180, "Enter a longitude from −180 to 180.").max(180, "Enter a longitude from −180 to 180."),
});

const missionSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  name: missionNameSchema,
  waypoints: z.array(waypointSchema),
});

export type Mission = z.infer<typeof missionSchema>;
export type Waypoint = z.infer<typeof waypointSchema>;

export function parseMissionFile(serialized: string) {
  let data: unknown;
  try {
    data = JSON.parse(serialized);
  } catch {
    return { error: "This file is not valid JSON. Check its syntax or choose a Mission Maker export." };
  }

  const result = missionSchema.safeParse(data);
  if (result.success) return { mission: result.data };

  const issue = result.error.issues[0];
  const field = issue.path.join(".") || "mission";
  return { error: `Check ${field} in the mission file. ${issue.message}` };
}

const storagePrefix = "mission-maker.mission.";

const lastMissionViewedKey = "mission-maker.lastMissionViewed";

export function loadLastMissionViewed() {
  try {
    return localStorage.getItem(lastMissionViewedKey);
  } catch {
    return null;
  }
}

export function rememberMissionViewed(id: string) {
  try {
    localStorage.setItem(lastMissionViewedKey, id);
  } catch {
    return;
  }
}

export function loadMissions(): Mission[] {
  try {
    return readMissions(localStorage);
  } catch {
    return [];
  }
}

export function saveMission(mission: Mission, mode: "create" | "update" | "import") {
  try {
    const storage = localStorage;
    const missions = readMissions(storage);
    const number = mode !== "update"
      ? Math.max(0, ...missions.map((item) => item.number)) + 1
      : mission.number;
    const name = missionNameSchema.safeParse(mission.name);
    if (!name.success) return;
    const useDefaultName = mode === "create" && name.data === `Mission ${mission.number}`;
    const result = missionSchema.safeParse({
      ...mission,
      number,
      name: useDefaultName ? `Mission ${number}` : name.data,
    });
    if (!result.success) return;

    const saved = result.data;
    const updated = missions
      .filter((item) => item.id !== saved.id)
      .concat(saved)
      .sort(compareMissionNumbers);
    storage.setItem(storagePrefix + saved.id, JSON.stringify(saved));
    return { mission: saved, missions: updated };
  } catch {
    return;
  }
}

function readMissions(storage: Storage) {
  const missions: Mission[] = [];
  for (const key of Object.keys(storage)) {
    if (!key.startsWith(storagePrefix)) continue;
    const mission = parseStoredMission(storage.getItem(key));
    if (mission && key === storagePrefix + mission.id) missions.push(mission);
  }
  return missions.sort(compareMissionNumbers);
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

function compareMissionNumbers(left: Mission, right: Mission) {
  return left.number - right.number;
}
