import React from "react";
import { Link } from "react-router-dom";
import { useStore } from "../store";
import { money, locationLabel } from "../data";
import { nightsBetween, planQuery } from "../utils/stayDates";
import Icon from "./Icon";
export default function PropertyCard({ property: p, plan = {} }) {
  const { saved, toggleSave } = useStore();
  const selected = saved.includes(p._id);
  const nights = nightsBetween(plan.startDate, plan.endDate);
  const url = "/properties/" + p._id + planQuery(plan);
  return (
    <article className="stay-card">
      <div className="stay-photo">
        <Link to={url} aria-label={"View " + p.title}>
          <img
            src={p.images?.[0]?.url || "/stay-placeholder.svg"}
            alt=""
            loading="lazy"
          />
        </Link>
        <button
          className={"save-button" + (selected ? " saved" : "")}
          aria-label={(selected ? "Remove " : "Save ") + p.title}
          aria-pressed={selected}
          onClick={() => toggleSave(p._id)}
        >
          <Icon name="heart" size={20} />
        </button>
      </div>
      <Link to={url} className="stay-info">
        <div className="stay-location">
          {locationLabel(p.location)}
          {p.rating && (
            <span className="rating" aria-label={"Sample rating " + p.rating}>
              <Icon name="star" size={13} />
              {p.rating}
            </span>
          )}
        </div>
        <h3>{p.title}</h3>
        <p>
          {p.propertyType || "Entire home"} · Up to {p.maxGuests || 2} guests
        </p>
        <div className="stay-price">
          <strong>{money(p.pricePerNight * (nights || 1))}</strong>{" "}
          <span>
            {nights
              ? "total · " + nights + (nights === 1 ? " night" : " nights")
              : "/ night"}
          </span>
        </div>
        {nights > 0 && <small>{money(p.pricePerNight)} per night</small>}
      </Link>
    </article>
  );
}
