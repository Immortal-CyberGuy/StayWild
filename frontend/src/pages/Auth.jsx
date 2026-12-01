import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { saveSession } from "../utils/auth";
import API from "../api";
import { photo } from "../data";
export default function Auth({ register = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const form = Object.fromEntries(new FormData(e.target));
    try {
      const { data } = await API.post(
        register ? "/auth/register" : "/auth/login",
        { ...form, isHost: form.isHost === "on" },
      );
      saveSession(data);
      const next = params.get("next");
      navigate(
        next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\")
          ? next
          : "/account",
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "We couldn’t connect. Check that the API is running and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout content page">
      <div
        className="auth-image"
        style={{
          backgroundImage: `linear-gradient(0deg,#102f31aa,transparent),url(${photo("photo-1470770841072-f978cf4d019e")})`,
        }}
      ></div>
      <div className="auth-form">
        <h1>{register ? "Create an account" : "Welcome back"}</h1>
        <p>
          {register
            ? "Create an account and find your somewhere."
            : "Log in to pick up where you left off."}
        </p>
        <form onSubmit={submit}>
          {register && (
            <label>
              Your name
              <input name="name" required autoComplete="name" maxLength="80" />
            </label>
          )}
          <label>
            Email address
            <input name="email" required type="email" autoComplete="email" />
          </label>
          <label>
            Password
            <input
              name="password"
              required
              type="password"
              maxLength={72}
              minLength={register ? 8 : 1}
              autoComplete={register ? "new-password" : "current-password"}
            />
          </label>
          {register && (
            <label className="checkbox">
              <input type="checkbox" name="isHost" /> I’d also like to host
              guests
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button className="button full" disabled={busy}>
            {busy ? "One moment…" : register ? "Create account" : "Log in"}
          </button>
        </form>
        <p>
          {register ? "Already one of us?" : "New around here?"}{" "}
          <Link
            className="text-link"
            to={
              (register ? "/login" : "/register") +
              (params.get("next")
                ? "?next=" + encodeURIComponent(params.get("next"))
                : "")
            }
          >
            {register ? "Log in" : "Create an account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
