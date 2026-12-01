import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Icon from "./Icon";
import { useStore } from "../store";
import { logout } from "../utils/auth";
export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useStore();
  const logged = Boolean(user),
    menu = useRef(null),
    trigger = useRef(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!menu.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Link to="/" className="brand" aria-label="Staywild home">
          <span className="brand-symbol">
            <Icon name="mountain" size={29} />
          </span>
          staywild<span className="brand-dot">.</span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/" end>
            Discover
          </NavLink>
          <NavLink to="/destinations">Destinations</NavLink>
          <NavLink to="/journal">The journal</NavLink>
        </nav>
        <div className="nav-actions">
          <Link className="host-link" to={user?.isHost ? "/hosting" : "/host"}>
            {user?.isHost ? "Host dashboard" : "Become a host"}
          </Link>
          <Link className="nav-heart" to="/wishlists" aria-label="Wishlist">
            <Icon name="heart" />
          </Link>
          <div className="menu-container" ref={menu}>
            <button
              className="account-menu"
              ref={trigger}
              aria-controls={open ? "account-options" : undefined}
              aria-expanded={open}
              aria-label="Open account menu"
              onClick={() => setOpen(!open)}
            >
              <Icon name="menu" size={19} />
              <span className="avatar">
                <Icon name="user" size={19} />
              </span>
            </button>
            {open && (
              <div
                id="account-options"
                className="dropdown"
                onClick={() => setOpen(false)}
              >
                <Link to="/dashboard">My trips</Link>
                <Link to="/wishlists">Wishlists</Link>
                <Link to="/account">Account</Link>
                {user?.isHost && <Link to="/hosting">Host dashboard</Link>}
                <Link to="/help">Help centre</Link>
                {logged ? (
                  <button
                    onClick={() => {
                      logout();
                      navigate("/login");
                    }}
                  >
                    Log out
                  </button>
                ) : (
                  <>
                    <Link to="/login">Log in</Link>
                    <Link to="/register">Create account</Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
