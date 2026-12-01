import React from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
export default function Footer() {
  return (
    <footer>
      <div className="footer-main content">
        <div className="footer-brand">
          <Link className="brand" to="/" aria-label="Staywild home">
            <Icon name="mountain" size={28} />
            staywild.
          </Link>
        </div>
        <div>
          <h2>Explore</h2>
          <Link to="/">Find a stay</Link>
          <Link to="/destinations">Destination guides</Link>
          <Link to="/journal">The journal</Link>
          <Link to="/wishlists">Wishlist</Link>
        </div>
        <div>
          <h2>Staywild</h2>
          <Link to="/host">Hosting</Link>
          <Link to="/trips">Your trips</Link>
          <Link to="/about">About</Link>
          <Link to="/help">Help centre</Link>
        </div>
      </div>
      <div className="footer-bottom content">
        <span>© {new Date().getFullYear()} Staywild</span>
        <div>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <a href="/photos/CREDITS.txt">Photo credits</a>
          <span>English · INR</span>
        </div>
      </div>
    </footer>
  );
}
