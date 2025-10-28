import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./App.css";

/**
 * Earthquake Visualizer for Casey
 * Data: USGS all-day GeoJSON (past 24h)
 * https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson
 */

const FEED_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

// color scale by magnitude
function colorForMag(m) {
  if (m >= 6) return "#d73027";    // strong red
  if (m >= 5) return "#fc8d59";
  if (m >= 4) return "#fee08b";
  if (m >= 3) return "#d9ef8b";
  if (m >= 2) return "#91cf60";
  return "#1a9850";                // small, green
}

// radius (pixels) by magnitude
function radiusForMag(m) {
  if (m <= 0 || isNaN(m)) return 3;
  return Math.max(3, m * m + 2);   // grows faster for bigger quakes
}

function formatTime(t) {
  const d = new Date(t);
  return d.toLocaleString();
}

export default function App() {
  const [quakes, setQuakes] = useState([]);   // raw features
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [minMag, setMinMag] = useState(0);    // filter
  const [lastFetch, setLastFetch] = useState(null);

  // fetch feed
  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(FEED_URL);
      if (!res.ok) throw new Error(`Network error: ${res.status}`);
      const json = await res.json();
      setQuakes(json.features || []);
      setLastFetch(Date.now());
    } catch (e) {
      setError(e.message || "Failed to fetch USGS feed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // filtered view
  const filtered = useMemo(
    () =>
      quakes.filter((f) => {
        const m = f?.properties?.mag ?? 0;
        return m >= minMag;
      }),
    [quakes, minMag]
  );

  return (
    <div className="page">
      <header className="header">
        <div className="titleWrap">
          <h1>🌍 Earthquake Visualizer</h1>
          <p className="sub">
            Recent earthquakes from the past 24 hours (USGS). Circle size & color reflect magnitude.
          </p>
        </div>

        <div className="controls">
          <label className="control">
            <span>Min Magnitude: {minMag.toFixed(1)}</span>
            <input
              type="range"
              min="0"
              max="7"
              step="0.1"
              value={minMag}
              onChange={(e) => setMinMag(parseFloat(e.target.value))}
            />
          </label>

          <button className="btn" onClick={loadData} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </button>

          <div className="stamp">
            {lastFetch ? `Last update: ${new Date(lastFetch).toLocaleTimeString()}` : ""}
          </div>
        </div>

        {error && <div className="alert">⚠️ {error}</div>}
      </header>

      <main className="mapWrap">
        <MapContainer
          center={[20, 0]}         // world view
          zoom={2}
          scrollWheelZoom={true}
          className="map"
          preferCanvas={true}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {filtered.map((f) => {
            const [lon, lat, depthKm] = f.geometry.coordinates; // [lon, lat, depth]
            const {
              mag,
              place,
              time,
              url: usgsUrl,
              felt,
              tsunami,
              title,
            } = f.properties;

            const color = colorForMag(mag);
            const radius = radiusForMag(mag);

            return (
              <CircleMarker
                key={f.id}
                center={[lat, lon]}
                radius={radius}
                pathOptions={{ color, fillColor: color, fillOpacity: 0.6, weight: 1 }}
              >
                <Popup>
                  <div className="popup">
                    <div className="popupTitle">{title || place || "Earthquake"}</div>
                    <div className="row"><b>Magnitude:</b> {mag ?? "—"}</div>
                    <div className="row"><b>Depth:</b> {depthKm?.toFixed?.(1)} km</div>
                    <div className="row"><b>When:</b> {time ? formatTime(time) : "—"}</div>
                    <div className="row"><b>Location:</b> {place || "—"}</div>
                    {typeof felt === "number" && (
                      <div className="row"><b>Felt reports:</b> {felt}</div>
                    )}
                    {typeof tsunami === "number" && tsunami > 0 && (
                      <div className="row"><b>Tsunami risk:</b> Yes</div>
                    )}
                    {usgsUrl && (
                      <a className="link" href={usgsUrl} target="_blank" rel="noreferrer">
                        View on USGS ↗
                      </a>
                    )}
                  </div>
                </Popup>
              </CircleMarker>
            );
          })}
        </MapContainer>

        <Legend />
      </main>

      <footer className="footer">
        Built for Casey • React + react-leaflet • Data: USGS all-day GeoJSON (auto-refreshed on demand)
      </footer>
    </div>
  );
}

// simple legend component
function Legend() {
  const bins = [
    { label: "≥ 6.0", color: "#d73027" },
    { label: "5.0 – 5.9", color: "#fc8d59" },
    { label: "4.0 – 4.9", color: "#fee08b" },
    { label: "3.0 – 3.9", color: "#d9ef8b" },
    { label: "2.0 – 2.9", color: "#91cf60" },
    { label: "< 2.0", color: "#1a9850" },
  ];
  return (
    <div className="legend">
      <div className="legendTitle">Magnitude</div>
      {bins.map((b) => (
        <div key={b.label} className="legendRow">
          <span className="swatch" style={{ background: b.color }} />
          <span>{b.label}</span>
        </div>
      ))}
    </div>
  );
}
