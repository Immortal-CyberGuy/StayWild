import React, { useEffect, useState } from "react";
import API from "../api";
import { errorText } from "../utils/useResource";
export default function Conversation({ id, role }) {
  const path = "/bookings/" + id + "/messages";
  const [items, setItems] = useState([]),
    [more, setMore] = useState(false),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false);
  function merge(rows) {
    setItems((prev) =>
      [...new Map([...prev, ...rows].map((m) => [m._id, m])).values()].sort(
        (a, b) => a._id.localeCompare(b._id),
      ),
    );
  }
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false,
      first = true;
    async function poll() {
      if (fetching) return;
      fetching = true;
      try {
        const { data } = await API.get(path, { signal: controller.signal });
        if (!controller.signal.aborted) {
          merge(data.messages);
          if (first) {
            setMore(data.more);
            first = false;
          }
          setReady(true);
          setError("");
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(errorText(err));
      } finally {
        fetching = false;
      }
    }
    poll();
    const timer = setInterval(poll, 5000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [path]);
  async function older() {
    setBusy(true);
    try {
      const { data } = await API.get(path, {
        params: { before: items[0]._id },
      });
      merge(data.messages);
      setMore(data.more);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function send(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setBusy(true);
    try {
      const { data } = await API.post(path, { text: draft.trim() });
      merge([data]);
      setDraft("");
      setError("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="work-panel">
      <h2>Reservation messages</h2>
      {more && (
        <button className="text-link" disabled={busy} onClick={older}>
          Load earlier messages
        </button>
      )}
      {ready && !items.length && (
        <p>
          Start a conversation with your {role === "guest" ? "host" : "guest"}.
        </p>
      )}
      <ol className="thread">
        {items.map((m) => (
          <li
            className={m.author.toLowerCase() === role ? "mine" : ""}
            key={m._id}
          >
            <strong>{m.author}</strong>{" "}
            <small>{new Date(m.createdAt).toLocaleString()}</small>
            <p>{m.text}</p>
          </li>
        ))}
      </ol>
      <form className="workspace-form" onSubmit={send}>
        <label>
          Your message
          <textarea
            maxLength="2000"
            rows="3"
            required
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button className="button outline" disabled={busy || !draft.trim()}>
          Send message
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
