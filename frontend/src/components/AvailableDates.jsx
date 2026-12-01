import React from "react";
import { useResource } from "../utils/useResource";
import { money } from "../data";
import {
  displayDate,
  nightsBetween,
  planQuery,
  todayInIndia,
} from "../utils/stayDates";
export function sampleAvailability(property, plan, trips) {
  const nights = nightsBetween(plan.startDate, plan.endDate);
  const free = (s, e) =>
    plan.guests <= property.maxGuests &&
    !trips.some(
      (b) =>
        b.property?._id === property._id &&
        b.status !== "cancelled" &&
        b.startDate < e &&
        s < b.endDate,
    );
  const alternatives = [],
    totalPrice = nights * property.pricePerNight;
  if (nights && plan.guests <= property.maxGuests)
    for (let i = 1; i <= 90 && alternatives.length < 3; i++) {
      const move = (date) =>
        new Date(Date.parse(date) + i * 86400000).toISOString().slice(0, 10);
      const startDate = move(plan.startDate),
        endDate = move(plan.endDate);
      if (free(startDate, endDate))
        alternatives.push({ startDate, endDate, totalPrice });
    }
  return {
    available: free(plan.startDate, plan.endDate),
    alternatives,
    totalPrice,
  };
}
export default function AvailableDates({
  property,
  plan,
  demo,
  trips,
  onPick,
}) {
  const valid =
    nightsBetween(plan.startDate, plan.endDate) > 0 &&
    plan.startDate >= todayInIndia();
  const { data, error, reload } = useResource(
    valid && !demo
      ? "/properties/" + property._id + "/availability" + planQuery(plan)
      : null,
  );
  if (!valid) return null;
  const info = demo ? sampleAvailability(property, plan, trips) : data;
  if (error)
    return (
      <p role="alert">
        {error}{" "}
        <button type="button" className="text-link" onClick={reload}>
          Retry dates
        </button>
      </p>
    );
  if (!info) return <p role="status">Checking dates…</p>;
  if (info.available) return null;
  return (
    <section className="date-options">
      <h3>These dates are unavailable</h3>
      {info.alternatives.length ? (
        <>
          <p>Next openings for the same length of stay</p>
          {info.alternatives.map((a) => (
            <button
              type="button"
              className="option-row"
              key={a.startDate}
              onClick={() =>
                onPick({ startDate: a.startDate, endDate: a.endDate })
              }
            >
              <span>
                {displayDate(a.startDate)} – {displayDate(a.endDate)}
              </span>
              <strong>{money(a.totalPrice)} total</strong>
            </button>
          ))}
        </>
      ) : (
        <p>No matching opening in the next 90 days.</p>
      )}
    </section>
  );
}
