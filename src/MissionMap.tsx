import { Crosshair } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Map, Marker, MarkerOptions } from 'mapbox-gl'
import { Button } from '@/components/ui/button'
import { useMissionPlanner } from './mission-planner'
import type { Waypoint } from './mission-storage'
import 'mapbox-gl/dist/mapbox-gl.css'
import './mission-map.css'

const accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()
const publicToken = accessToken?.startsWith('pk.') ? accessToken : undefined
const walkingProfile = 'mapbox/walking'
const maxRouteWaypoints = 25
const mapLoadTimeoutMs = 20_000
const touchPointerQuery = '(pointer: coarse)'
const routeLayerId = 'walking-route'
const walkingRouteGeometry = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
})

const directionsResponse = z.object({
  code: z.string(),
  routes: z.array(z.object({
    geometry: walkingRouteGeometry,
  })).optional(),
})
type Coordinates = [longitude: number, latitude: number]
type WalkingRoute = z.infer<typeof walkingRouteGeometry>

type MapStatus = 'loading' | 'ready' | 'failed' | 'unsupported' | 'unconfigured'

const mapStatusMessages = {
  loading: 'Loading map…',
  failed: 'The map could not load. Check your connection and the Mapbox token, then retry.',
  unsupported: 'The map requires WebGL. Enable hardware acceleration or try a browser with WebGL support.',
  unconfigured: 'Set VITE_MAPBOX_ACCESS_TOKEN to a Mapbox public token and restart the app.',
}

export function MissionMap({ drawerCollapsed }: { drawerCollapsed: boolean }) {
  const { route, status: routeStatus, retry: retryRoute } = useWalkingRoute()
  const { container, status, retry, keyboardPlacement, placeAtCenter } = useMissionMap(route, drawerCollapsed)
  const mapFeedback = useRef<HTMLParagraphElement>(null)
  const routeFeedback = useRef<HTMLParagraphElement>(null)
  const placement = useMissionPlanner((state) => state.placement)
  const showMapStatus = status !== 'ready'
  const canPlaceOnMap = !showMapStatus && placement !== null
  let feedbackClass = 'map-feedback-empty'
  if (showMapStatus) feedbackClass = 'mission-map-status'
  else if (routeStatus) feedbackClass = 'walking-route-status'

  return (
    <section className="mission-map" aria-label="Mission map">
      <div className="mission-map-canvas" ref={container} />
      {canPlaceOnMap && (
        <span className={keyboardPlacement ? 'mission-map-crosshair' : 'mission-map-crosshair mission-map-touch-only'}>
          <Crosshair aria-hidden="true" className="size-7" />
        </span>
      )}
      <div className="mission-map-tools">
        {canPlaceOnMap && (
          <Button type="button" className="mission-map-touch-only min-h-11" onClick={() => {
            placeAtCenter()
            if (!useMissionPlanner.getState().placement) document.getElementById('waypoint-guide')?.focus()
          }}>
            {placement.kind === 'move' ? 'Move waypoint here' : 'Place waypoint'}
          </Button>
        )}
        <p id="map-shortcut-help" role="status" hidden={!canPlaceOnMap}
          className="pointer-events-none rounded bg-background px-2 py-1 text-xs">
          {keyboardPlacement
            ? 'Arrow keys to pan · Enter to place · Esc to exit keyboard placement'
            : 'Focus the map and press Shift+Enter for keyboard placement.'}
        </p>
        <div className={feedbackClass}>
          <p ref={mapFeedback} role="status" tabIndex={-1}>
            {showMapStatus ? mapStatusMessages[status] : ''}
          </p>
          {showMapStatus && status !== 'loading' && (
            <p>You can still enter coordinates in the waypoint editor.</p>
          )}
          {status === 'failed' && (
            <Button className="min-h-11" onClick={() => {
              mapFeedback.current?.focus()
              retry()
            }}>Retry map</Button>
          )}
          <p className="walking-route-message" ref={routeFeedback} role="status" tabIndex={-1}>
            {routeStatus}
          </p>
          {retryRoute && (
            <Button className="pointer-events-auto min-h-11" onClick={() => {
              routeFeedback.current?.focus()
              retryRoute()
            }}>Retry route</Button>
          )}
        </div>
      </div>
    </section>
  )
}

