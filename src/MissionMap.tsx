import { useEffect, useRef, useState } from 'react'
import type { Map } from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'
import './mission-map.css'

const accessToken = import.meta.env.VITE_MAPBOX_ACCESS_TOKEN?.trim()
const publicToken = accessToken?.startsWith('pk.') ? accessToken : undefined
const loadingMessage = 'Loading map…'
const mapLoadError = 'The map could not load. Check your connection and Mapbox token settings, then reload.'

export function MissionMap() {
  const container = useRef<HTMLDivElement>(null)
  const [message, setMessage] = useState(loadingMessage)

  useEffect(() => {
    const mapContainer = container.current
    if (!mapContainer || !publicToken) return

    let disposed = false
    let map: Map | undefined

    async function loadMap(element: HTMLDivElement, token: string) {
      try {
        const { default: mapboxgl } = await import('mapbox-gl')
        if (disposed) return

        if (!mapboxgl.supported()) {
          setMessage('The map needs a browser with WebGL support.')
          return
        }

        map = new mapboxgl.Map({
          container: element,
          accessToken: token,
          style: 'mapbox://styles/mapbox/streets-v12',
          center: [0, 20],
          zoom: 2,
          cooperativeGestures: true,
        })

        let loaded = false
        map.addControl(new mapboxgl.NavigationControl())
        map.on('error', () => {
          if (!loaded) setMessage(mapLoadError)
        })
        map.once('idle', () => {
          loaded = true
          setMessage((current) => current === loadingMessage ? '' : current)
        })
      } catch {
        if (!disposed) setMessage(mapLoadError)
      }
    }

    void loadMap(mapContainer, publicToken)
    return () => {
      disposed = true
      map?.remove()
    }
  }, [])

  const status = publicToken
    ? message
    : 'Set VITE_MAPBOX_ACCESS_TOKEN to a Mapbox public token to display the map.'

  return (
    <section className="mission-map" aria-label="Mission map">
      <div className="mission-map-canvas" ref={container} />
      {status && <p className="mission-map-status" role="status">{status}</p>}
    </section>
  )
}
