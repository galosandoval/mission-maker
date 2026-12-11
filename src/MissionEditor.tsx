import type { RefObject, SubmitEvent } from "react";
import type { Mission } from "./mission-storage";
import { getMissionStatus, useMissionPlanner } from "./mission-planner";
import { Input } from "./components/ui/input";
import { Button } from "./components/ui/button";
import { ChevronDown, FileDown, RotateCcw } from "lucide-react";
import { WaypointEditor } from "./WaypointEditor";
import { ConfirmationDialog } from "./ConfirmationDialog";

export function MissionEditor({
  mission,
  status,
  editor,
  nameInput,
  nameError,
  validateName,
  clearNameValidation,
  editorCollapsed,
  onToggleCollapsed,
}: {
  mission: Mission;
  status: ReturnType<typeof getMissionStatus>;
  editor: RefObject<HTMLElement | null>;
  nameInput: RefObject<HTMLInputElement | null>;
  nameError: string | undefined;
  validateName: () => boolean;
  clearNameValidation: () => void;
  editorCollapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const {
    error,
    notice,
    pending,
    rename,
    resetChanges,
    save: saveMission,
  } = useMissionPlanner();
  const {
    canSave,
    dirty,
    saved,
    exportableMission,
    label: missionStatus,
  } = status;
  const resetLabel = saved ? "Restore last save" : "Reset draft";

  function save(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    if (validateName()) saveMission();
    else nameInput.current?.focus();
  }

  function downloadMission() {
    const { exportableMission } = getMissionStatus(
      useMissionPlanner.getState(),
    );
    if (!exportableMission || exportableMission.id !== mission.id) return;
    exportMission(exportableMission);
  }

  return (
    <div className="mission-details">
      <div role="status" className="mission-status">
        {(missionStatus || notice) && (
          <p className="mission-status-pill flex items-center gap-2 text-xs text-muted-foreground">
            {missionStatus && (
              <span className="shrink-0 font-semibold text-foreground">
                {missionStatus}
              </span>
            )}
            {notice && <span className="min-w-0 truncate">{notice}</span>}
          </p>
        )}
      </div>
      <section
        key={mission.id}
        ref={editor}
        tabIndex={-1}
        aria-label="Mission editor"
        className="mission-editor field-panel shadow-sm"
      >
        <form
          noValidate
          onSubmit={(e) => save(e)}
          className="mission-editor-header"
          data-collapsed={editorCollapsed}
        >
          <Input
            id="mission-name"
            ref={nameInput}
            required
            aria-label="Mission name"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? "mission-name-error" : undefined}
            className="mission-name-input h-11 px-2 text-base font-medium md:text-base"
            value={mission.name}
            onChange={(event) => rename(event.target.value)}
          />
          <Button
            type="submit"
            disabled={!canSave}
            className="mission-save min-h-11"
          >
            Save
          </Button>
          <Button
            type="button"
            variant="ghost"
            className={
              editorCollapsed
                ? "col-span-full w-full justify-between px-3 lg:hidden"
                : "size-11 lg:hidden"
            }
            aria-label={editorCollapsed ? undefined : "Collapse mission editor"}
            aria-expanded={!editorCollapsed}
            aria-controls="mission-editor-content"
            onClick={onToggleCollapsed}
          >
            {editorCollapsed && (
              <span className="truncate">
                {mission.name.trim() || "Mission editor"}
              </span>
            )}
            <ChevronDown
              aria-hidden="true"
              className={editorCollapsed ? "rotate-180" : undefined}
            />
          </Button>
          {nameError && (
            <p
              id="mission-name-error"
              role="alert"
              className="mission-header-error col-span-full text-sm text-destructive"
            >
              {nameError}
            </p>
          )}
          {error && pending === null && (
            <p
              role="alert"
              className="mission-header-error col-span-full text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </form>
        <div
          id="mission-editor-content"
          className={editorCollapsed ? "hidden lg:block" : undefined}
        >
          <div className="grid gap-3 p-3">
            <WaypointEditor key={mission.id} />
            <div className="flex flex-wrap gap-2 empty:hidden">
              {exportableMission && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={downloadMission}
                >
                  <FileDown aria-hidden="true" />
                  Export JSON
                </Button>
              )}
              <ConfirmationDialog
                trigger={
                  dirty ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                    >
                      <RotateCcw aria-hidden="true" />
                      {resetLabel}
                    </Button>
                  ) : null
                }
                title={`${resetLabel}?`}
                description={
                  saved
                    ? "Your unsaved edits will be discarded and the last saved version will be restored."
                    : "Your unsaved edits will be discarded and the draft will be reset."
                }
                actionLabel={resetLabel}
                onConfirm={() => {
                  resetChanges();
                  clearNameValidation();
                }}
                onConfirmClose={() => nameInput.current?.focus()}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function exportMission(mission: Mission) {
  const file = new Blob([JSON.stringify(mission, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `mission-${mission.number}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
