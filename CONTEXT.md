# Mission Planning

A planner for creating and reviewing field missions on a map.

## Language

**Mission**:
A field plan containing an ordered set of waypoints.

**Mission draft**:
A new mission awaiting its first Save.

**Saved mission**:
A mission that has been saved and can be reopened even if its waypoint list is incomplete or no route is available.

**Waypoint**:
A location the mission is intended to visit at a specific point in its sequence.

**Route**:
A walking path through the mission's waypoints in order. A mission may have no available route.

**Mission guide**:
A sequence of prompts for planning a mission. It begins with first waypoint placement and prompts the planner to review the route after the second waypoint. Each prompt stays visible until the planner completes the requested action or advances explicitly.
