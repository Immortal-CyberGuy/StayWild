import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useStore } from "../store";
import API from "../api";
import { money, locationLabel } from "../data";
import { displayDate, tripPeriod } from "../utils/stayDates";
export default function Dashboard() {
  const { user, localTrips, setLocalTrips, notify } = useStore();
  const { state } = useLocation();
  const [online, setOnline] = useState([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState("upcoming"),
    [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(() => {
    setOnline([]);
    setError("");
    setLoading(Boolean(user));
    if (!user) return;
    const controller = new AbortController();
    API.get("/bookings/me", { signal: controller.signal })
      .then(({ data }) => setOnline(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Your online trips couldn’t be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user, attempt]);
  async function cancel(b) {
    if (tripPeriod(b) !== "upcoming") {
      setConfirm("");
      notify("Check-in has started. This trip cannot be cancelled.");
      return;
    }
    setBusy(b._id);
    try {
      if (!b.demo) await API.patch("/bookings/" + b._id + "/cancel");
      (b.demo ? setLocalTrips : setOnline)((prev) =>
        prev.map((x) => (x._id === b._id ? { ...x, status: "cancelled" } : x)),
      );
      setTab("cancelled");
      notify("Trip cancelled.");
    } catch (err) {
      notify(
        err.response?.data?.message ||
          "Cancellation could not be confirmed. Check your trips again.",
      );
    } finally {
      setBusy("");
      setConfirm("");
    }
  }
  const trips = [...localTrips, ...(user ? online : [])]
    .filter((b) => tripPeriod(b) === tab)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  return (
    <div className="content page trips-page">
      <h1>Your trips</h1>
      <p className="page-intro">Review your reservations and travel dates.</p>
      {state?.confirmation && tab === "upcoming" && (
        <p role="status" className="confirmation">
          {state.confirmation}
        </p>
      )}
      <div className="tabs" aria-label="Trip status">
        {["upcoming", "ongoing", "past", "cancelled"].map((t) => (
          <button
            key={t}
            aria-pressed={t === tab}
            className={t === tab ? "active" : ""}
            onClick={() => {
              setTab(t);
              setConfirm("");
            }}
          >
            {t === "ongoing" ? "In progress" : t}
          </button>
        ))}
      </div>
      {error && (
        <div className="connection-note">
          <p role="alert">{error}</p>
          <button
            className="text-button"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {loading && <p role="status">Loading online trips…</p>}
      {trips.length ? (
        <div className="trip-list">
          {trips.map((b) => (
            <article className="trip-card" key={b._id}>
              <img
                src={b.property?.images?.[0]?.url || "/stay-placeholder.svg"}
                alt=""
              />
              <div>
                <p className="place-label">
                  {b.demo
                    ? "Demo trip"
                    : b.status === "cancelled"
                      ? "Cancelled"
                      : "Confirmed"}{" "}
                  · {locationLabel(b.property?.location) || "Removed listing"}
                </p>
                <h2>{b.property?.title || "Stay no longer listed"}</h2>
                <p>
                  {displayDate(b.startDate)} – {displayDate(b.endDate)}
                </p>
                <p>
                  {b.guests || 1} {(b.guests || 1) === 1 ? "guest" : "guests"} ·{" "}
                  <strong>{money(b.totalPrice)} total</strong>
                </p>
              </div>
              <div className="trip-actions">
                {!b.demo && (
                  <Link className="button" to={"/trips/" + b._id}>
                    Open reservation
                  </Link>
                )}
                {b.property && !b.property.retiredAt && (
                  <Link
                    className="button outline"
                    to={"/properties/" + b.property._id}
                  >
                    View stay
                  </Link>
                )}
                {tab === "upcoming" && confirm !== b._id && (
                  <button
                    className="text-button"
                    onClick={() => setConfirm(b._id)}
                  >
                    Cancel trip
                  </button>
                )}
              </div>
              {confirm === b._id && (
                <div className="decision-panel">
                  <p>Cancel this reservation for {displayDate(b.startDate)}?</p>
                  <button
                    className="button"
                    disabled={Boolean(busy)}
                    onClick={() => cancel(b)}
                  >
                    Confirm cancellation
                  </button>{" "}
                  <button
                    className="button outline"
                    disabled={Boolean(busy)}
                    onClick={() => setConfirm("")}
                  >
                    Keep trip
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        !loading &&
        !error && (
          <div className="empty-state">
            <h2>
              {tab === "ongoing"
                ? "No trips in progress"
                : "No " + tab + " trips"}
            </h2>
            {tab === "upcoming" && (
              <Link to="/" className="button">
                Explore stays
              </Link>
            )}
          </div>
        )
      )}
      {!user && (
        <p className="session-hint">
          <Link className="text-link" to="/login?next=%2Ftrips">
            Sign in
          </Link>{" "}
          to see your live reservations.
        </p>
      )}
    </div>
  );
}
