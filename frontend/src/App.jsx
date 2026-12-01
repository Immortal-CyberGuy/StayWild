import React, { useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { StoreProvider } from "./store";
import HostDay from "./pages/HostDay";
import GroupPoll from "./pages/GroupPoll";
import ManageStay from "./pages/ManageStay";
import Reservation from "./pages/Reservation";
import Compare from "./pages/Compare";
import "./workspace.css";
import Home from "./pages/Home";
import PropertyDetail from "./pages/PropertyDetail";
import Dashboard from "./pages/Dashboard";
import Hosting from "./pages/Hosting";
import CreateProperty from "./pages/CreateProperty";
import {
  Wishlist,
  Destinations,
  DestinationGuide,
  Journal,
  Article,
  Host,
  Help,
  About,
  Legal,
  Account,
  NotFound,
} from "./pages/Explore";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}
export default function App() {
  return (
    <StoreProvider>
      <ScrollReset />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Navbar />
      <main
        id="main"
        onErrorCapture={(event) => {
          const target = event.target;
          if (
            target.tagName === "IMG" &&
            !target.src.endsWith("/stay-placeholder.svg")
          ) {
            target.src = "/stay-placeholder.svg";
          }
        }}
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/properties/:id" element={<PropertyDetail />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/trips" element={<Dashboard />} />
          <Route path="/hosting/:id" element={<ManageStay />} />
          <Route path="/trips/:id" element={<Reservation />} />
          <Route path="/hosting/day" element={<HostDay />} />
          <Route path="/polls/:code" element={<GroupPoll />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/hosting" element={<Hosting />} />
          <Route path="/create-property" element={<CreateProperty />} />
          <Route path="/wishlists" element={<Wishlist />} />
          <Route path="/destinations" element={<Destinations />} />
          <Route path="/destinations/:name" element={<DestinationGuide />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/journal/:slug" element={<Article />} />
          <Route path="/host" element={<Host />} />
          <Route path="/help" element={<Help />} />
          <Route path="/about" element={<About />} />
          <Route path="/account" element={<Account />} />
          <Route path="/privacy" element={<Legal />} />
          <Route path="/terms" element={<Legal terms />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </StoreProvider>
  );
}
