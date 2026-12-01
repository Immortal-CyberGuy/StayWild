import React, { useState } from "react";
export default function ShareLink({ label }) {
  const [feedback, setFeedback] = useState(null);
  const url = window.location.href;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback({ url, copied: true });
    } catch {
      setFeedback({ url, copied: false });
    }
  }
  return (
    <div className="share-control">
      <button type="button" className="button outline" onClick={copy}>
        {label}
      </button>
      {feedback?.url === url && (
        <p role="status">
          {feedback.copied ? (
            "Link copied."
          ) : (
            <label>
              Copy this link
              <input
                aria-label="Shareable link"
                readOnly
                value={url}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}
        </p>
      )}
    </div>
  );
}