function useMissionMap(route: WalkingRoute | null | undefined, drawerCollapsed: boolean) {
  const routeMap = useRef<Map | null>(null)
  const currentRoute = useRef(route)
  const previousDrawerCollapsed = useRef(drawerCollapsed)
  const startupCanceled = useRef(false)
  const startupRouteReady = useRef<((route: WalkingRoute) => void) | null>(null)
  const place = useMissionPlanner((state) => state.place)
  const container = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<MapStatus>(publicToken ? 'loading' : 'unconfigured')
  const [attempt, setAttempt] = useState(0)
  const [keyboardPlacement, setKeyboardPlacement] = useState(false)

  function placeAtCenter() {
    const map = routeMap.current
    if (map) placeAtMapCenter(map, place)
  }

  function retry() {
    setStatus('loading')
    setKeyboardPlacement(false)
    setAttempt((value) => value + 1)
  }

  useLayoutEffect(() => {
    currentRoute.current = route
    if (routeMap.current) drawWalkingRoute(routeMap.current, route)
    if (route) startupRouteReady.current?.(route)
  }, [route])

  useLayoutEffect(() => {
    if (previousDrawerCollapsed.current === drawerCollapsed) return
    previousDrawerCollapsed.current = drawerCollapsed

    const map = routeMap.current
    const waypoints = useMissionPlanner.getState().mission?.waypoints
    if (!map || !waypoints?.length) return

    const points = waypoints.map<Coordinates>(({ longitude, latitude }) => [longitude, latitude])
    frameCoordinates(map, [...points, ...(currentRoute.current?.coordinates ?? [])], 350)
  }, [drawerCollapsed])

  useEffect(() => {
    const mapContainer = container.current
    if (!mapContainer || !publicToken) return

    const initialMissionId = useMissionPlanner.getState().mission?.id
    const initialWaypoints = useMissionPlanner.getState().mission?.waypoints ?? []
    function cancelStartup() {
      startupCanceled.current = true
      startupRouteReady.current = null
    }

    const stopWatchingPlanner = useMissionPlanner.subscribe((state, previous) => {
      if (state.mission?.id !== previous.mission?.id ||
        state.placement !== previous.placement ||
        state.mission?.waypoints !== previous.mission?.waypoints ||
        state.selectionVersion !== previous.selectionVersion) cancelStartup()
    })

    let disposed = false
    let map: Map | undefined
    let disconnectControls: (() => void) | undefined
    let unsubscribe: (() => void) | undefined
    const loadTimeout = window.setTimeout(() => setStatus('failed'), mapLoadTimeoutMs)

    async function loadMap(element: HTMLDivElement, token: string) {
      try {
        const { default: mapboxgl } = await import('mapbox-gl')
        if (disposed) return

        if (!mapboxgl.supported()) {
          window.clearTimeout(loadTimeout)
          setStatus('unsupported')
          return
        }

        map = new mapboxgl.Map({
          container: element,
          accessToken: token,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [0, 20],
          zoom: 2,
          projection: 'globe',
          cooperativeGestures: true,
        })

        const currentMission = useMissionPlanner.getState().mission
        if (currentMission?.id !== initialMissionId && currentMission) {
          frameCoordinates(map, currentMission.waypoints.map(({ longitude, latitude }) => [longitude, latitude]))
        }
        unsubscribe = connectWaypoints(map, mapboxgl.Marker, place, setKeyboardPlacement)

        const missionMap = map
        missionMap.on('movestart', ({ originalEvent }) => {
          if (originalEvent) cancelStartup()
        })
        element.addEventListener('click', cancelStartupOnControl, true)

        function cancelStartupOnControl(event: MouseEvent) {
          if (event.target instanceof Element && event.target.closest('.mapboxgl-ctrl button')) {
            cancelStartup()
          }
        }

        disconnectControls = () => element.removeEventListener('click', cancelStartupOnControl, true)
        missionMap.once('load', () => {
          window.clearTimeout(loadTimeout)
          routeMap.current = missionMap
          setStatus('ready')
          drawWalkingRoute(missionMap, currentRoute.current)
          if (startupCanceled.current) return

          const frameRoute = frameStartupCamera(
            missionMap, initialWaypoints, currentRoute.current,
            () => !disposed && !startupCanceled.current,
          )
          if (frameRoute) {
            startupRouteReady.current = (readyRoute) => {
              frameRoute(readyRoute)
              startupRouteReady.current = null
            }
          }
        })
        missionMap.on('error', () => {
          if (routeMap.current !== missionMap) setStatus('failed')
        })
        map.addControl(new mapboxgl.NavigationControl())
        map.addControl(new mapboxgl.GeolocateControl({
          trackUserLocation: true,
          showUserLocation: true,
          showAccuracyCircle: true,
        }))
      } catch {
        if (!disposed) {
          window.clearTimeout(loadTimeout)
          setStatus('failed')
        }
      }
    }

    void loadMap(mapContainer, publicToken)
    return () => {
      disposed = true
      window.clearTimeout(loadTimeout)
      routeMap.current = null
      startupRouteReady.current = null
      stopWatchingPlanner()
      disconnectControls?.()
      unsubscribe?.()
      map?.remove()
    }
  }, [attempt, place])

  return { container, status, retry, keyboardPlacement, placeAtCenter }
}

