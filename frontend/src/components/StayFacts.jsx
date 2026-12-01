import React from "react";
export const facts = [
  ["stepFree", "Step-free entrance"],
  ["petsAllowed", "Pets welcome"],
  ["powerBackup", "Backup power"],
  ["steps", "Entrance steps", "steps"],
  ["parkingWalkMeters", "Walk from parking", "m"],
  ["wifiMbps", "Wi-Fi speed", "Mbps"],
  ["bedrooms", "Bedrooms", ""],
  ["beds", "Beds", ""],
];
export function factValue(p, [key, , unit]) {
  const value = p?.practical?.[key];
  if (value == null) return "Host hasn’t specified";
  return typeof value === "boolean"
    ? value
      ? "Yes"
      : "No"
    : String(value) + (unit ? " " + unit : "");
}
export function StayFacts({ property }) {
  return (
    <dl className="facts-grid">
      {facts.map((f) => (
        <div key={f[0]}>
          <dt>{f[1]}</dt>
          <dd>{factValue(property, f)}</dd>
        </div>
      ))}
    </dl>
  );
}
export const filterFields = [
  ["stepFree", "Step-free entrance"],
  ["petsAllowed", "Pets welcome"],
  ["powerBackup", "Backup power"],
  ["steps", "Maximum entrance steps", "steps"],
  ["parkingWalkMeters", "Maximum walk from parking", "m"],
  ["wifiMbps", "Minimum Wi-Fi speed", "Mbps"],
];
export function matchesFacts(p, params) {
  return filterFields.every(([key, , unit]) => {
    const want = params.get(key);
    if (want == null || want === "") return true;
    const value = p.practical?.[key];
    return unit
      ? typeof value === "number" &&
          (key === "wifiMbps" ? value >= +want : value <= +want)
      : value === true;
  });
}
export function FactFilters({ params, update }) {
  return (
    <fieldset className="fact-filters">
      <legend>Host-confirmed details</legend>
      {filterFields.map(([key, label, unit]) => (
        <label key={key}>
          {unit ? (
            <>
              {label} ({unit})
              <input
                type="number"
                min="0"
                value={params.get(key) || ""}
                placeholder="Any"
                onChange={(e) => update({ [key]: e.target.value }, true)}
              />
            </>
          ) : (
            <>
              <input
                type="checkbox"
                checked={params.has(key)}
                onChange={(e) => update({ [key]: e.target.checked ? "1" : "" })}
              />
              {label}
            </>
          )}
        </label>
      ))}
    </fieldset>
  );
}
