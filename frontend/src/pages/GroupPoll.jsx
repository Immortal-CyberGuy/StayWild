import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import API from "../api";
import { useStore } from "../store";
import { useResource, errorText } from "../utils/useResource";
import { displayDate, planQuery } from "../utils/stayDates";
import ShareLink from "../components/ShareLink";
export function StartPoll({ ids, plan }) {
  const { user } = useStore(),
    location = useLocation(),
    navigate = useNavigate();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  if (ids.length < 2 || !ids.every((id) => /^[a-f0-9]{24}$/.test(id)))
    return null;
  async function create() {
    setBusy(true);
    setError("");
    try {
      const { data } = await API.post("/polls", { properties: ids, ...plan });
      navigate("/polls/" + data.code);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {user ? (
        <button className="button" disabled={busy} onClick={create}>
          Start a group poll
        </button>
      ) : (
        <Link
          className="button"
          to={
            "/login?next=" +
            encodeURIComponent(location.pathname + location.search)
          }
        >
          Sign in to start a poll
        </Link>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function MyPolls() {
  const { user } = useStore(),
    { data, error, reload } = useResource(
      user ? "/polls/mine" : null,
      user?.id,
    );
  if (!user || (!error && !data?.length)) return null;
  return (
    <section className="work-panel saved-polls">
      <h2>Your group polls</h2>
      {error ? (
        <p role="alert">
          {error}{" "}
          <button className="text-link" onClick={reload}>
            Retry polls
          </button>
        </p>
      ) : (
        <ul className="agenda-list">
          {data.map((p) => (
            <li key={p.code}>
              <Link className="text-link" to={"/polls/" + p.code}>
                {p.titles.join(" or ")}
              </Link>
              <small>{p.closed ? "Closed" : "Voting open"}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export default function GroupPoll() {
  const { code } = useParams(),
    { user } = useStore(),
    url = "/polls/" + encodeURIComponent(code);
  const { data: p, error, reload } = useResource(url, user?.id),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [notice, setNotice] = useState("");
  const open = Boolean(p && !p.closed);
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      if (!document.hidden) reload();
    }, 15000);
    return () => clearInterval(timer);
  }, [open, reload]);
  async function act(action, property) {
    setBusy(true);
    setNotice("");
    try {
      await API.put(url + "/" + action, property ? { property } : {});
      setNotice(action === "close" ? "Voting closed." : "Your vote was saved.");
      setConfirm(false);
      reload();
    } catch (err) {
      setNotice(errorText(err));
      reload();
    } finally {
      setBusy(false);
    }
  }
  if (!p)
    return (
      <div className="content page">
        <h1>Group poll</h1>
        {error ? (
          <p role="alert">
            {error}{" "}
            <button className="text-link" onClick={reload}>
              Try again
            </button>
          </p>
        ) : (
          <p role="status">Loading poll…</p>
        )}
      </div>
    );
  const total = p.choices.reduce((n, c) => n + c.count, 0),
    high = Math.max(...p.choices.map((c) => c.count)),
    leaders = p.choices.filter((c) => c.count === high);
  const dates = p.startDate
    ? displayDate(p.startDate) + " – " + displayDate(p.endDate)
    : "Dates open";
  const query = new URLSearchParams(planQuery(p));
  query.set("stays", p.choices.map((c) => c.property).join(","));
  return (
    <div className="content page work-page">
      <Link to={"/compare?" + query} className="text-link">
        Compare these stays
      </Link>
      <h1>Which stay should we book?</h1>
      <p className="page-intro">
        {dates} · {p.guests} {p.guests === 1 ? "guest" : "guests"}
      </p>
      <section className="work-panel">
        <div className="collection-heading">
          <h2>{p.closed ? "Final results" : "Group votes"}</h2>
          <ShareLink label="Copy poll link" />
        </div>
        <p>
          {total} {total === 1 ? "vote" : "votes"}
          {total > 0 &&
            " · " +
              (leaders.length > 1
                ? "Tied for first"
                : leaders[0].title + (p.closed ? " wins" : " leads"))}
        </p>
        <ul className="poll-results">
          {p.choices.map((c) => (
            <li key={c.property}>
              <div className="poll-result-line">
                <Link
                  className="text-link"
                  to={"/properties/" + c.property + planQuery(p)}
                >
                  {c.title}
                </Link>
                <span>
                  {c.count} {c.count === 1 ? "vote" : "votes"}
                </span>
              </div>
              <div className="vote-meter" aria-hidden="true">
                <i
                  style={{ width: (total ? (100 * c.count) / total : 0) + "%" }}
                />
              </div>
              {user && !p.closed && (
                <button
                  className="button outline"
                  aria-pressed={p.mine === c.property}
                  aria-label={"Vote for " + c.title}
                  disabled={busy || p.mine === c.property}
                  onClick={() => act("vote", c.property)}
                >
                  {p.mine === c.property ? "Your vote" : "Vote for this stay"}
                </button>
              )}
            </li>
          ))}
        </ul>
        {!user && !p.closed && (
          <Link
            className="button"
            to={"/login?next=" + encodeURIComponent(url)}
          >
            Sign in to vote
          </Link>
        )}
        {p.organizer &&
          !p.closed &&
          (confirm ? (
            <div className="work-actions">
              <span>Close voting for everyone?</span>
              <button
                className="button"
                disabled={busy}
                onClick={() => act("close")}
              >
                Confirm close
              </button>
              <button className="text-link" onClick={() => setConfirm(false)}>
                Keep voting open
              </button>
            </div>
          ) : (
            <button className="text-link" onClick={() => setConfirm(true)}>
              Close poll
            </button>
          ))}
        <div className="work-actions">
          <button className="text-link" onClick={reload}>
            Refresh results
          </button>
          <span role="status">{notice}</span>
        </div>
      </section>
    </div>
  );
}
