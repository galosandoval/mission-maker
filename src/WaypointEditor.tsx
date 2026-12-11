import {
  ArrowDown,
  ArrowUp,
  MapPin,
  Plus,
  SquarePen,
  Trash,
} from "lucide-react";
import { useState, useRef } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Item } from "@/components/ui/item";
import { ConfirmationDialog } from "./ConfirmationDialog";
import { PlannerField } from "./PlannerField";
import { waypointFormSchema } from "./mission-form";
import { useMissionPlanner } from "./mission-planner";
import type { Waypoint } from "./mission-storage";
import { cn } from "./lib/utils";

export function WaypointEditor() {
  const {
    mission,
    guide,
    placement,
    armPlacement,
    armMove,
    reorder,
    remove,
    cancelPlacement,
    place,
  } = useMissionPlanner();
  const [moveFormVersion, setMoveFormVersion] = useState(0);
  const guideHeading = useRef<HTMLHeadingElement>(null);
  if (!mission) return null;

  const { waypoints } = mission;
  const moving = placement?.kind === "move" ? placement.index : null;
  let prompt = "Waypoints";
  let instruction: string | undefined;
  if (guide === "first") prompt = "Place your first waypoint";
  if (guide === "second") {
    prompt = "Add a second waypoint";
    instruction = "Place a second waypoint to preview the walking route, or save now.";
  }
  if (guide === "review") {
    prompt = "Review your route";
    instruction = "Check the walking route on the map, then save when you’re ready.";
  }

  function focusGuide() {
    guideHeading.current?.focus();
  }

  return (
    <section className="grid min-w-0 gap-3" aria-labelledby="waypoint-guide">
      <div
        className={cn(
          "grid gap-2 rounded-md bg-secondary p-3",
          !placement && "flex justify-between",
        )}
      >
        <div
          role="status"
          aria-atomic="true"
          className="flex items-center gap-2"
        >
          <MapPin aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <h2
            id="waypoint-guide"
            ref={guideHeading}
            tabIndex={-1}
            className="text-sm font-bold"
          >
            {prompt}
          </h2>
        </div>
        {instruction && (
          <p className="text-sm text-muted-foreground">{instruction}</p>
        )}
        {placement ? (
          <WaypointCoordinates
            key={moving === null ? "add" : `move-${moveFormVersion}`}
            canCancel={guide !== "first" || moving !== null}
            waypoint={moving === null ? undefined : waypoints[moving]}
            onSubmit={(waypoint) => {
              place(waypoint);
              focusGuide();
            }}
            onCancel={() => {
              cancelPlacement();
              focusGuide();
            }}
          />
        ) : (
          <Button
            variant="outline"
            className="min-h-11 justify-self-start"
            onClick={() => {
              armPlacement();
              focusGuide();
            }}
          >
            <Plus aria-hidden="true" /> Add waypoint
          </Button>
        )}
      </div>
      {waypoints.length > 0 && (
        <ol aria-label="Waypoints" className="@container grid gap-2">
          {waypoints.map(({ latitude, longitude }, index) => (
            <Item
              asChild
              key={index}
              variant="outline"
              size="sm"
              className={
                moving === index ? "border-primary bg-accent" : undefined
              }
            >
              <li className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 px-2.5 py-1.5 @min-[42rem]:grid-cols-[auto_minmax(0,1fr)_auto]">
                <span className="col-start-1 row-start-1 grid h-6 min-w-6 place-items-center rounded-full bg-primary px-1 text-xs leading-none font-bold tabular-nums text-primary-foreground">
                  {index + 1}
                </span>
                <dl className="col-span-2 row-start-2 grid min-w-0 gap-x-4 gap-y-1 pb-1 @min-[42rem]:col-span-1 @min-[42rem]:col-start-2 @min-[42rem]:row-start-1 @min-[42rem]:flex @min-[42rem]:pb-0">
                  <WaypointCoordinate label="Lat" value={latitude} />
                  <WaypointCoordinate label="Lon" value={longitude} />
                </dl>
                <div className="col-start-2 row-start-1 flex flex-wrap justify-end justify-self-end @min-[42rem]:col-start-3 @min-[42rem]:flex-nowrap">
                  {waypoints.length > 1 && (
                    <>
                      <Button
                        variant="ghost"
                        className="size-11 shrink-0"
                        aria-label={`Move waypoint ${index + 1} earlier`}
                        disabled={index === 0}
                        onClick={() => {
                          reorder(index, -1);
                          focusGuide();
                        }}
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="size-11 shrink-0"
                        aria-label={`Move waypoint ${index + 1} later`}
                        disabled={index === waypoints.length - 1}
                        onClick={() => {
                          reorder(index, 1);
                          focusGuide();
                        }}
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    className="size-11 shrink-0"
                    aria-label={`Edit waypoint ${index + 1}`}
                    onClick={() => {
                      if (moving !== index)
                        setMoveFormVersion((version) => version + 1);
                      armMove(index);
                      focusGuide();
                    }}
                  >
                    <SquarePen aria-hidden="true" />
                  </Button>
                  <ConfirmationDialog
                    trigger={
                      <Button type="button" variant="ghost" className="size-11 shrink-0"
                        aria-label={`Remove waypoint ${index + 1}`}>
                        <Trash aria-hidden="true" />
                      </Button>
                    }
                    title={`Remove waypoint ${index + 1}?`}
                    description="This removes the waypoint from the current mission."
                    actionLabel="Remove waypoint"
                    onConfirm={() => remove(index)}
                    onConfirmClose={focusGuide}
                  />
                </div>
              </li>
            </Item>
          ))}
        </ol>
      )}
    </section>
  );
}

function WaypointCoordinate({ label, value }: { label: "Lat" | "Lon"; value: number }) {
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] items-baseline gap-x-1 @max-[15rem]:grid-cols-1">
      <dt className="text-xs font-medium text-muted-foreground">
        <span aria-hidden="true">{label}</span>
        <span className="sr-only">
          {label === "Lat" ? "Latitude" : "Longitude"}
        </span>
      </dt>
      <dd className="font-mono leading-5 whitespace-nowrap select-text @max-[15rem]:text-[min(0.75rem,5cqw)]">
        {value}
      </dd>
    </div>
  );
}

