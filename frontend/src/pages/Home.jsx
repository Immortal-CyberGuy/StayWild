import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { categories, destinations, locationLabel, photo } from "../data";
import { useStore } from "../store";
import {
  nextDay,
  nightsBetween,
  readPlan,
  todayInIndia,
} from "../utils/stayDates";
import {
  FactFilters,
  matchesFacts,
  filterFields,
} from "../components/StayFacts";
import AvailableDates from "../components/AvailableDates";
import { useNavigate } from "react-router-dom";
import { planQuery } from "../utils/stayDates";
import API from "../api";
import Icon from "../components/Icon";
import PropertyCard from "../components/PropertyCard";

export default function Home() {
  const { properties, demo, loading, offline, refresh, localTrips } =
    useStore();
  const [params, setParams] = useSearchParams();
  const plan = readPlan(params);
  const q = params.get("q") || "",
    category = params.get("category") || "All stays";
  const sort = params.get("sort") || "recommended",
    cap = params.get("maxPrice") || "";
  const { startDate, endDate, guests } = plan;
  const [draft, setDraft] = useState({ q, ...plan });
  const navigate = useNavigate();
  const activeFilters =
    Number(Boolean(cap)) + filterFields.filter(([k]) => params.has(k)).length;
  const [filters, setFilters] = useState(activeFilters > 0);
  const [limit, setLimit] = useState(8);
  const [availability, setAvailability] = useState(null);
  const [retry, setRetry] = useState(0);
  const results = useRef(null);
  const today = todayInIndia();
  const nights = nightsBetween(startDate, endDate);
  const invalidDates =
    Boolean(startDate || endDate) && (!nights || startDate < today);
  const dateKey = startDate + "/" + endDate;
  useEffect(() => {
    setDraft({ q, startDate, endDate, guests });
  }, [q, startDate, endDate, guests]);
  useEffect(() => {
    setLimit(8);
  }, [params]);
  useEffect(() => {
    if (!nights || invalidDates || demo || loading) return;
    const controller = new AbortController();
    API.get("/properties", {
      params: { startDate, endDate },
      signal: controller.signal,
    })
      .then(({ data }) => setAvailability({ key: dateKey, list: data }))
      .catch(() => {
        if (!controller.signal.aborted)
          setAvailability({ key: dateKey, error: true });
      });
    return () => controller.abort();
  }, [
    dateKey,
    nights,
    invalidDates,
    demo,
    loading,
    properties,
    retry,
    startDate,
    endDate,
  ]);
  function update(changes, replace = false) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value == null) next.delete(key);
      else next.set(key, String(value));
    }
    setParams(next, { replace, preventScrollReset: true });
  }
  function search(e) {
    e.preventDefault();
    setAvailability(null);
    setRetry((n) => n + 1);
    update({
      ...draft,
      q: draft.q.trim(),
      guests: draft.guests > 1 ? draft.guests : "",
    });
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }
  const checking =
    !loading &&
    !demo &&
    nights > 0 &&
    !invalidDates &&
    availability?.key !== dateKey;
  const checkFailed =
    !demo && nights > 0 && availability?.key === dateKey && availability.error;
  const source =
    !demo && nights
      ? availability?.key === dateKey
        ? availability.list || []
        : []
      : properties;
  const matchesSearch = (p) =>
    matchesFacts(p, params) &&
    (category === "All stays" || p.propertyType === category) &&
    (!cap || p.pricePerNight <= Number(cap)) &&
    (p.maxGuests || 2) >= guests &&
    (p.title + " " + locationLabel(p.location))
      .toLowerCase()
      .includes(q.trim().toLowerCase());
  const visible = source.filter((p) => {
    const occupied =
      demo &&
      nights &&
      localTrips.some(
        (b) =>
          b.property?._id === p._id &&
          b.status !== "cancelled" &&
          b.startDate < endDate &&
          startDate < b.endDate,
      );
    return !occupied && !invalidDates && matchesSearch(p);
  });
  if (sort === "low") visible.sort((a, b) => a.pricePerNight - b.pricePerNight);
  if (sort === "high")
    visible.sort((a, b) => b.pricePerNight - a.pricePerNight);
  if (sort === "rating")
    visible.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  function reset() {
    setParams({});
    setAvailability(null);
  }
  return (
    <>
      <section className="discovery-hero">
        <img
          src={photo("photo-1470770841072-f978cf4d019e", 2200)}
          alt=""
          fetchpriority="high"
        />
        <div className="hero-copy">
          <h1>
            Find your
            <br />
            <em>quiet place.</em>
          </h1>
          <p>Cabins, coastal homes and countryside retreats across India.</p>
        </div>
      </section>
      <div className="content search-dock">
        <form
          className="trip-search"
          onSubmit={search}
          aria-label="Search stays"
        >
          <label className="where">
            <span>
              <Icon name="pin" size={16} /> Destination
            </span>
            <input
              aria-label="Destination"
              placeholder="Where would you like to go?"
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
            />
          </label>
          <label>
            <span>Check in</span>
            <input
              type="date"
              min={today}
              required={Boolean(draft.endDate)}
              value={draft.startDate}
              onChange={(e) => {
                const d = e.target.value;
                setDraft({
                  ...draft,
                  startDate: d,
                  endDate: d && draft.endDate <= d ? "" : draft.endDate,
                });
              }}
            />
          </label>
          <label>
            <span>Check out</span>
            <input
              type="date"
              min={draft.startDate ? nextDay(draft.startDate) : nextDay(today)}
              required={Boolean(draft.startDate)}
              value={draft.endDate}
              onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
            />
          </label>
          <label>
            <span>Guests</span>
            <select
              aria-label="Guests"
              value={draft.guests}
              onChange={(e) =>
                setDraft({ ...draft, guests: Number(e.target.value) })
              }
            >
              {Array.from({ length: 30 }, (_, i) => (
                <option value={i + 1} key={i}>
                  {i + 1} {i ? "guests" : "guest"}
                </option>
              ))}
            </select>
          </label>
          <button className="button">
            <Icon name="search" size={19} /> Search stays
          </button>
        </form>
      </div>
      <div className="content collection">
        <section
          id="stays"
          ref={results}
          tabIndex="-1"
          aria-labelledby="stays-heading"
        >
          <div className="collection-heading">
            <div>
              <h2 id="stays-heading">
                {q ? "Stays matching “" + q + "”" : "Explore stays"}
              </h2>
              <p>
                {nights && !invalidDates
                  ? nights +
                    " nights · " +
                    guests +
                    (guests === 1 ? " guest" : " guests") +
                    " · Prices in INR"
                  : "Browse by location, stay type or nightly budget."}
              </p>
            </div>
            <button
              className="button outline"
              aria-expanded={filters}
              aria-controls="stay-filters"
              onClick={() => setFilters(!filters)}
            >
              <Icon name="sliders" size={18} /> Filters
              {activeFilters ? " (" + activeFilters + ")" : ""}
            </button>
          </div>
          <div className="type-chips" aria-label="Type of stay">
            {categories.map(([name, icon]) => (
              <button
                key={name}
                aria-pressed={category === name}
                onClick={() =>
                  update({ category: name === "All stays" ? "" : name })
                }
              >
                <Icon name={icon} size={16} />
                {name}
              </button>
            ))}
          </div>
          {filters && (
            <div className="budget-panel" id="stay-filters">
              <label>
                Maximum nightly price (₹)
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="No limit"
                  value={cap}
                  onChange={(e) => update({ maxPrice: e.target.value }, true)}
                />
              </label>
              <FactFilters params={params} update={update} />
              <button className="text-button" onClick={reset}>
                Reset all filters
              </button>
            </div>
          )}
          {offline && (
            <div className="connection-note">
              <span>
                <strong>
                  {demo ? "Sample collection" : "Saved catalogue"}
                </strong>{" "}
                ·{" "}
                {demo
                  ? "Explore sample stays while the live service is unavailable."
                  : "The live service could not refresh these listings."}
              </span>
              <button
                className="text-button"
                disabled={loading}
                onClick={refresh}
              >
                Reconnect
              </button>
            </div>
          )}
          <div className="results-row">
            <p aria-live="polite">
              {loading || checking
                ? "Checking stays…"
                : invalidDates
                  ? "Choose new travel dates"
                  : checkFailed
                    ? "Availability unavailable"
                    : visible.length +
                      " " +
                      (visible.length === 1 ? "stay" : "stays")}
            </p>
            <label>
              Sort by{" "}
              <select
                aria-label="Sort stays"
                value={sort}
                onChange={(e) =>
                  update({
                    sort:
                      e.target.value === "recommended" ? "" : e.target.value,
                  })
                }
              >
                <option value="recommended">Recommended</option>
                <option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option>
                {demo && <option value="rating">Top rated</option>}
              </select>
            </label>
          </div>
          {loading || checking ? (
            <div className="loading-grid" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          ) : checkFailed ? (
            <div className="empty-state">
              <h3>We couldn’t check these dates.</h3>
              <button
                className="button outline"
                onClick={() => {
                  setAvailability(null);
                  setRetry((n) => n + 1);
                }}
              >
                Try availability again
              </button>
            </div>
          ) : visible.length ? (
            <div className="stay-grid">
              {visible.slice(0, limit).map((p) => (
                <PropertyCard key={p._id} property={p} plan={plan} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <Icon name="search" size={30} />
              <h3>
                {invalidDates
                  ? "These dates need updating."
                  : "No stays match this search."}
              </h3>
              <p>Try another destination, date range or budget.</p>
              {nights > 0 &&
                !invalidDates &&
                properties
                  .filter(matchesSearch)
                  .slice(0, 3)
                  .map((p) => (
                    <div className="search-alternative" key={p._id}>
                      <strong>{p.title}</strong>
                      <AvailableDates
                        property={p}
                        plan={plan}
                        demo={demo}
                        trips={localTrips}
                        onPick={(dates) =>
                          navigate(
                            "/properties/" +
                              p._id +
                              planQuery({ ...plan, ...dates }),
                          )
                        }
                      />
                    </div>
                  ))}
              <button className="button outline" onClick={reset}>
                Clear search
              </button>
            </div>
          )}
          {!loading && visible.length > limit && (
            <div className="load-more">
              <button
                className="button outline"
                onClick={() => setLimit((n) => n + 8)}
              >
                Show more stays
              </button>
            </div>
          )}
        </section>
        <section className="destination-section">
          <div className="section-heading">
            <h2>Destination guides</h2>
            <Link className="text-link" to="/destinations">
              All destinations
            </Link>
          </div>
          <div className="destination-grid">
            {destinations.map((d) => (
              <Link
                className="destination-card"
                to={"/destinations/" + d.name.toLowerCase()}
                key={d.name}
              >
                <img src={d.image} alt="" loading="lazy" />
                <div>
                  <h3>{d.name}</h3>
                  <p>{d.tag}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section className="host-banner">
          <div>
            <h2>Share your space.</h2>
            <p>Set your nightly rate, add photos and welcome guests.</p>
            <Link to="/host" className="button white">
              Explore hosting
            </Link>
          </div>
          <img
            src={photo("photo-1449844908441-8829872d2607")}
            alt="Woodland cottage"
            loading="lazy"
          />
        </section>
      </div>
    </>
  );
}
