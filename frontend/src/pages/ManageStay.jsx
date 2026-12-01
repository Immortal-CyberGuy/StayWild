import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useStore } from "../store";
import API from "../api";
import { errorText, useResource } from "../utils/useResource";
import { facts } from "../components/StayFacts";
import { displayDate, nextDay, todayInIndia } from "../utils/stayDates";
const sliceDay = (x) => x.slice(0, 10);
function ListingEditor({ property: p, onSaved }) {
  const [title, setTitle] = useState(p.title),
    [description, setDescription] = useState(p.description || ""),
    [price, setPrice] = useState(p.pricePerNight),
    [amenities, setAmenities] = useState(p.amenities.join(", "));
  const [order, setOrder] = useState(p.images.map((_, i) => i)),
    [practical, setPractical] = useState(p.practical || {}),
    [arrival, setArrival] = useState({
      address: p.location?.address || "",
      ...p.location?.coordinates,
      ...p.arrival,
    });
  const [busy, setBusy] = useState(false),
    [result, setResult] = useState("");
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setResult("");
    try {
      const { data } = await API.patch("/properties/" + p._id, {
        listingVersion: p.listingVersion || 0,
        title,
        description,
        pricePerNight: Number(price),
        amenities: amenities
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        photoOrder: order,
        practical,
        arrival,
      });
      onSaved(data);
      setResult("Listing changes saved.");
    } catch (err) {
      setResult(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  function move(i, d) {
    const next = [...order];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setOrder(next);
  }
  return (
    <form onSubmit={save} className="workspace-form">
      <section className="work-panel">
        <h2>Listing details</h2>
        <label>
          Listing title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength="120"
            required
          />
        </label>
        <label>
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength="10000"
            rows="5"
          />
        </label>
        <div className="field-pair">
          <label>
            Nightly rate (₹)
            <input
              type="number"
              min="1"
              step="any"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <label>
            Amenities, separated by commas
            <input
              value={amenities}
              onChange={(e) => setAmenities(e.target.value)}
            />
          </label>
        </div>
        {order.length > 0 && (
          <>
            <h3>Gallery order</h3>
            <ol className="photo-order">
              {order.map((o, i) => (
                <li key={o}>
                  <img src={p.images[o].url} alt={"Listing photo " + (i + 1)} />
                  <span>{i === 0 ? "Cover photo" : "Photo " + (i + 1)}</span>
                  <button
                    className="text-link"
                    type="button"
                    disabled={!i}
                    onClick={() => move(i, -1)}
                    aria-label={"Move photo " + (i + 1) + " earlier"}
                  >
                    Earlier
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    disabled={i === order.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={"Move photo " + (i + 1) + " later"}
                  >
                    Later
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      <section className="work-panel">
        <h2>Practical details</h2>
        <p>
          Guests can filter and compare stays using the details you confirm.
        </p>
        <div className="field-pair">
          {facts.map(([key, label, unit]) => (
            <label key={key}>
              {label}
              {unit ? " (" + unit + ")" : ""}
              {unit === undefined ? (
                <select
                  value={practical[key] ?? ""}
                  onChange={(e) =>
                    setPractical({
                      ...practical,
                      [key]:
                        e.target.value === ""
                          ? null
                          : e.target.value === "true",
                    })
                  }
                >
                  <option value="">Unspecified</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : (
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Unspecified"
                  value={practical[key] ?? ""}
                  onChange={(e) =>
                    setPractical({
                      ...practical,
                      [key]:
                        e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              )}
            </label>
          ))}
        </div>
      </section>
      <section className="work-panel">
        <h2>Private arrival guide</h2>
        <p>
          Guests can open and download these instructions after booking and
          until checkout.
        </p>
        {[
          ["address", "Exact address"],
          ["lastTurn", "Last turn or landmark"],
          ["parking", "Parking instructions"],
          ["checkIn", "Check-in window (India time)"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              maxLength="1000"
              value={arrival[key] || ""}
              onChange={(e) =>
                setArrival({ ...arrival, [key]: e.target.value })
              }
            />
          </label>
        ))}
        <div className="field-pair">
          {[
            ["lat", "Latitude", 90],
            ["lng", "Longitude", 180],
          ].map(([key, label, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={-max}
                max={max}
                step="any"
                value={arrival[key] ?? ""}
                onChange={(e) =>
                  setArrival({
                    ...arrival,
                    [key]:
                      e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </label>
          ))}
        </div>
        <label>
          Entrance photo
          <select
            value={arrival.entrancePhoto || ""}
            onChange={(e) =>
              setArrival({ ...arrival, entrancePhoto: e.target.value })
            }
          >
            <option value="">No entrance photo</option>
            {p.images.map((img, i) => (
              <option key={i} value={img.url}>
                Gallery photo {i + 1}
              </option>
            ))}
          </select>
        </label>
      </section>
      <div className="work-actions">
        <button className="button" disabled={busy}>
          Save listing changes
        </button>
        <span role="status">{result}</span>
      </div>
    </form>
  );
}
function HostCalendar({ id, scope }) {
  const [month, setMonth] = useState(todayInIndia().slice(0, 7)),
    [start, setStart] = useState(""),
    [end, setEnd] = useState(""),
    [note, setNote] = useState(""),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState("");
  const base = "/properties/" + id,
    { data, error, reload } = useResource(
      base + "/calendar?month=" + month,
      scope,
    );
  const first = new Date(month + "-01T00:00:00Z"),
    offset = (first.getUTCDay() + 6) % 7;
  const count = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  async function change(block) {
    setBusy(true);
    setFeedback("");
    try {
      if (block) await API.delete(base + "/blocks/" + block);
      else {
        await API.post(base + "/blocks", {
          startDate: start,
          endDate: end,
          note,
        });
        setMonth(start.slice(0, 7));
        setStart("");
        setEnd("");
        setNote("");
      }
      reload();
      setFeedback(block ? "Dates reopened." : "Dates blocked.");
    } catch (err) {
      setFeedback(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <div className="collection-heading">
        <h2>Host calendar</h2>
        <label>
          Month
          <input
            type="month"
            required
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
        </label>
      </div>
      {error ? (
        <p role="alert">
          {error} <button onClick={reload}>Retry calendar</button>
        </p>
      ) : !data ? (
        <p role="status">Loading calendar…</p>
      ) : (
        <>
          <div className="month-grid" aria-label={"Availability for " + month}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <strong key={d}>{d}</strong>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={"blank" + i} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const date = month + "-" + String(i + 1).padStart(2, "0"),
                inside = (x) =>
                  sliceDay(x.startDate) <= date && date < sliceDay(x.endDate);
              const state = data.reservations.some(inside)
                ? "Booked"
                : data.blocks.some(inside)
                  ? "Blocked"
                  : "Open";
              return (
                <div
                  key={date}
                  className={"cal-day " + state.toLowerCase()}
                  aria-label={date + " " + state}
                >
                  <b>{i + 1}</b>
                  <small>{state}</small>
                </div>
              );
            })}
          </div>
          <ul className="agenda-list">
            {data.reservations.map((b) => (
              <li key={b._id}>
                <Link className="text-link" to={"/trips/" + b._id}>
                  {b.guest?.name || "Guest"} · {displayDate(b.startDate)} –{" "}
                  {displayDate(b.endDate)}
                </Link>
              </li>
            ))}
            {data.blocks.map((b) => (
              <li key={b._id}>
                <span>
                  {b.note || "Blocked"} · {displayDate(b.startDate)} –{" "}
                  {displayDate(b.endDate)}
                </span>{" "}
                <button
                  disabled={busy}
                  className="text-link"
                  onClick={() => change(b._id)}
                >
                  Reopen dates
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          change();
        }}
        className="workspace-form"
      >
        <h3>Block nights</h3>
        <div className="field-pair">
          <label>
            First blocked night
            <input
              type="date"
              min={todayInIndia()}
              required
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label>
            Reopen on
            <input
              type="date"
              min={nextDay(start || todayInIndia())}
              required
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        </div>
        <label>
          Private note
          <input
            maxLength="160"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <button className="button outline" disabled={busy}>
          Block dates
        </button>
        <p role="status">{feedback}</p>
      </form>
    </section>
  );
}
export default function ManageStay() {
  const { id } = useParams(),
    { user, refresh, notify } = useStore(),
    [tab, setTab] = useState("calendar"),
    [saved, setSaved] = useState(null);
  const { data, error, reload } = useResource(
    user ? "/properties/" + id + "/manage" : null,
    user?.id,
  );
  const p = saved?._id === id && data ? saved : data;
  if (!user || !p)
    return (
      <div className="content page">
        <h1>Manage stay</h1>
        {!user ? (
          <Link
            className="button"
            to={"/login?next=" + encodeURIComponent("/hosting/" + id)}
          >
            Sign in
          </Link>
        ) : error ? (
          <p role="alert">
            {error} <button onClick={reload}>Retry</button>
          </p>
        ) : (
          <p>Loading listing…</p>
        )}
      </div>
    );
  return (
    <div className="content page work-page">
      <Link className="text-link" to="/hosting">
        Host dashboard
      </Link>
      <h1>{p.title}</h1>
      <div className="tabs">
        {["calendar", "listing"].map((t) => (
          <button
            key={t}
            className={tab === t ? "active" : ""}
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t === "listing" ? "Edit listing" : "Calendar"}
          </button>
        ))}
      </div>
      {tab === "calendar" ? (
        <HostCalendar id={id} scope={user.id} />
      ) : (
        <ListingEditor
          key={p._id + JSON.stringify(p.images)}
          property={p}
          onSaved={(item) => {
            setSaved(item);
            refresh();
            if (item.images.some((img, i) => img.url !== p.images[i]?.url))
              notify("Gallery order saved.");
          }}
        />
      )}
    </div>
  );
}
