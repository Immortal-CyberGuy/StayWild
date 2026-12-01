import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useStore, readLocal } from "../store";
import { stays, destinations, photo, locationLabel, money } from "../data";
import PropertyCard from "../components/PropertyCard";
import { MyPolls } from "./GroupPoll";
import { ShortlistPicker } from "./Compare";
import API from "../api";
import Icon from "../components/Icon";
export function Wishlist() {
  const { properties, saved, toggleSave, loading } = useStore();
  const known = new Map([...stays, ...properties].map((p) => [p._id, p]));
  const missing = saved.filter((id) => !known.has(id));
  const missingKey = JSON.stringify(missing);
  const [fetched, setFetched] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const ids = JSON.parse(missingKey);
    if (loading || !ids.length) return;
    setFetched({});
    Promise.all(
      ids.map(async (id) => {
        try {
          const { data } = await API.get(
            "/properties/" + encodeURIComponent(id),
            { signal: controller.signal },
          );
          return [id, { stay: data }];
        } catch (err) {
          return [id, { missing: [400, 404].includes(err.response?.status) }];
        }
      }),
    ).then((entries) => {
      if (!controller.signal.aborted) setFetched(Object.fromEntries(entries));
    });
    return () => controller.abort();
  }, [missingKey, loading, attempt]);
  const list = saved
    .map((id) => known.get(id) || fetched[id]?.stay)
    .filter(Boolean);
  const unresolved = missing.filter((id) => !fetched[id]?.stay);
  return (
    <div className="content page">
      <h1>Your wishlist</h1>
      <p className="page-intro">Stays saved on this device.</p>
      <ShortlistPicker list={list} />
      <MyPolls />
      {list.length > 0 && (
        <div className="stay-grid">
          {list.map((p) => (
            <PropertyCard key={p._id} property={p} />
          ))}
        </div>
      )}
      {!saved.length && (
        <div className="empty-state">
          <Icon name="heart" size={34} />
          <h2>No saved stays yet</h2>
          <p>Use the heart on a stay to save it here.</p>
          <Link to="/" className="button">
            Explore stays
          </Link>
        </div>
      )}
      {unresolved.map((id) => (
        <div key={id} className="connection-note">
          {loading || !fetched[id]
            ? "Loading saved stay…"
            : fetched[id].missing
              ? "This saved listing is no longer available."
              : "A saved stay could not be loaded."}
          {fetched[id] && (
            <div>
              {!fetched[id].missing && (
                <button
                  className="text-button"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Retry
                </button>
              )}{" "}
              <button className="text-button" onClick={() => toggleSave(id)}>
                Remove from wishlist
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
export function Destinations() {
  return (
    <div className="content page">
      <h1>Destination guides</h1>
      <p className="page-intro">
        Local tips and places to stay in four Indian destinations.
      </p>
      <div className="destination-grid large">
        {destinations.map((d) => (
          <Link
            className="destination-card"
            to={`/destinations/${d.name.toLowerCase()}`}
            key={d.name}
          >
            <img src={d.image} alt={d.name} />
            <div>
              <h2>{d.name}</h2>
              <p>{d.tag}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
const guideCopy = {
  Manali: [
    "Walk beneath the deodar trees, follow a mountain trail, and warm your hands around a cup of chai. This Himalayan town rewards anyone willing to take things a little slower.",
    "Layer up for cool evenings. Plan mountain walks for the morning and leave room for changing weather.",
    "Forest walks · Local cafés · Mountain views",
  ],
  Goa: [
    "Beyond the busy beaches, Goa has a quieter rhythm. Wander through colourful villages, find a little café, and end the day with your feet in the sand.",
    "Choose the coast for beach days or head inland for village life. Respect swimming advisories and check seasonal conditions.",
    "Beach walks · Village markets · Goan cuisine",
  ],
  Coorg: [
    "Coffee country is an invitation to exhale. Think misty mornings, green hills, and long conversations on a shaded veranda.",
    "Bring comfortable shoes and a rain layer. Ask your host about estate walks and local produce.",
    "Coffee estates · Forest trails · Slow mornings",
  ],
  Jaipur: [
    "Pink walls, intricate courtyards, and a creative spirit. Jaipur is a city to explore one neighbourhood, one craft workshop, and one good meal at a time.",
    "Start early for cooler sightseeing. Leave an afternoon for local artisans and the old city.",
    "Heritage walks · Handcrafted textiles · Courtyard cafés",
  ],
};
export function DestinationGuide() {
  const { name } = useParams();
  const d = destinations.find(
    (x) => x.name.toLowerCase() === name?.toLowerCase(),
  );
  const { properties } = useStore();
  if (!d) return <NotFound />;
  const copy = guideCopy[d.name];
  const list = properties.filter((p) =>
    locationLabel(p.location).toLowerCase().includes(d.name.toLowerCase()),
  );
  return (
    <div className="content page">
      <Link className="text-link" to="/destinations">
        All destinations
      </Link>
      <div
        className="editorial-hero"
        style={{
          backgroundImage: `linear-gradient(0deg,#102f31bb,transparent),url(${d.image})`,
        }}
      >
        <span className="eyebrow light">THE STAYWILD GUIDE</span>
        <h1>{d.name}</h1>
        <p>{d.tag}</p>
      </div>
      <div className="guide-copy">
        <h2>Find your own rhythm.</h2>
        <p>{copy[0]}</p>
        <h3>Good to know</h3>
        <p>{copy[1]}</p>
        <p className="eyebrow">{copy[2]}</p>
      </div>
      <h2>Make yourself at home in {d.name}.</h2>
      {list.length ? (
        <div className="stay-grid">
          {list.map((p) => (
            <PropertyCard property={p} key={p._id} />
          ))}
        </div>
      ) : (
        <p>
          New stays are on the way. <Link to="/">Explore our collection</Link>
        </p>
      )}
    </div>
  );
}
const articles = [
  {
    slug: "the-art-of-doing-less",
    title: "The art of doing a little less.",
    tag: "SLOW TRAVEL",
    image: photo("photo-1470770841072-f978cf4d019e"),
    intro: "An unplanned afternoon might be the best part of your next trip.",
    sections: [
      [
        "Leave space in the itinerary",
        "Pick one thing you really want to do each day, then leave the rest open. A quiet breakfast, a conversation with your host, or a path you didn’t plan to take can become the memory you bring home.",
      ],
      [
        "Stay a little longer",
        "When you have the flexibility, spend an extra night in one place. You start noticing the morning light, the neighbourhood bakery, and the feeling of a place beyond its landmarks.",
      ],
      [
        "Make room for ordinary moments",
        "Read a few pages. Cook with something from the local market. Watch the weather roll in. Time away does not need to be filled to be well spent.",
      ],
    ],
  },
  {
    slug: "a-cabin-kind-of-weekend",
    title: "A cabin kind of weekend.",
    tag: "FIELD NOTES",
    image: photo("photo-1449158743715-0a90ebb6d2d8"),
    intro: "Fresh air, warm layers, and a place to put your phone down.",
    sections: [
      [
        "Pack for comfort",
        "A good book, warm socks, a reusable water bottle, and shoes that can get muddy are a very good start. Check the weather and ask your host what the cabin provides.",
      ],
      [
        "Follow the local rhythm",
        "Ask about a nearby walking route and a favourite place to eat. Choose a short trail, start early, and let someone know your plans before heading somewhere remote.",
      ],
      [
        "Leave it lovely",
        "Take your rubbish home, stay on marked paths, and respect local wildlife. A small footprint helps keep these places special.",
      ],
    ],
  },
  {
    slug: "a-better-kind-of-guest",
    title: "A better kind of guest.",
    tag: "TRAVEL THOUGHTFULLY",
    image: photo("photo-1441974231531-c6227db76b6e"),
    intro: "Little choices that make a difference to the places we visit.",
    sections: [
      [
        "Buy something local",
        "A market breakfast, a handmade gift, or a meal at a family-run café puts more of your trip into the local community. Ask questions and enjoy getting to know the people behind the place.",
      ],
      [
        "Respect someone else’s home",
        "Read the house rules, keep noise down, and communicate your arrival time. Kindness goes a long way, especially when plans change.",
      ],
      [
        "Take the slower route",
        "Walk when it makes sense. Carry a reusable bottle. Use only what you need. Thoughtful travel is built from small, practical choices.",
      ],
    ],
  },
];
export function Journal() {
  return (
    <div className="content page">
      <span className="eyebrow">STORIES FOR THE WANDERING MIND</span>
      <h1>The journal.</h1>
      <p className="page-intro">
        A little inspiration for a more thoughtful way to get away.
      </p>
      <div className="journal-grid">
        {articles.map((a) => (
          <Link className="journal-card" to={`/journal/${a.slug}`} key={a.slug}>
            <img src={a.image} alt={a.title} />
            <span className="eyebrow">{a.tag} · 3 MIN READ</span>
            <h2>{a.title}</h2>
            <p>{a.intro}</p>
            <span className="text-link">Read the story</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
export function Article() {
  const { slug } = useParams();
  const a = articles.find((x) => x.slug === slug);
  if (!a) return <NotFound />;
  return (
    <article className="content page">
      <Link to="/journal" className="text-link">
        The journal
      </Link>
      <div className="article-header">
        <span className="eyebrow">{a.tag}</span>
        <h1>{a.title}</h1>
        <p>{a.intro}</p>
      </div>
      <img className="article-cover" src={a.image} alt={a.title} />
      <div className="guide-copy">
        {a.sections.map(([title, body]) => (
          <section key={title}>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
        <Link className="button" to="/">
          Find your own escape
        </Link>
      </div>
    </article>
  );
}
export function Host() {
  const [nights, setNights] = useState(12),
    [price, setPrice] = useState(4000);
  return (
    <div className="content page">
      <div className="host-page-hero">
        <div>
          <span className="eyebrow">GOOD PLACES DESERVE TO BE SHARED</span>
          <h1>
            Open your doors.
            <br />
            <em>Make their day.</em>
          </h1>
          <p className="page-intro">
            A cabin, a cottage, or a place with a story. Turn your space into
            someone’s favourite escape.
          </p>
          <Link className="button" to="/create-property">
            List your space
          </Link>
        </div>
        <img
          src={photo("photo-1449844908441-8829872d2607")}
          alt="A charming home ready to welcome guests"
        />
      </div>
      <div className="feature-grid">
        {[
          [
            "cabin",
            "Your place, your way",
            "Set your nightly price, guest capacity, and the little details that make your space special.",
          ],
          [
            "user",
            "Welcome good people",
            "Help travellers discover a different side of your corner of the world.",
          ],
          [
            "shield",
            "Clear from the start",
            "Guests see the nightly rate and total before making a reservation.",
          ],
        ].map(([icon, title, body]) => (
          <div className="feature-box" key={title}>
            <Icon name={icon} size={30} />
            <h2>{title}</h2>
            <p>{body}</p>
          </div>
        ))}
      </div>
      <section className="calculator">
        <div>
          <span className="eyebrow">EXPLORE THE POSSIBILITIES</span>
          <h2>A little room for more.</h2>
          <p>A simple estimate to help you start thinking.</p>
        </div>
        <div>
          <label>
            Nightly rate: {money(price)}
            <input
              type="range"
              min="1000"
              max="15000"
              step="500"
              value={price}
              onChange={(e) => setPrice(+e.target.value)}
            />
          </label>
          <label>
            Nights hosted per month: {nights}
            <input
              type="range"
              min="1"
              max="30"
              value={nights}
              onChange={(e) => setNights(+e.target.value)}
            />
          </label>
          <strong className="earnings">
            {money(nights * price)} <small>/ month</small>
          </strong>
          <p className="muted">
            Illustrative gross estimate before taxes and expenses. Occupancy and
            earnings are not guaranteed.
          </p>
        </div>
      </section>
    </div>
  );
}
const faqs = [
  [
    "How do I book a stay?",
    "Choose a stay, enter your check-in and check-out dates, and review the total. Sign in to reserve a live listing. In sample mode you can plan a demo trip without an account; no real booking or payment is made.",
  ],
  [
    "Are sample stays real reservations?",
    "No. The sample collection demonstrates the experience when the API is unavailable. Sample trips and wishlists are stored only in your browser and can be removed by clearing site data.",
  ],
  [
    "How can I cancel a trip?",
    "Open Your trips from the account menu and choose Cancel trip. Reservations can be cancelled here before the start of check-in day, India time. Contact your host about any separate payment or refund arrangements; this app does not process refunds.",
  ],
  [
    "How do wishlists work?",
    "Tap the heart on a property card or stay page. Open Your wishlist to see your saved places. Choose up to three saved stays to compare them, then copy the shortlist link to share your dates and selections.",
  ],
  [
    "How do I become a host?",
    "Create an account with the host option enabled, then use List your space. Add a title, location, nightly rate, amenities, guest limit, and photos. Listing uploads require a connected database and Cloudinary configuration.",
  ],
  [
    "What is included in the total?",
    "The booking total is the nightly rate multiplied by the number of nights. This version does not add a service fee or collect payments.",
  ],
  [
    "Why can’t I log in?",
    "Account features require the backend and MongoDB to be running. Check your email and password, and check your local server setup if the connection fails.",
  ],
];
export function Help() {
  const [q, setQ] = useState("");
  return (
    <div className="content page narrow">
      <h1>Help centre</h1>
      <p className="page-intro">
        Search answers about reservations, hosting and saved stays.
      </p>
      <div className="help-search">
        <Icon name="search" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="Search help articles"
          placeholder="Search booking, hosting, wishlists…"
        />
      </div>
      <div className="faq-list">
        {faqs
          .filter((f) => f.join(" ").toLowerCase().includes(q.toLowerCase()))
          .map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
      </div>
      {!faqs.some((f) =>
        f.join(" ").toLowerCase().includes(q.toLowerCase()),
      ) && <p>No answers found. Try a broader search.</p>}
    </div>
  );
}
export function About() {
  return (
    <div className="content page">
      <div className="article-header">
        <span className="eyebrow">THE STAYWILD WAY</span>
        <h1>
          A little less ordinary.
          <br />
          <em>A little more belonging.</em>
        </h1>
        <p>
          We believe the best journeys bring you a little closer — to a place,
          to its people, and to yourself.
        </p>
      </div>
      <img
        className="article-cover"
        src={photo("photo-1441974231531-c6227db76b6e", 1800)}
        alt="Sunlight filtering through a green forest"
      />
      <div className="guide-copy">
        <h2>Somewhere that feels like something.</h2>
        <p>
          Staywild is a place to discover thoughtful stays and a slower way of
          travelling. We’re drawn to homes with character, hosts with local
          stories, and places that invite you to pause.
        </p>
        <p>
          This project is an independent travel booking application. Its sample
          collection lets you explore the experience before connecting the
          booking API.
        </p>
        <Link className="button" to="/">
          Find your somewhere
        </Link>
      </div>
    </div>
  );
}
export function Account() {
  const { user } = useStore();
  const [preferences, setPreferences] = useState(() =>
    readLocal("staywild:preferences", {
      name: user?.name || "",
      style: "Cabins",
      updates: false,
    }),
  );
  const { notify } = useStore();
  return (
    <div className="content page narrow">
      <h1>Your account</h1>
      <p className="page-intro">
        {user
          ? `Welcome back, ${user.name}.`
          : "Save your travel preferences on this device."}
      </p>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            localStorage.setItem(
              "staywild:preferences",
              JSON.stringify(preferences),
            );
            notify("Travel preferences saved on this device.");
          } catch {
            notify("This browser couldn’t save your preferences.");
          }
        }}
      >
        <h2>Travel preferences</h2>
        <label>
          Preferred name
          <input
            value={preferences.name}
            onChange={(e) =>
              setPreferences({ ...preferences, name: e.target.value })
            }
            maxLength="80"
          />
        </label>
        <label>
          Your kind of escape
          <select
            value={preferences.style}
            onChange={(e) =>
              setPreferences({ ...preferences, style: e.target.value })
            }
          >
            {[
              "Cabins",
              "Beachfront",
              "Countryside",
              "Design stays",
              "Mountain views",
              "Unique spaces",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="button">Save preferences</button>
      </form>
      <div className="account-links">
        <Link to="/dashboard">
          <Icon name="bag" /> Your trips
        </Link>
        <Link to="/wishlists">
          <Icon name="heart" /> Saved stays
        </Link>
        <Link to={user?.isHost ? "/hosting" : "/host"}>
          <Icon name="cabin" /> Hosting
        </Link>
      </div>
      {!user && (
        <p>
          <Link className="text-link" to="/login">
            Log in
          </Link>{" "}
          or{" "}
          <Link className="text-link" to="/register">
            create an account
          </Link>{" "}
          to make live reservations.
        </p>
      )}
    </div>
  );
}
export function Legal({ terms = false }) {
  return (
    <div className="content page narrow">
      <span className="eyebrow">THE DETAILS</span>
      <h1>{terms ? "Terms of use" : "Your privacy matters."}</h1>
      <div className="guide-copy">
        {terms ? (
          <>
            <h2>Using this application</h2>
            <p>
              Staywild is a demonstration travel application. Sample stays,
              ratings, review counts, and trips are illustrative. They do not
              establish a reservation with a real accommodation provider.
            </p>
            <h2>Live listings</h2>
            <p>
              When connected to the backend, accounts and bookings are stored in
              the configured database. Hosts are responsible for accurate
              listing information. Confirm house rules and arrangements directly
              before travelling.
            </p>
            <h2>Payments and cancellations</h2>
            <p>
              The frontend does not collect payment or issue refunds. Cancelling
              a booking changes its status in the application. Any external
              payment arrangements must be handled separately.
            </p>
          </>
        ) : (
          <>
            <h2>Data on your device</h2>
            <p>
              Wishlists, travel preferences, and demo trips are stored in your
              browser’s local storage. Signing in also stores an authentication
              token and basic account information. You can remove this data
              through your browser settings.
            </p>
            <h2>Account and booking information</h2>
            <p>
              If you register or book through the live API, your account
              details, password hash, and reservations are stored in the
              configured MongoDB database. Uploaded listing images are sent to
              the configured Cloudinary account.
            </p>
            <h2>Trip details and sharing</h2>
            <p>
              Reservation messages are visible to the guest and host. Reviews
              appear publicly with the guest’s first name. A shared shortlist
              link includes the selected listings, dates and party size. An
              arrival guide you download stays on your device. When reservation
              email is enabled, the mail provider receives the recipient address
              and reservation details.
            </p>
            <p>
              Anyone with a group poll link can view its choices and vote
              totals. The app keeps each account’s vote private. The guest and
              host can see the expected arrival window and check-in readiness
              for their reservation.
            </p>
            <h2>External images</h2>
            <p>
              Sample and editorial photographs are served with the app. Live
              listing photos load from the configured image service.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
export function NotFound() {
  return (
    <div className="empty-state page">
      <Icon name="mountain" size={48} />
      <span className="eyebrow">A LITTLE OFF THE BEATEN PATH · 404</span>
      <h1>Let’s find your way back.</h1>
      <p>This page isn’t here, but your next adventure might be.</p>
      <Link className="button" to="/">
        Back to discover
      </Link>
    </div>
  );
}