function connectWaypoints(
  map: Map,
  WaypointMarker: new (options: MarkerOptions) => Marker,
  place: ReturnType<typeof useMissionPlanner.getState>['place'],
  onKeyboardPlacementChange: (active: boolean) => void,
) {
  const canvas = map.getCanvas()
  const touchPointer = window.matchMedia(touchPointerQuery)
  let keyboardPlacement = false

  function setKeyboardPlacement(active: boolean) {
    if (keyboardPlacement === active) return
    keyboardPlacement = active
    onKeyboardPlacementChange(active)
  }

  function handleShortcut(event: KeyboardEvent) {
    const { placement } = useMissionPlanner.getState()
    if (!placement || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return

    if (event.key === 'Enter' && event.shiftKey) {
      event.preventDefault()
      if (!event.repeat) setKeyboardPlacement(true)
      return
    }

    if (!keyboardPlacement || event.shiftKey) return
    if (event.key === 'Escape') {
      event.preventDefault()
      setKeyboardPlacement(false)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (!event.repeat) placeAtMapCenter(map, place)
    }
  }

  canvas.addEventListener('keydown', handleShortcut)
  let markers: Marker[] = []

  function syncWaypoints(
    state: ReturnType<typeof useMissionPlanner.getState>,
    previous?: ReturnType<typeof useMissionPlanner.getState>,
  ) {
    const missionChanged = state.mission?.id !== previous?.mission?.id
    if (!state.placement || missionChanged) setKeyboardPlacement(false)

    if (!previous || state.placement !== previous.placement) {
      canvas.classList.toggle('mission-map-placing', state.placement !== null)
      if (state.placement) {
        canvas.setAttribute('aria-keyshortcuts', 'Shift+Enter Enter Escape')
        canvas.setAttribute('aria-describedby', 'map-shortcut-help')
      } else {
        canvas.removeAttribute('aria-keyshortcuts')
        canvas.removeAttribute('aria-describedby')
      }
    }

    const waypoints = state.mission?.waypoints
    const waypointsChanged = waypoints !== previous?.mission?.waypoints
    if (waypointsChanged) {
      markers.forEach((marker) => marker.remove())
      markers = (waypoints ?? []).map(({ latitude, longitude }, index) => {
        const pin = document.createElement('span')
        pin.className = 'mission-map-waypoint'
        pin.textContent = String(index + 1)
        pin.setAttribute('aria-hidden', 'true')
        return new WaypointMarker({ element: pin }).setLngLat([longitude, latitude]).addTo(map)
      })
    }

    if (waypointsChanged || state.placement !== previous?.placement) {
      const moving = state.placement?.kind === 'move' ? state.placement.index : null
      markers.forEach((marker, index) => {
        marker.getElement().classList.toggle('mission-map-waypoint-active', index === moving)
      })
      const activeMarker = moving === null ? undefined : markers[moving]
      const activeOffscreen = activeMarker && !map.getBounds()?.contains(activeMarker.getLngLat())
      const previousWaypoints = new Set(previous?.mission?.waypoints)
      const newWaypointOffscreen = waypointsChanged && waypoints?.some((waypoint, index) =>
        !previousWaypoints.has(waypoint) && !map.getBounds()?.contains(markers[index].getLngLat()),
      )
      if (previous && (missionChanged || activeOffscreen || newWaypointOffscreen)) {
        frameCoordinates(map, markers.map((marker) => marker.getLngLat().toArray()))
      }
    }
  }

  map.on('click', ({ lngLat }) => {
    if (touchPointer.matches) return
    const { lat, lng } = lngLat.wrap()
    place({ latitude: lat, longitude: lng })
  })
  syncWaypoints(useMissionPlanner.getState())
  const unsubscribe = useMissionPlanner.subscribe(syncWaypoints)

  return () => {
    unsubscribe()
    canvas.removeEventListener('keydown', handleShortcut)
    markers.forEach((marker) => marker.remove())
  }
}

function placeAtMapCenter(map: Map, place: ReturnType<typeof useMissionPlanner.getState>['place']) {
  const { lat, lng } = map.getCenter().wrap()
  place({ latitude: lat, longitude: lng })
}

function frameStartupCamera(
  map: Map,
  waypoints: Waypoint[],
  route: WalkingRoute | null | undefined,
  isCurrent: () => boolean,
) {
  if (waypoints.length === 0) {
    void getGrantedPosition((position) => {
      if (isCurrent()) frameCoordinates(map, [position])
    }, isCurrent)
    return
  }

  const points = waypoints.map<Coordinates>(({ longitude, latitude }) => [longitude, latitude])
  if (route) {
    frameCoordinates(map, [...points, ...route.coordinates])
    return
  }

  frameCoordinates(map, points)
  if (points.length > 1) {
    return (readyRoute: WalkingRoute) => frameCoordinates(map, [...points, ...readyRoute.coordinates])
  }
}

async function getGrantedPosition(
  onPosition: (position: Coordinates) => void,
  isCurrent: () => boolean,
) {
  if (!navigator.permissions || !navigator.geolocation) return
  try {
    const permission = await navigator.permissions.query({ name: 'geolocation' })
    if (permission.state !== 'granted' || !isCurrent()) return
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => onPosition([coords.longitude, coords.latitude]),
      () => {},
      { timeout: 5000 },
    )
  } catch {
    return
  }
}

