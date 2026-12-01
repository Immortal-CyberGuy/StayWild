import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { money, stays, locationLabel } from "../data";
import { useStore } from "../store";
import {
  readPlan,
  planQuery,
  nextDay,
  todayInIndia,
  nightsBetween,
} from "../utils/stayDates";
import { useResource } from "../utils/useResource";
import { facts, factValue } from "../components/StayFacts";
import { sampleAvailability } from "../components/AvailableDates";
export function ShortlistPicker({ list }) {
  const [ids, setIds] = useState([]);
  if (!list.length) return null;
  return (
    <details className="work-panel compare-picker">
      <summary>Compare and share saved stays</summary>
      <fieldset className="choice-list">
        <legend>Choose up to three stays</legend>
        {list.map((p) => (
          <label key={p._id}>
            <input
              type="checkbox"
              checked={ids.includes(p._id)}
              disabled={!ids.includes(p._id) && ids.length === 3}
              onChange={(e) =>
                setIds(
                  e.target.checked
                    ? [...ids, p._id]
                    : ids.filter((id) => id !== p._id),
                )
              }
            />
            {p.title}
          </label>
        ))}
      </fieldset>
      {ids.length > 0 && (
        <Link className="button" to={"/compare?stays=" + ids.join(",")}>
          Compare selected stays
        </Link>
      )}
    </details>
  );
}
function Column({ id, plan }) {
  const demo = stays.find((p) => p._id === id),
    { localTrips } = useStore(),
    { data, error, reload } = useResource(
      demo ? null : "/properties/" + encodeURIComponent(id),
    );
  const p = demo || data,
    nights = nightsBetween(plan.startDate, plan.endDate),
    valid = nights > 0 && plan.startDate >= todayInIndia();
  const live = useResource(
    p && !demo && valid
      ? "/properties/" +
          encodeURIComponent(id) +
          "/availability" +
          planQuery(plan)
      : null,
  );
  if (!p)
    return (
      <section className="work-panel">
        {error ? (
          <p>
            {error} <button onClick={reload}>Retry stay</button>
          </p>
        ) : (
          <p>Loading stay…</p>
        )}
      </section>
    );
  const available =
    demo && valid ? sampleAvailability(p, plan, localTrips) : live.data;
  return (
    <article className="compare-column">
      <img src={p.images?.[0]?.url || "/stay-placeholder.svg"} alt="" />
      <div>
        <small>{locationLabel(p.location)}</small>
        <h2>
          <Link to={"/properties/" + id + planQuery(plan)}>{p.title}</Link>
        </h2>
        {demo && <small>Sample stay</small>}
      </div>
      <dl className="compare-values">
        <div>
          <dt>Trip total</dt>
          <dd>
            {valid ? money(nights * p.pricePerNight) : "Choose travel dates"}
          </dd>
        </div>
        <div>
          <dt>Availability</dt>
          <dd>
            {!valid
              ? "Choose dates"
              : available
                ? available.available
                  ? "Available"
                  : "Unavailable"
                : live.error
                  ? "Couldn’t check dates"
                  : "Checking…"}
          </dd>
        </div>
        <div>
          <dt>Nightly rate</dt>
          <dd>{money(p.pricePerNight)}</dd>
        </div>
        <div>
          <dt>Capacity</dt>
          <dd>{p.maxGuests} guests</dd>
        </div>
        {facts.map((f) => (
          <div key={f[0]}>
            <dt>{f[1]}</dt>
            <dd>{factValue(p, f)}</dd>
          </div>
        ))}
        <div>
          <dt>Amenities</dt>
          <dd>{p.amenities?.join(", ") || "Host hasn’t specified"}</dd>
        </div>
      </dl>
      <Link
        className="button outline"
        to={"/properties/" + id + planQuery(plan)}
      >
        View stay
      </Link>
    </article>
  );
}
export default function Compare() {
  const [params, setParams] = useSearchParams(),
    plan = readPlan(params),
    ids = [
      ...new Set((params.get("stays") || "").split(",").filter(Boolean)),
    ].slice(0, 3),
    [copied, setCopied] = useState("");
  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setCopied("");
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("Link copied.");
    } catch {
      setCopied("Copy the address below.");
    }
  }
  return (
    <div className="content page">
      <Link className="text-link" to="/wishlists">
        Your wishlist
      </Link>
      <h1>Compare stays</h1>
      {!ids.length ? (
        <p>Choose up to three stays from your wishlist to compare them.</p>
      ) : (
        <>
          <div className="comparison-tools">
            <div className="field-pair">
              <label>
                Compare check-in
                <input
                  type="date"
                  min={todayInIndia()}
                  value={plan.startDate}
                  onChange={(e) => update("startDate", e.target.value)}
                />
              </label>
              <label>
                Compare checkout
                <input
                  type="date"
                  min={nextDay(plan.startDate || todayInIndia())}
                  value={plan.endDate}
                  onChange={(e) => update("endDate", e.target.value)}
                />
              </label>
              <label>
                Party size
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={plan.guests}
                  onChange={(e) => update("guests", e.target.value)}
                />
              </label>
            </div>
            <button className="button outline" onClick={copy}>
              Copy shortlist link
            </button>
            {copied && (
              <div role="status">
                {copied}
                {copied.startsWith("Copy") && (
                  <input
                    aria-label="Shareable shortlist link"
                    value={window.location.href}
                    readOnly
                    onFocus={(e) => e.target.select()}
                  />
                )}
              </div>
            )}
          </div>
          <div className="comparison-grid">
            {ids.map((id) => (
              <Column key={id} id={id} plan={plan} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
