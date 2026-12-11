import { Compass, Layers, Plus, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Item } from "@/components/ui/item";
import {
  Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger,
} from "@/components/ui/sheet";
import { MissionMap } from "./MissionMap";
import { PlannerField } from "./PlannerField";
import { WaypointEditor } from "./WaypointEditor";
import { getMissionStatus, useMissionPlanner } from "./mission-planner";
import type { Destination } from "./mission-planner";
import { missionNameSchema, parseMissionFile } from "./mission-storage";
import type { Mission } from "./mission-storage";

function App() {
  const planner = useMissionPlanner();
  const [nameChecked, setNameChecked] = useState(false);
  const switchOrigin = useRef<{ button: HTMLButtonElement | null; missionId: string | undefined }>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLElement>(null);
  const {
    select, rename, cancelSwitch, discardAndSwitch, resetChanges, mission,
    save: saveMission, saveAndSwitch: saveBeforeSwitch,
  } = planner;
  const { canSave, dirty, saved, label: missionStatus } = getMissionStatus(planner);
  const name = missionNameSchema.safeParse(planner.mission?.name ?? "");
  const nameError = nameChecked ? name.error?.issues[0]?.message : undefined;

  const missionId = mission?.id;
  const importing = planner.pending !== null && typeof planner.pending !== "string";
  useLayoutEffect(() => {
    if (missionId) editor.current?.focus();
  }, [missionId]);

  function choose(destination: Destination, origin: HTMLButtonElement | null) {
    switchOrigin.current = { button: origin, missionId: useMissionPlanner.getState().mission?.id };
    select(destination);
    if (useMissionPlanner.getState().pending === null) setNameChecked(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNameChecked(true);
    if (name.success) saveMission();
    else nameInput.current?.focus();
  }

  function saveAndSwitch() {
    setNameChecked(true);
    if (!name.success) return;
    saveBeforeSwitch();
    if (useMissionPlanner.getState().pending === null) setNameChecked(false);
  }

  return (
    <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[14rem_minmax(0,1fr)]">
      <header className="flex items-center justify-between gap-3 bg-foreground px-4 py-2.5 text-background md:col-span-2 md:px-6">
        <h1 className="flex items-center gap-2 whitespace-nowrap text-lg font-bold sm:text-xl">
          <Compass aria-hidden="true" className="size-6 text-[#cce2a8]" />
          Mission Maker
        </h1>
        <div className="flex flex-wrap justify-end gap-2">
          <MissionImport onSelect={choose} />
          <MobileMissions onSelect={choose} />
        </div>
      </header>
      <aside className="hidden overflow-y-auto border-e bg-background p-4 md:block">
        <MissionList onSelect={choose} />
      </aside>
      <main className="mission-workspace min-h-0 min-w-0">
        <MissionMap />
        {mission ? (
          <section key={mission.id} ref={editor} tabIndex={-1} aria-label="Mission editor" className="mission-editor field-panel">
            <div className="mission-editor-header">
              <form noValidate onSubmit={save} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                <PlannerField label="Mission name" id="mission-name" ref={nameInput} required
                  value={mission.name} error={nameError}
                  onChange={(event) => rename(event.target.value)} />
                <Button type="submit" disabled={!canSave} className="col-start-2 mt-6 min-h-11 self-start">Save</Button>
              </form>
              <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span className="rounded-full border bg-muted px-2 py-0.5 font-medium text-foreground">{missionStatus}</span>
                {planner.notice && <span>{planner.notice}</span>}
              </p>
              {planner.error && planner.pending === null && <p role="alert" className="text-sm text-destructive">{planner.error}</p>}
            </div>
            <div className="grid gap-3 p-3">
              <WaypointEditor key={mission.id} />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={() => {
                  if (!name.success) {
                    setNameChecked(true);
                    nameInput.current?.focus();
                    return;
                  }
                  exportMission({ ...mission, name: name.data });
                }}>Export JSON</Button>
                {dirty && (
                  <Button type="button" variant="outline" className="min-h-11" onClick={() => {
                    const message = saved
                      ? "Discard your edits and restore the last save?"
                      : "Discard your edits and reset this draft?";
                    if (!window.confirm(message)) return;
                    resetChanges();
                    setNameChecked(false);
                    nameInput.current?.focus();
                  }}>{saved ? "Restore last save" : "Reset draft"}</Button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <Empty className="field-panel gap-3 self-start p-4 md:p-5">
            <EmptyHeader>
              <EmptyTitle>Plan a mission</EmptyTitle>
              <EmptyDescription>
                {planner.missions.length > 0
                  ? "Open a saved mission from Missions or start a new one."
                  : "Start a new mission, then place your first waypoint on the map or enter its coordinates."}
              </EmptyDescription>
            </EmptyHeader>
            {planner.error && <p role="alert" className="text-sm text-destructive">{planner.error}</p>}
            <Button className="md:hidden" onClick={(event) => choose("new", event.currentTarget)}>
              <Plus aria-hidden="true" /> New mission
            </Button>
          </Empty>
        )}
      </main>
      <SwitchDialog
        open={planner.pending !== null} canSave={canSave} importing={importing}
        error={planner.error || nameError}
        onSave={saveAndSwitch}
        onCancel={cancelSwitch}
        onDiscard={() => {
          discardAndSwitch();
          setNameChecked(false);
        }}
        onClose={() => {
          const origin = switchOrigin.current;
          if (origin?.missionId !== useMissionPlanner.getState().mission?.id) editor.current?.focus();
          else if (origin?.button?.getClientRects().length) origin.button.focus();
          else nameInput.current?.focus();
        }}
      />
    </div>
  );
}

function MissionImport({
  onSelect,
}: {
  onSelect: (destination: Destination, origin: HTMLButtonElement | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);

  async function readFile(file: File) {
    setReading(true);
    setError("");
    let serialized: string;
    try {
      serialized = await file.text();
    } catch {
      setError("Could not read the file. Choose a readable JSON file and try again.");
      return;
    } finally {
      setReading(false);
    }

    const result = parseMissionFile(serialized);
    if (result.mission) onSelect(result.mission, trigger.current);
    else setError(result.error);
  }

  return (
    <div className="relative">
      <Button ref={trigger} variant="secondary" className="min-h-11" aria-disabled={reading}
        onClick={() => { if (!reading) input.current?.click(); }}>
        {reading ? "Reading file…" : "Import JSON"}
      </Button>
      <input ref={input} type="file" accept=".json,application/json" hidden onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (file) void readFile(file);
      }} />
      {error && (
        <div className="absolute end-0 top-full z-20 mt-2 grid w-[min(16rem,65vw)] gap-2 rounded-md border bg-background p-3 text-sm text-foreground shadow-md">
          <p role="alert">{error}</p>
          <Button variant="outline" className="min-h-11 justify-self-end" onClick={() => {
            setError("");
            trigger.current?.focus();
          }}>Dismiss</Button>
        </div>
      )}
    </div>
  );
}

function exportMission(mission: Mission) {
  const file = new Blob([JSON.stringify(mission, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mission-${mission.number}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MobileMissions({
  onSelect,
}: {
  onSelect: (destination: Destination, origin: HTMLButtonElement | null) => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetChoice = useRef<Destination>(null);
  const sheetTrigger = useRef<HTMLButtonElement>(null);

  return (
    <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
      <SheetTrigger asChild>
        <Button ref={sheetTrigger} variant="secondary" className="min-h-11 md:hidden">
          <Layers aria-hidden="true" /> Missions
        </Button>
      </SheetTrigger>
      <SheetContent side="left" showCloseButton={false} className="w-[min(88vw,22rem)] gap-3 overflow-y-auto p-4"
        onCloseAutoFocus={(event) => {
          const destination = sheetChoice.current;
          if (destination === null) return;
          sheetChoice.current = null;
          event.preventDefault();
          sheetTrigger.current?.focus();
          onSelect(destination, sheetTrigger.current);
        }}>
        <div className="flex items-center justify-between gap-2">
          <SheetTitle className="text-lg">Missions</SheetTitle>
          <SheetClose asChild>
            <Button variant="ghost" className="size-11" aria-label="Close missions">
              <X aria-hidden="true" />
            </Button>
          </SheetClose>
        </div>
        <SheetDescription className="sr-only">Open a saved mission or start a new mission.</SheetDescription>
        <MissionList onSelect={(destination) => {
          sheetChoice.current = destination;
          setSheetOpen(false);
        }} />
      </SheetContent>
    </Sheet>
  );
}

function MissionList({
  onSelect,
}: {
  onSelect: (destination: Destination, origin: HTMLButtonElement) => void;
}) {
  const { missions, mission } = useMissionPlanner();
  return (
    <nav aria-label="Saved missions" className="grid gap-3">
      <h2 className="text-base font-bold">Saved missions</h2>
      <Button onClick={(event) => onSelect("new", event.currentTarget)}>
        <Plus aria-hidden="true" /> New mission
      </Button>
      {missions.length === 0 ? (
        <Empty className="border border-dashed p-3 md:p-3">
          <EmptyHeader>
            <EmptyDescription>No saved missions yet.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid gap-2">
          {missions.map((saved) => (
            <li key={saved.id}>
              <Item asChild variant="outline" size="sm"
                className="min-h-11 w-full cursor-pointer text-start hover:bg-accent aria-[current=true]:border-primary aria-[current=true]:bg-accent">
                <button type="button" aria-current={mission?.id === saved.id ? "true" : undefined}
                  onClick={(event) => onSelect(saved.id, event.currentTarget)}>
                  <span className="grid min-w-0 gap-1">
                    <span className="text-sm font-medium [overflow-wrap:anywhere]">{saved.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {saved.waypoints.length} {saved.waypoints.length === 1 ? "waypoint" : "waypoints"}
                    </span>
                  </span>
                </button>
              </Item>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

function SwitchDialog({
  open, canSave, importing, error, onSave, onCancel, onDiscard, onClose,
}: {
  open: boolean;
  canSave: boolean;
  importing: boolean;
  error: string | undefined;
  onSave: () => void;
  onCancel: () => void;
  onDiscard: () => void;
  onClose: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) onCancel(); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClose();
        }}>
        <AlertDialogHeader>
          <AlertDialogTitle>Unsaved changes</AlertDialogTitle>
          <AlertDialogDescription>{importing ? "Save your current mission before importing?" : "Save your current mission before switching?"}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter className="flex-col sm:flex-row">
          <AlertDialogCancel className="min-h-11">Keep editing</AlertDialogCancel>
          <Button variant="outline" onClick={onDiscard}>{importing ? "Discard and import" : "Discard and switch"}</Button>
          <Button disabled={!canSave} onClick={onSave}>{importing ? "Save and import" : "Save and switch"}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export default App;