function frameCoordinates(map: Map, points: Coordinates[], duration = 0) {
  if (points.length === 0) return
  const [origin] = points[0]
  let west = origin
  let east = origin
  let south = 90
  let north = -90
  for (const [longitude, latitude] of points) {
    const wrapped = origin + ((longitude - origin + 540) % 360) - 180
    west = Math.min(west, wrapped)
    east = Math.max(east, wrapped)
    south = Math.min(south, latitude)
    north = Math.max(north, latitude)
  }

  const padding = getFramingPadding(map.getContainer())
  map.fitBounds([[west, south], [east, north]], { padding, maxZoom: 16, duration, retainPadding: false })
}

function getFramingPadding(container: HTMLElement) {
  const frame = container.getBoundingClientRect()
  const shell = container.closest('.mission-shell')
  const sidebar = shell?.querySelector('.mission-sidebar')
  const details = shell?.querySelector('.mission-details, .mission-empty')
  const detailsBounds = details?.getBoundingClientRect()
  const desktop = Boolean(sidebar?.getClientRects().length)
  const controls = container.querySelector('.mapboxgl-ctrl-top-right .mapboxgl-ctrl-group')
  const rightEdge = Math.min(
    controls?.getBoundingClientRect().left ?? frame.right,
    desktop ? (detailsBounds?.left ?? frame.right) : frame.right,
  )
  const margin = Math.min(40, frame.height / 10)

  return {
    top: Math.round(Math.min(64, frame.height / 4) + margin),
    left: Math.round((desktop && sidebar ? sidebar.getBoundingClientRect().right - frame.left : 0) + margin),
    right: Math.round(frame.right - rightEdge + margin),
    bottom: Math.round((!desktop && detailsBounds ? frame.bottom - detailsBounds.top : 0) + margin),
  }
}

