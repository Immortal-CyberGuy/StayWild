import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import API from "../api";
import { useStore } from "../store";
import { locationLabel, money } from "../data";
import { displayDate, tripPeriod } from "../utils/stayDates";

function HostListing({ property: p, onRemove }) {
  const [bookings, setBookings] = useState(null),
    [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function reservations() {
    if (open) {
      setOpen(false);
      return;
    }
    setError("");
    setBusy(true);
    try {
      const { data } = await API.get("/bookings/property/" + p._id);
      setBookings(data);
      setOpen(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "We couldn’t load reservations. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError("");
    try {
      const { data, status } = await API.delete("/properties/" + p._id);
      onRemove(p, status, data.message);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Removal could not be confirmed. Refresh your listings before retrying.",
      );
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }
  return (
    <article className="host-listing">
      <div className="host-listing-summary">
        <img src={p.images?.[0]?.url || "/stay-placeholder.svg"} alt="" />
        <div>
          <p className="place-label">{locationLabel(p.location)}</p>
          <h2>
            {p.retiredAt ? (
              p.title
            ) : (
              <Link to={"/properties/" + p._id}>{p.title}</Link>
            )}
          </h2>
          <p>
            {p.retiredAt
              ? "Withdrawn · photo cleanup pending"
              : money(p.pricePerNight) +
                " / night · Up to " +
                p.maxGuests +
                " guests"}
          </p>
        </div>
      </div>
      <div className="host-controls">
        {!p.retiredAt && (
          <Link className="button" to={"/hosting/" + p._id}>
            Manage listing &amp; calendar
          </Link>
        )}
        {!p.retiredAt && (
          <button
            className="button outline"
            disabled={busy}
            aria-expanded={open}
            onClick={reservations}
          >
            {open ? "Hide reservations" : "View reservations"}
          </button>
        )}
        <button
          className="text-button"
          disabled={busy}
          onClick={() => (p.retiredAt ? remove() : setConfirm(true))}
        >
          {p.retiredAt ? "Retry photo cleanup" : "Remove listing"}
        </button>
      </div>
      {confirm && (
        <div className="decision-panel">
          <p>
            Remove {p.title} from discovery? Past trips will keep their history.
          </p>
          <button className="button" disabled={busy} onClick={remove}>
            Confirm removal
          </button>{" "}
          <button
            className="button outline"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Keep listing
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {open && (
        <div className="host-reservations">
          <h3>Reservations</h3>
          {bookings.length ? (
            <ul>
              {bookings.map((b) => (
                <li key={b._id}>
                  <Link className="text-link" to={"/trips/" + b._id}>
                    {b.guest?.name || "Guest"} ·{" "}
                    {b.change?.status === "pending"
                      ? "Review change request"
                      : "Open reservation"}
                  </Link>
                  <span>
                    {displayDate(b.startDate)} – {displayDate(b.endDate)}
                  </span>
                  <span>
                    {b.guests || 1} guests · {money(b.totalPrice)} ·{" "}
                    {tripPeriod(b)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>No reservations yet.</p>
          )}
        </div>
      )}
    </article>
  );
}
export default function Hosting() {
  const { user, removed, notify } = useStore();
  const [list, setList] = useState(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!user?.isHost) return;
    const controller = new AbortController();
    setError("");
    setList(null);
    API.get("/properties/mine", { signal: controller.signal })
      .then(({ data }) => setList(data))
      .catch(() => {
        if (!controller.signal.aborted)
          setError("We couldn’t load your listings.");
      });
    return () => controller.abort();
  }, [user, attempt]);
  if (!user?.isHost)
    return (
      <div className="empty-state page">
        <h1>Host dashboard</h1>
        <p>Sign in with a host account to manage your stays.</p>
        <Link to={user ? "/host" : "/login?next=%2Fhosting"} className="button">
          {user ? "Explore hosting" : "Sign in"}
        </Link>
      </div>
    );
  function onRemove(p, status, message) {
    removed(p._id);
    notify(message);
    setList((prev) =>
      status === 202
        ? prev.map((x) =>
            x._id === p._id ? { ...x, retiredAt: new Date().toISOString() } : x,
          )
        : prev.filter((x) => x._id !== p._id),
    );
  }
  return (
    <div className="content page host-workspace">
      <div className="collection-heading">
        <div>
          <h1>Host dashboard</h1>
          <p>Your listings and guest reservations.</p>
        </div>
        <div className="work-actions">
          <Link to="/hosting/day" className="button outline">
            Arrivals and departures
          </Link>
          <Link to="/create-property" className="button">
            Publish a stay
          </Link>
        </div>
      </div>
      {error ? (
        <div className="empty-state">
          <p role="alert">{error}</p>
          <button
            className="button outline"
            onClick={() => setAttempt((n) => n + 1)}
          >
            Try again
          </button>
        </div>
      ) : list === null ? (
        <p role="status">Loading your listings…</p>
      ) : list.length ? (
        <div className="host-list">
          {list.map((p) => (
            <HostListing key={p._id} property={p} onRemove={onRemove} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <h2>Your first listing starts here.</h2>
          <p>Add a location, nightly rate and photos to publish a stay.</p>
        </div>
      )}
    </div>
  );
}
