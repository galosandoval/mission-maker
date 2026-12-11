import { ArrowDown, ArrowUp, MapPin, Plus } from "lucide-react";
import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Item } from "@/components/ui/item";
import { PlannerField } from "./PlannerField";
import { waypointFormSchema } from "./mission-form";
import { useMissionPlanner } from "./mission-planner";
import type { Waypoint } from "./mission-storage";

export function WaypointEditor() {
  const { mission, placement, armPlacement, armMove, reorder, remove, cancelPlacement, place } =
    useMissionPlanner();
  const [moveFormVersion, setMoveFormVersion] = useState(0);
  const guide = useRef<HTMLHeadingElement>(null);
  if (!mission) return null;

  const { waypoints } = mission;
  const moving = placement?.kind === "move" ? placement.index : null;
  let prompt = "Add a waypoint";
  if (moving !== null) prompt = `Move waypoint ${moving + 1}`;
  else if (placement && waypoints.length === 0) prompt = "Place your first waypoint";
  else if (placement) prompt = "Place a waypoint";
  else if (waypoints.length >= 2) prompt = "Review your route";

  function focusGuide() {
    guide.current?.focus();
  }

  return (
    <section className="grid min-w-0 gap-3" aria-labelledby="waypoint-guide">
      <div className="grid gap-2 rounded-md bg-secondary p-3">
        <div className="flex items-center gap-2">
          <MapPin aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <h2 id="waypoint-guide" ref={guide} tabIndex={-1} className="text-sm font-bold">{prompt}</h2>
        </div>
        {placement ? (
          <WaypointCoordinates
            key={moving === null ? "add" : `move-${moveFormVersion}`}
            waypoint={moving === null ? undefined : waypoints[moving]}
            onSubmit={(waypoint) => { place(waypoint); focusGuide(); }}
            onCancel={() => { cancelPlacement(); focusGuide(); }}
          />
        ) : (
          <Button variant="outline" className="justify-self-start"
            onClick={() => { armPlacement(); focusGuide(); }}>
            <Plus aria-hidden="true" /> Add waypoint
          </Button>
        )}
      </div>
      {waypoints.length > 0 && (
        <ol aria-label="Waypoints" className="grid gap-2">
          {waypoints.map(({ latitude, longitude }, index) => (
            <Item asChild key={index} variant="outline" size="sm" className="flex-wrap justify-between">
              <li>
                <span className="flex min-w-0 items-center gap-2 text-sm tabular-nums">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="break-all">{latitude}, {longitude}</span>
                </span>
                <div className="flex flex-wrap gap-1">
                  {waypoints.length > 1 && (
                    <>
                      <Button variant="ghost" className="size-11"
                        aria-label={`Move waypoint ${index + 1} earlier`} disabled={index === 0}
                        onClick={() => { reorder(index, -1); focusGuide(); }}>
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button variant="ghost" className="size-11"
                        aria-label={`Move waypoint ${index + 1} later`} disabled={index === waypoints.length - 1}
                        onClick={() => { reorder(index, 1); focusGuide(); }}>
                        <ArrowDown aria-hidden="true" />
                      </Button>
                    </>
                  )}
                  <Button variant="ghost" aria-label={`Move waypoint ${index + 1}`}
                    onClick={() => {
                      if (moving !== index) setMoveFormVersion((version) => version + 1);
                      armMove(index);
                      focusGuide();
                    }}>Move</Button>
                  <Button variant="ghost" aria-label={`Remove waypoint ${index + 1}`}
                    onClick={() => { remove(index); focusGuide(); }}>Remove</Button>
                </div>
              </li>
            </Item>
          ))}
        </ol>
      )}
    </section>
  );
}

function WaypointCoordinates({
  waypoint, onSubmit, onCancel,
}: {
  waypoint: Waypoint | undefined;
  onSubmit: (waypoint: Waypoint) => void;
  onCancel: () => void;
}) {
  const [latitude, setLatitude] = useState(waypoint?.latitude.toString() ?? "");
  const [longitude, setLongitude] = useState(waypoint?.longitude.toString() ?? "");
  const [checked, setChecked] = useState(false);
  const latitudeInput = useRef<HTMLInputElement>(null);
  const longitudeInput = useRef<HTMLInputElement>(null);
  const result = waypointFormSchema.safeParse({ latitude, longitude });
  const issues = result.error?.issues;
  const latitudeError = issues?.find(({ path }) => path[0] === "latitude")?.message;
  const longitudeError = issues?.find(({ path }) => path[0] === "longitude")?.message;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (result.success) onSubmit(result.data);
    else (latitudeError ? latitudeInput : longitudeInput).current?.focus();
  }

  return (
    <form noValidate className="grid gap-2" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">Choose a point on the map or enter coordinates.</p>
      <FieldGroup className="grid grid-cols-2 gap-2">
        <PlannerField id="waypoint-latitude" label="Latitude" inputMode="decimal" required
          ref={latitudeInput} value={latitude} error={checked ? latitudeError : undefined}
          onChange={(event) => setLatitude(event.target.value)} />
        <PlannerField id="waypoint-longitude" label="Longitude" inputMode="decimal" required
          ref={longitudeInput} value={longitude} error={checked ? longitudeError : undefined}
          onChange={(event) => setLongitude(event.target.value)} />
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{waypoint ? "Move waypoint" : "Place waypoint"}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
