import React, { useState } from "react";
import { Link } from "react-router-dom";
import API from "../api";
import { useStore } from "../store";
import { errorText } from "../utils/useResource";
import { todayInIndia, displayDate } from "../utils/stayDates";
export default function ArrivalTiming({ trip, onUpdate }) {
  const { notify } = useStore(),
    [from, setFrom] = useState(trip.arrivalWindow?.from || ""),
    [until, setUntil] = useState(trip.arrivalWindow?.until || "");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const day = trip.startDate.slice(0, 10),
    guest = trip.role === "guest",
    w = trip.arrivalWindow;
  if (trip.status === "cancelled" || day < todayInIndia()) return null;
  async function save(clear) {
    setError("");
    if (!clear && until <= from) {
      setError("Choose an end time after the start time.");
      return;
    }
    setBusy(true);
    try {
      await API.put("/bookings/" + trip._id + "/arrival-window", {
        checkInDate: day,
        window: clear ? null : { from, until },
      });
      onUpdate();
      notify(
        clear
          ? "Arrival window cleared."
          : "Arrival window shared with your host.",
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <h2>Check-in coordination</h2>
      <p>
        {trip.checkInReady
          ? guest
            ? "Your host marked this stay ready for check-in."
            : "You marked this stay ready for check-in."
          : "The host hasn’t marked the stay ready yet."}
      </p>
      <p>
        {w
          ? "Expected arrival " + w.from + "–" + w.until + " IST"
          : "No arrival window shared yet."}
      </p>
      {!guest && (
        <Link className="text-link" to={"/hosting/day?date=" + day}>
          Open this day’s host board
        </Link>
      )}
      {guest && (
        <form
          className="workspace-form"
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
        >
          <fieldset className="timing-fields">
            <legend>Expected arrival on {displayDate(day)} · India time</legend>
            <div className="field-pair">
              <label>
                Arriving from
                <input
                  required
                  type="time"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                Arriving by
                <input
                  required
                  type="time"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </label>
            </div>
          </fieldset>
          <div className="work-actions">
            <button className="button outline" disabled={busy}>
              Share arrival window
            </button>
            {w && (
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => save(true)}
              >
                Clear arrival window
              </button>
            )}
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