function WaypointCoordinates({
  waypoint,
  canCancel,
  onSubmit,
  onCancel,
}: {
  waypoint: Waypoint | undefined;
  canCancel: boolean;
  onSubmit: (waypoint: Waypoint) => void;
  onCancel: () => void;
}) {
  const [latitude, setLatitude] = useState(waypoint?.latitude.toString() ?? "");
  const [longitude, setLongitude] = useState(
    waypoint?.longitude.toString() ?? "",
  );
  const [checked, setChecked] = useState(false);
  const latitudeInput = useRef<HTMLInputElement>(null);
  const longitudeInput = useRef<HTMLInputElement>(null);
  const result = waypointFormSchema.safeParse({ latitude, longitude });
  const issues = result.error?.issues;
  const latitudeError = issues?.find(
    ({ path }) => path[0] === "latitude",
  )?.message;
  const longitudeError = issues?.find(
    ({ path }) => path[0] === "longitude",
  )?.message;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    if (!result.success) {
      (latitudeError ? latitudeInput : longitudeInput).current?.focus();
      return;
    }

    onSubmit(result.data);
    if (!waypoint) {
      setLatitude("");
      setLongitude("");
      setChecked(false);
    }
  }

  return (
    <form noValidate className="grid gap-2" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">
        {waypoint ? "Move the waypoint on the map or enter new coordinates." : "Place waypoints on the map or enter their coordinates."}
      </p>
      <FieldGroup className="grid grid-cols-2 gap-2">
        <PlannerField
          id="waypoint-latitude"
          label="Latitude"
          inputMode="decimal"
          required
          ref={latitudeInput}
          value={latitude}
          error={checked ? latitudeError : undefined}
          onChange={(event) => setLatitude(event.target.value)}
        />
        <PlannerField
          id="waypoint-longitude"
          label="Longitude"
          inputMode="decimal"
          required
          ref={longitudeInput}
          value={longitude}
          error={checked ? longitudeError : undefined}
          onChange={(event) => setLongitude(event.target.value)}
        />
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="min-h-11">
          {waypoint ? "Move waypoint" : "Place waypoint"}
        </Button>
        {canCancel && (
          <Button type="button" variant="outline" className="min-h-11" onClick={onCancel}>
            {waypoint ? "Cancel move" : "Done adding"}
          </Button>
        )}
      </div>
    </form>
  );
}
