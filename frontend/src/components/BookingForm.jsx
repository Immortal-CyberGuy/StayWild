import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../store";
import { money } from "../data";
import AvailableDates from "./AvailableDates";
import API from "../api";
import { getToken } from "../utils/auth";
import {
  nextDay,
  nightsBetween,
  planQuery,
  readPlan,
  todayInIndia,
} from "../utils/stayDates";
export default function BookingForm({ property: p, demo }) {
  const [params, setParams] = useSearchParams();
  const { localTrips, setLocalTrips } = useStore();
  const { startDate, endDate, guests } = readPlan(params);
  const capacity = p.maxGuests || 2;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const navigate = useNavigate(),
    today = todayInIndia(),
    nights = nightsBetween(startDate, endDate);
  function change(values) {
    setError("");
    setParams(planQuery({ startDate, endDate, guests, ...values }), {
      replace: true,
      preventScrollReset: true,
    });
  }
  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!nights || startDate < today || guests > capacity) {
      setError("Check your dates and guest count before reserving.");
      return;
    }
    const returnPath =
      "/properties/" + p._id + planQuery({ startDate, endDate, guests });
    const signIn = () =>
      navigate("/login?next=" + encodeURIComponent(returnPath));
    if (!demo && !getToken()) {
      signIn();
      return;
    }
    setBusy(true);
    try {
      if (demo) {
        if (
          localTrips.some(
            (b) =>
              b.property?._id === p._id &&
              b.status !== "cancelled" &&
              startDate < b.endDate &&
              endDate > b.startDate,
          )
        ) {
          setError(
            "Your demo trips already include these dates. Choose different dates.",
          );
          return;
        }
        setLocalTrips((prev) => [
          ...prev,
          {
            _id: crypto.randomUUID(),
            property: p,
            startDate,
            endDate,
            guests,
            totalPrice: nights * p.pricePerNight,
            status: "confirmed",
            demo: true,
          },
        ]);
      } else {
        await API.post("/bookings", {
          propertyId: p._id,
          expectedTotal: nights * p.pricePerNight,
          startDate,
          endDate,
          guests,
        });
      }
      navigate("/trips", {
        state: {
          confirmation: demo
            ? "Demo trip saved on this device."
            : "Reservation confirmed.",
        },
      });
    } catch (err) {
      if (err.response?.status === 401) signIn();
      else
        setError(
          err.response?.data?.message ||
            "We couldn’t confirm this reservation. Check Your trips before trying again.",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="booking-card"
      onSubmit={submit}
      aria-label="Reserve a stay"
    >
      <h2>Reserve your stay</h2>
      <p className="booking-price">
        <strong>{money(p.pricePerNight)}</strong> / night
      </p>
      {demo && (
        <p className="inline-note">
          Demo stay · This trip is saved on this device only.
        </p>
      )}
      <div className="date-inputs">
        <label>
          Check in
          <input
            required
            type="date"
            min={today}
            value={startDate}
            onChange={(e) =>
              change({
                startDate: e.target.value,
                endDate: e.target.value >= endDate ? "" : endDate,
              })
            }
          />
        </label>
        <label>
          Check out
          <input
            required
            type="date"
            min={nextDay(startDate || today)}
            value={endDate}
            onChange={(e) => change({ endDate: e.target.value })}
          />
        </label>
      </div>
      <label>
        Guests
        <select
          aria-label="Guests"
          value={guests}
          onChange={(e) => change({ guests: Number(e.target.value) })}
        >
          {guests > capacity && (
            <option value={guests} disabled>
              {guests} guests · exceeds capacity
            </option>
          )}
          {Array.from({ length: capacity }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1} {i ? "guests" : "guest"}
            </option>
          ))}
        </select>
      </label>
      {nights > 0 && (
        <div className="price-breakdown" aria-live="polite">
          <p>
            <span>
              {money(p.pricePerNight)} × {nights}{" "}
              {nights === 1 ? "night" : "nights"}
            </span>
            <span>{money(nights * p.pricePerNight)}</span>
          </p>
          <p>
            <span>Service fee</span>
            <span>{money(0)}</span>
          </p>
          <hr />
          <p>
            <strong>Total</strong>
            <strong>{money(nights * p.pricePerNight)}</strong>
          </p>
        </div>
      )}
      <AvailableDates
        key={error}
        property={p}
        plan={{ startDate, endDate, guests }}
        demo={demo}
        trips={localTrips}
        onPick={change}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button full" disabled={busy}>
        {busy
          ? "Reserving…"
          : demo
            ? "Plan a demo trip"
            : getToken()
              ? "Reserve this stay"
              : "Sign in to reserve"}
      </button>
      <p className="booking-note">No payment is collected.</p>
    </form>
  );
}
