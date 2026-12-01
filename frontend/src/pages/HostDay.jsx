import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import API from "../api";
import { useStore } from "../store";
import { todayInIndia, displayDate, nextDay } from "../utils/stayDates";
import { errorText, useResource } from "../utils/useResource";
export default function HostDay() {
  const { user } = useStore(),
    [params, setParams] = useSearchParams(),
    today = todayInIndia(),
    date = params.get("date") || today;
  const { data, error, reload } = useResource(
    user?.isHost ? "/bookings/host/day?date=" + encodeURIComponent(date) : null,
    user?.id,
  );
  const [busy, setBusy] = useState(""),
    [notice, setNotice] = useState("");
  function select(d) {
    if (d) {
      setParams({ date: d });
      setNotice("");
    }
  }
  async function mark(item) {
    setBusy(item.id);
    setNotice("");
    try {
      await API.put("/bookings/" + item.id + "/readiness", {
        ready: !item.ready,
        checkInDate: date,
      });
      reload();
      setNotice(
        item.ready ? "Ready status cleared." : "Marked ready for check-in.",
      );
    } catch (e) {
      setNotice(errorText(e));
    } finally {
      setBusy("");
    }
  }
  const prev = data
    ? new Date(Date.parse(data.date) - 86400000).toISOString().slice(0, 10)
    : null;
  return (
    <div className="content page work-page">
      <Link className="text-link" to="/hosting">
        Host dashboard
      </Link>
      <h1>Arrivals and departures</h1>
      {!user?.isHost ? (
        <p>
          Open this board with a host account.{" "}
          {!user && (
            <Link
              className="text-link"
              to={
                "/login?next=" + encodeURIComponent("/hosting/day?date=" + date)
              }
            >
              Sign in
            </Link>
          )}
        </p>
      ) : (
        <>
          <div className="day-picker">
            <label>
              Board date
              <input
                type="date"
                value={date}
                onChange={(e) => select(e.target.value)}
              />
            </label>
            <div className="work-actions">
              <button
                className="text-link"
                disabled={!data}
                onClick={() => select(prev)}
              >
                Previous day
              </button>
              <button className="text-link" onClick={() => select(today)}>
                Today
              </button>
              <button
                className="text-link"
                disabled={!data}
                onClick={() => select(nextDay(date))}
              >
                Next day
              </button>
              <button className="text-link" onClick={reload}>
                Refresh board
              </button>
            </div>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : !data ? (
            <p role="status">Loading reservations…</p>
          ) : (
            <>
              <p className="page-intro">
                {displayDate(data.date)} · {data.arrivals.length} arriving ·{" "}
                {data.departures.length} departing
              </p>
              <div className="day-board">
                {["arrivals", "departures"].map((group) => (
                  <section key={group} className="work-panel">
                    <h2>{group === "arrivals" ? "Arrivals" : "Departures"}</h2>
                    {!data[group].length ? (
                      <p>No {group} scheduled.</p>
                    ) : (
                      <ul className="day-stays">
                        {data[group].map((item) => (
                          <li key={item.id}>
                            <Link
                              className="text-link"
                              to={"/trips/" + item.id}
                            >
                              {item.title}
                            </Link>
                            <p>
                              {item.guestName} · {item.guests}{" "}
                              {item.guests === 1 ? "guest" : "guests"}
                            </p>
                            {group === "arrivals" && (
                              <>
                                <p>
                                  {item.window
                                    ? item.window.from +
                                      "–" +
                                      item.window.until +
                                      " IST"
                                    : "Arrival time pending"}
                                </p>
                                <strong className="ready-state">
                                  {item.ready
                                    ? "Ready for check-in"
                                    : "Preparation pending"}
                                </strong>
                                {date >= today && (
                                  <button
                                    className="button outline"
                                    disabled={Boolean(busy)}
                                    onClick={() => mark(item)}
                                  >
                                    {item.ready
                                      ? "Clear ready status"
                                      : "Mark ready"}
                                  </button>
                                )}
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
          <p role="status">{notice}</p>
        </>
      )}
    </div>
  );
}
