# Mission planner design

## Workspace

The map is the main workspace. Desktop shows saved missions in a left sidebar.
On mobile, a **Missions** button opens the same list in a side sheet. The empty
list offers **New mission**. Keep map editing controls and the current guide
prompt within reach on mobile.

Use shadcn/ui components for lists, inputs, forms, sheets, dialogs, and empty
states. Style them with Tailwind and shared tokens in `globals.css` to give the
planner a game-like feel. Keep controls clearly labeled and keyboard operable.

## Mission guide

1. **New mission** starts a draft and immediately activates placement of the
   first waypoint.
2. Placement stays active after each waypoint. On desktop, click the map. On
   touch devices, pan the map under the crosshair and use **Place waypoint**.
   After the first waypoint, choose **Done adding** to browse the map or **Save**
   to save the mission. Use **Add waypoint** to resume placement.
3. From the focused map, press **Shift+Enter** to show the keyboard crosshair,
   use the arrow keys to pan and **Enter** to place a point. **Esc** exits keyboard
   placement while keeping the mission in add mode.
4. After the second waypoint, show **Review your route** and request a walking
   route through the waypoints in order. Keep placement, editing, and **Save**
   available while the route loads and when no route is available.
   The first successful save completes the guide.

Prompts persist until the relevant action is completed or the user explicitly
advances. Provide latitude and longitude fields for placing and moving
waypoints by keyboard. Announce placement and route updates to screen readers.

## Startup camera

Reopen the last viewed saved mission. Frame its waypoints while directions load
and include the route once it is available. Center a single waypoint at close
zoom. If there are no waypoints, use the device location when permission is
already granted and a position is available. Otherwise, show the globe.
Interaction with the camera, mission selection, or placement cancels pending
startup framing.

## Mission names

Use numbered default names such as **Mission 1**, **Mission 2**, and
**Mission 3**. Users can rename a mission before or after its first save.

## Saving and switching

A new mission stays a draft until the user saves it. Enable the first save
after the first waypoint. Save locally even if the plan is incomplete or has
no available route. If users remove the last waypoint from a saved mission,
they can save the empty mission and see **Add waypoint** when they reopen it.
Show whether the current mission has unsaved changes.

Before switching missions with unsaved edits, offer **Save and switch**,
**Discard and switch**, and **Keep editing**. A fresh draft with zero
waypoints can close without a prompt.
