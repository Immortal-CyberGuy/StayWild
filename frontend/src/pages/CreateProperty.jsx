import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import { useStore } from "../store";
export default function CreateProperty() {
  const navigate = useNavigate();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const { user, published } = useStore();
  if (!user)
    return (
      <div className="empty-state page">
        <h1>Every great stay starts with a host.</h1>
        <p>Create a host account to list your space.</p>
        <Link className="button" to="/register?next=%2Fcreate-property">
          Get started
        </Link>
        <Link className="text-link" to="/login?next=%2Fcreate-property">
          Already hosting? Log in
        </Link>
      </div>
    );
  if (!user?.isHost)
    return (
      <div className="empty-state page">
        <h1>A host account is needed.</h1>
        <p>
          Use an account registered with the host option to publish a listing.
        </p>
        <Link to="/host" className="button">
          About hosting
        </Link>
      </div>
    );
  async function submit(e) {
    e.preventDefault();
    setError("");
    const form = new FormData(e.target);
    if (form.getAll("images").filter((f) => f.size).length > 6) {
      setError("Choose up to 6 images.");
      return;
    }
    const photos = form.getAll("images").filter((file) => file.size);
    if (
      photos.some(
        (file) =>
          file.size > 5 * 1024 * 1024 ||
          !["image/jpeg", "image/png", "image/webp"].includes(file.type),
      )
    ) {
      setError("Choose JPEG, PNG or WebP photos up to 5 MiB each.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await API.post("/properties", form, { timeout: 120000 });
      published({
        ...data,
        host: { _id: user.id || user._id, name: user.name },
      });
      navigate(`/properties/${data._id}`);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to publish. Check the API and image storage configuration.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="content page narrow">
      <Link to="/hosting" className="text-link">
        Host dashboard
      </Link>
      <h1>Publish a stay</h1>
      <p className="page-intro">
        Add the details guests need to choose your stay.
      </p>
      <form className="panel" onSubmit={submit}>
        <label>
          Stay name
          <input
            name="title"
            required
            maxLength="120"
            placeholder="A name with a little character"
          />
        </label>
        <div className="form-grid">
          <label>
            City
            <input name="city" required maxLength="100" />
          </label>
          <label>
            Country
            <input
              name="country"
              required
              defaultValue="India"
              maxLength="100"
            />
          </label>
        </div>
        <label>
          Address
          <input name="address" required maxLength="250" />
        </label>
        <label>
          What makes it special?
          <textarea name="description" required rows="5" maxLength="5000" />
        </label>
        <div className="form-grid">
          <label>
            Price per night (₹)
            <input
              type="number"
              name="pricePerNight"
              required
              min="1"
              step="1"
            />
          </label>
          <label>
            Maximum guests
            <input
              type="number"
              name="maxGuests"
              min="1"
              max="30"
              defaultValue="2"
              required
            />
          </label>
        </div>
        <label>
          Type of stay
          <select name="propertyType">
            {[
              "Cabins",
              "Beachfront",
              "Countryside",
              "Design stays",
              "Mountain views",
              "Unique spaces",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Amenities
          <input name="amenities" placeholder="WiFi, Kitchen, Free parking" />
        </label>
        <label>
          Photos (1–6 JPEG, PNG or WebP images, up to 5 MiB each)
          <input
            name="images"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={busy}>
          {busy ? "Publishing your space…" : "Publish listing"}
        </button>
      </form>
    </div>
  );
}
