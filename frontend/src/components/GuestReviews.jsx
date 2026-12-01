import React from "react";
import { useResource } from "../utils/useResource";
import { displayDate } from "../utils/stayDates";
export default function GuestReviews({ id }) {
  const { data, error, reload } = useResource("/properties/" + id + "/reviews");
  return (
    <section>
      <h2>Guest reviews</h2>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="text-link" onClick={reload}>
            Retry reviews
          </button>
        </p>
      ) : !data ? (
        <p>Loading reviews…</p>
      ) : data.count ? (
        <>
          <p>
            <strong>{data.average.toFixed(1)} / 5</strong> · {data.count}{" "}
            verified {data.count === 1 ? "stay" : "stays"}
          </p>
          {data.reviews.map((r, i) => (
            <article className="guest-review" key={i}>
              <strong>
                {r.name} · {r.rating}/5
              </strong>
              <small>{displayDate(r.createdAt)}</small>
              <p>{r.text}</p>
            </article>
          ))}
        </>
      ) : (
        <p>No guest has reviewed a completed stay here yet.</p>
      )}
    </section>
  );
}
