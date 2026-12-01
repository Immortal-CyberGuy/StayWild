import React, { useState } from "react";
import { displayDate } from "../utils/stayDates";
async function embeddedPhoto(url) {
  const response = await fetch(url, { credentials: "omit" });
  if (!response.ok) throw Error("photo");
  const blob = await response.blob();
  if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type))
    throw Error("photo");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
export default function ArrivalGuide({ trip }) {
  const [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false);
  const a = trip.arrival || {};
  const rows = [
    ["Address", a.address],
    ["Map pin", a.lat != null && a.lng != null ? a.lat + ", " + a.lng : null],
    ["Last turn or landmark", a.lastTurn],
    ["Parking", a.parking],
    ["Check-in window", a.checkIn],
  ].filter(([, v]) => v);
  async function download(withPhoto) {
    setBusy(true);
    setStatus("");
    try {
      const doc = document.implementation.createHTMLDocument(
        "Arrival guide · " + trip.property.title,
      );
      function append(tag, value) {
        const el = doc.createElement(tag);
        if (value != null) el.textContent = value;
        doc.body.append(el);
        return el;
      }
      const meta = doc.createElement("meta");
      meta.setAttribute("charset", "utf-8");
      doc.head.prepend(meta);
      const viewport = doc.createElement("meta");
      viewport.name = "viewport";
      viewport.content = "width=device-width, initial-scale=1";
      doc.head.append(viewport);
      const style = doc.createElement("style");
      style.textContent =
        "body{font:18px/1.6 system-ui;color:#253a32;max-width:44rem;margin:2rem auto;padding:0 1rem}h2{font-size:1.1rem;margin-bottom:0}p{margin-top:.25rem;white-space:pre-wrap}img{max-width:100%}";
      doc.head.append(style);
      append("h1", trip.property.title);
      append(
        "p",
        displayDate(trip.startDate) + " – " + displayDate(trip.endDate),
      );
      append("p", "Reservation " + trip._id);
      for (const [label, value] of rows) {
        append("h2", label);
        append("p", value);
      }
      if (a.entrancePhoto && withPhoto) {
        const img = append("img");
        img.alt = "Entrance";
        img.src = await embeddedPhoto(a.entrancePhoto);
      }
      const url = URL.createObjectURL(
        new Blob(["<!doctype html>", doc.documentElement.outerHTML], {
          type: "text/html;charset=utf-8",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "Staywild-arrival-" + trip._id + ".html";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus("Offline guide downloaded.");
    } catch {
      setStatus(
        "The entrance photo could not be downloaded. Retry or save the text guide.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <h2>Arrival guide</h2>
      {!rows.length && !a.entrancePhoto ? (
        <p>
          Your host hasn’t added arrival instructions yet. You can ask in the
          conversation below.
        </p>
      ) : (
        <>
          <dl className="facts-grid">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  {k === "Map pin" ? (
                    <a
                      href={
                        "https://www.google.com/maps/search/?api=1&query=" +
                        encodeURIComponent(v)
                      }
                      className="text-link"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {v}
                    </a>
                  ) : (
                    v
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {a.entrancePhoto && (
            <img
              className="entrance-photo"
              src={a.entrancePhoto}
              alt="Entrance identified by your host"
            />
          )}
          <div className="work-actions">
            <button
              className="button outline"
              disabled={busy}
              onClick={() => download(true)}
            >
              Download offline guide
            </button>
            {status.startsWith("The entrance") && (
              <button
                className="text-link"
                disabled={busy}
                onClick={() => download(false)}
              >
                Save text only
              </button>
            )}
          </div>
          <p role="status">{status}</p>
        </>
      )}
    </section>
  );
}