function useWalkingRoute() {
  const waypoints = useMissionPlanner((state) => state.mission?.waypoints)
  const coordinates = waypoints?.map(({ longitude, latitude }) => [longitude, latitude]) ?? []
  const query = useQuery({
    queryKey: ['directions', walkingProfile, coordinates] as const,
    enabled: Boolean(publicToken) && coordinates.length >= 2 && coordinates.length <= maxRouteWaypoints,
    queryFn: async ({ queryKey: [, profile, points], signal }) => {
      if (!publicToken) throw new Error('Mapbox public token is missing.')
      const path = points.map((point) => point.join(',')).join(';')
      const parameters = new URLSearchParams({
        access_token: publicToken,
        geometries: 'geojson',
        overview: 'full',
      })
      const response = await fetch(
        `https://api.mapbox.com/directions/v5/${profile}/${path}?${parameters}`,
        { signal },
      )
      if (!response.ok) throw new Error(`Directions request failed (${response.status}).`)

      const { code, routes } = directionsResponse.parse(await response.json())
      if (code === 'NoRoute' || code === 'NoSegment') return null
      if (code !== 'Ok') throw new Error(`Directions returned ${code}.`)
      return routes?.[0]?.geometry ?? null
    },
    retry: false,
    staleTime: 60_000,
  })

  if (coordinates.length < 2) return { status: '' }
  if (coordinates.length > maxRouteWaypoints) {
    return { status: `No walking route available. Remove waypoints to reach the Mapbox limit of ${maxRouteWaypoints}.` }
  }
  if (!publicToken) return { status: 'No walking route available without a Mapbox public token.' }
  if (query.isPaused) return { route: query.data, status: 'Walking route update is waiting for a connection.' }
  if (query.isFetching) return { route: query.data, status: 'Loading walking route…' }
  if (query.isError) {
    return {
      route: query.data,
      status: 'Could not load the walking route. Check your connection and retry.',
      retry: () => { void query.refetch() },
    }
  }
  if (!query.data) {
    return { status: 'No walking route found. Try moving waypoints closer to walkable paths.' }
  }
  return { route: query.data, status: 'Walking route ready.' }
}

function drawWalkingRoute(map: Map, route: WalkingRoute | null | undefined) {
  if (map.getLayer(routeLayerId)) {
    map.removeLayer(routeLayerId)
    map.removeLayer(`${routeLayerId}-outline`)
    map.removeSource(routeLayerId)
  }
  if (!route) return

  map.addSource(routeLayerId, {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: route },
  })
  map.addLayer({
    id: `${routeLayerId}-outline`,
    type: 'line',
    source: routeLayerId,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#fff', 'line-width': 8 },
  })
  map.addLayer({
    id: routeLayerId,
    type: 'line',
    source: routeLayerId,
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#1457c5', 'line-width': 5 },
  })
}
