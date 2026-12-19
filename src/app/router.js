export const ROUTES = Object.freeze(["home", "learn", "portfolio", "profile"]);

export function parseRoute(hash = globalThis.location?.hash || "#/home") {
  const parts = String(hash).replace(/^#\\/?/, "").split("/").filter(Boolean);
  if (!parts.length || (!ROUTES.includes(parts[0]) && parts[0] !== "activity")) return { name: "home", params: {} };
  if (parts[0] === "activity" && parts.length === 3) {
    return { name: "activity", params: { sequenceId: decodeURIComponent(parts[1]), activityId: decodeURIComponent(parts[2]) } };
  }
  if (parts[0] === "learn" && parts.length === 2) {
    return { name: "learn", params: { sequenceId: decodeURIComponent(parts[1]) } };
  }
  if (parts.length !== 1) return { name: "home", params: {} };
  return { name: parts[0], params: {} };
}

export function navigate(path) {
  const clean = String(path).replace(/^#?\\/?/, "");
  if (!/^(home|learn|portfolio|profile)$/.test(clean) &&
      !/^learn\\/[\\w-]+$/.test(clean) &&
      !/^activity\\/[\\w-]+\\/[\\w-]+$/.test(clean)) throw new TypeError("Unsupported route");
  globalThis.location.hash = "/" + clean;
}

export function createRouter(onRoute, win = globalThis) {
  const handle = () => onRoute(parseRoute(win.location.hash));
  win.addEventListener("hashchange", handle);
  if (!win.location.hash) win.location.hash = "/home";
  handle();
  return () => win.removeEventListener("hashchange", handle);
}
