import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useStore } from "../store";
import API from "../api";
import { errorText, useResource } from "../utils/useResource";
import { money } from "../data";
import {
  displayDate,
  nextDay,
  todayInIndia,
  nightsBetween,
  tripPeriod,
} from "../utils/stayDates";
import ArrivalTiming from "../components/ArrivalTiming";
import ArrivalGuide from "../components/ArrivalGuide";
import Conversation from "../components/Conversation";
function ChangePanel({ trip: b, onUpdate }) {
  const [start, setStart] = useState(b.startDate.slice(0, 10)),
    [end, setEnd] = useState(b.endDate.slice(0, 10)),
    [guests, setGuests] = useState(b.guests),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const c = b.change,
    guest = b.role === "guest",
    upcoming = tripPeriod(b) === "upcoming",
    nights = nightsBetween(start, end);
  if (!c && (!guest || !upcoming)) return null;
  async function submit(decision) {
    setBusy(true);
    setNotice("");
    try {
      const url = "/bookings/" + b._id + "/change";
      if (decision) await API.patch(url + "/" + c._id, { decision });
      else
        await API.post(url, {
          startDate: start,
          endDate: end,
          guests: Number(guests),
          expectedTotal: nights * b.property.pricePerNight,
        });
      setNotice(
        decision ? "Decision saved." : "Change request sent to your host.",
      );
      onUpdate();
    } catch (err) {
      setNotice(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <h2>Reservation changes</h2>
      {c && (
        <div className="change-summary">
          <strong>Request {c.status}</strong>
          <p>
            {displayDate(c.startDate)} – {displayDate(c.endDate)} · {c.guests}{" "}
            guests · {money(c.totalPrice)} total
          </p>
        </div>
      )}
      {c?.status === "pending" ? (
        <>
          <p>
            Your original reservation applies until the host accepts this
            request.
          </p>
          <div className="work-actions">
            {(guest ? ["withdrawn"] : ["accepted", "declined"]).map((d) => (
              <button
                className="button outline"
                disabled={busy}
                key={d}
                onClick={() => submit(d)}
              >
                {
                  {
                    withdrawn: "Withdraw request",
                    accepted: "Accept change",
                    declined: "Decline change",
                  }[d]
                }
              </button>
            ))}
          </div>
        </>
      ) : guest && upcoming ? (
        <form
          className="workspace-form"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="field-pair">
            <label>
              Requested check-in
              <input
                type="date"
                required
                min={todayInIndia()}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label>
              Requested checkout
              <input
                type="date"
                required
                min={nextDay(start)}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
          <label>
            Requested guests
            <input
              type="number"
              required
              min="1"
              max={b.property.maxGuests}
              value={guests}
              onChange={(e) => setGuests(e.target.value)}
            />
          </label>
          {nights > 0 && (
            <p>
              Revised estimate{" "}
              <strong>{money(nights * b.property.pricePerNight)}</strong> ·
              Original total {money(b.totalPrice)}
            </p>
          )}
          <button disabled={busy} className="button outline">
            Request change
          </button>
        </form>
      ) : null}
      <p role="status">{notice}</p>
    </section>
  );
}
function ReviewPanel({ trip: b, onUpdate }) {
  const [rating, setRating] = useState(""),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (b.role !== "guest" || tripPeriod(b) !== "past") return null;
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await API.post("/bookings/" + b._id + "/review", {
        rating: Number(rating),
        text: body,
      });
      onUpdate();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <h2>Your stay review</h2>
      {b.review ? (
        <>
          <strong>{b.review.rating} / 5</strong>
          <p>{b.review.text}</p>
        </>
      ) : (
        <form className="workspace-form" onSubmit={send}>
          <label>
            Rating
            <select
              aria-label="Rating"
              required
              value={rating}
              onChange={(e) => setRating(e.target.value)}
            >
              <option value="">Choose a rating</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Your experience
            <textarea
              required
              maxLength="3000"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <button className="button" disabled={busy}>
            Publish review
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export default function Reservation() {
  const { id } = useParams(),
    { user } = useStore(),
    {
      data: b,
      error,
      reload,
    } = useResource(user ? "/bookings/" + id : null, user?.id);
  if (!b)
    return (
      <div className="content page">
        <h1>Reservation</h1>
        {!user ? (
          <Link
            className="button"
            to={"/login?next=" + encodeURIComponent("/trips/" + id)}
          >
            Sign in
          </Link>
        ) : error ? (
          <p role="alert">
            {error} <button onClick={reload}>Retry</button>
          </p>
        ) : (
          <p>Loading reservation…</p>
        )}
      </div>
    );
  return (
    <div className="content page work-page">
      <Link
        className="text-link"
        to={b.role === "host" ? "/hosting" : "/trips"}
      >
        {b.role === "host" ? "Host dashboard" : "Your trips"}
      </Link>
      <h1>{b.property?.title || "Reservation"}</h1>
      <p className="page-intro">
        {displayDate(b.startDate)} – {displayDate(b.endDate)} · {b.guests}{" "}
        guests · {money(b.totalPrice)} · {b.status}
      </p>
      <small>
        Booking reference {id} ·{" "}
        <button className="text-link" onClick={reload}>
          Refresh reservation
        </button>
      </small>
      <div className="workspace-form" key={id + b.role}>
        <ArrivalTiming
          key={id + ":" + b.startDate + ":" + JSON.stringify(b.arrivalWindow)}
          trip={b}
          onUpdate={reload}
        />
        {b.arrival && <ArrivalGuide trip={b} />}
        <ChangePanel
          key={b.startDate + b.endDate + b.guests}
          trip={b}
          onUpdate={reload}
        />
        <Conversation id={id} role={b.role} />
        <ReviewPanel trip={b} onUpdate={reload} />
      </div>
    </div>
  );
}
