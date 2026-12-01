import React, { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import { locationLabel, stays } from "../data";
import { planQuery, readPlan } from "../utils/stayDates";
import API from "../api";
import { StayFacts } from "../components/StayFacts";
import GuestReviews from "../components/GuestReviews";
import BookingForm from "../components/BookingForm";
import Icon from "../components/Icon";
function Gallery({ property: p }) {
  const [index, setIndex] = useState(0);
  const images = p.images?.length
    ? p.images
    : [{ url: "/stay-placeholder.svg" }];
  return (
    <section className="photo-viewer" aria-label="Stay photos">
      <img
        className="gallery-main"
        src={images[index].url}
        alt={p.title + ", photo " + (index + 1) + " of " + images.length}
      />
      {images.length > 1 && (
        <div className="photo-picker" aria-label="Select a photo">
          {images.map((image, i) => (
            <button
              key={i}
              type="button"
              aria-label={"Show photo " + (i + 1) + " of " + images.length}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              <img src={image.url} alt="" />
            </button>
          ))}
          <span aria-live="polite">
            {index + 1} / {images.length}
          </span>
        </div>
      )}
    </section>
  );
}
export default function PropertyDetail() {
  const { id } = useParams(),
    [params] = useSearchParams();
  const { properties, saved, toggleSave } = useStore();
  const sample = stays.find((stay) => stay._id === id);
  const cached = sample || properties.find((p) => p._id === id);
  const [response, setResponse] = useState(null),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (cached) return;
    const controller = new AbortController();
    API.get("/properties/" + encodeURIComponent(id), {
      signal: controller.signal,
    })
      .then(({ data }) => setResponse({ id, property: data }))
      .catch((err) => {
        if (!controller.signal.aborted)
          setResponse({
            id,
            missing: [400, 404].includes(err.response?.status),
            error: true,
          });
      });
    return () => controller.abort();
  }, [id, cached, attempt]);
  const result = response?.id === id ? response : null;
  const p = cached || result?.property;
  if (!p && result?.error)
    return (
      <div className="empty-state page">
        <h1>
          {result.missing
            ? "Stay no longer available"
            : "We couldn’t load this stay"}
        </h1>
        {!result.missing && (
          <button
            className="button"
            onClick={() => {
              setResponse(null);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        )}
        <Link to="/" className="text-link">
          Explore stays
        </Link>
      </div>
    );
  if (!p)
    return (
      <div className="empty-state page" role="status">
        Loading your stay…
      </div>
    );
  return (
    <div className="content page detail-page">
      <Link className="text-link" to={"/" + planQuery(readPlan(params))}>
        Explore stays
      </Link>
      <div className="detail-heading">
        <div>
          <p className="place-label">
            <Icon name="pin" size={16} />
            {locationLabel(p.location)}
          </p>
          <h1>{p.title}</h1>
          <p>
            {p.propertyType || "Entire home"} · Up to {p.maxGuests || 2} guests
            {sample && p.rating ? " · ★ " + p.rating + " sample rating" : ""}
          </p>
        </div>
        <button
          className="button outline"
          aria-pressed={saved.includes(id)}
          onClick={() => toggleSave(id)}
        >
          <Icon name="heart" />
          {saved.includes(id) ? "Saved" : "Save stay"}
        </button>
      </div>
      <Gallery property={p} key={id} />
      <div className="detail-layout">
        <div>
          <h2>About this stay</h2>
          <p className="muted">Hosted by {p.host?.name || "a local host"}</p>
          {p.description && <p className="body-copy">{p.description}</p>}
          {p.amenities?.length > 0 && (
            <>
              <hr />
              <h2>Amenities</h2>
              <div className="amenity-grid">
                {p.amenities.map((a, i) => (
                  <span key={i}>
                    <Icon name="check" size={18} />
                    {a}
                  </span>
                ))}
              </div>
            </>
          )}
          <hr />
          <h2>Practical details</h2>
          <StayFacts property={p} />
          <hr />
          {!sample && (
            <>
              <GuestReviews id={id} />
              <hr />
            </>
          )}
          <h2>Cancellation</h2>
          <p className="body-copy">
            Cancel from Your trips before the start of your check-in day, India
            time.
          </p>
        </div>
        <aside>
          <BookingForm key={id} property={p} demo={Boolean(sample)} />
        </aside>
      </div>
    </div>
  );
}
