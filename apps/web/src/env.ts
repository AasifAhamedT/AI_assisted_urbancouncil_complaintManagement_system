const configuredApiOrigin = import.meta.env.VITE_API_BASE_URL;

let apiBaseUrl = "";
if (configuredApiOrigin) {
  const url = new URL(configuredApiOrigin);
  if (!/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error("VITE_API_BASE_URL must be an HTTP or HTTPS origin.");
  }
  apiBaseUrl = url.origin;
}

export const webEnv = Object.freeze({
  apiBaseUrl,
  appName:
    import.meta.env.VITE_APP_NAME ??
    "Smart Urban Council Complaint Management System"
});

