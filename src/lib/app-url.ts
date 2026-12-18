export function normalizeAppUrl(value: string) {
  const url = new URL(value);
  const localHosts = ["localhost", "127.0.0.1", "[::1]"];

  if (
    process.env.NODE_ENV === "production" &&
    url.protocol === "http:" &&
    !localHosts.includes(url.hostname)
  ) {
    url.protocol = "https:";
  }

  return url.toString().replace(/\/$/, "");
}

export function getAppUrl() {
  const explicitUrl =
    process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL;

  if (explicitUrl) return normalizeAppUrl(explicitUrl);

  const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (productionUrl) {
    return `https://${productionUrl.replace(/^https?:\/\//, "")}`;
  }

  const deploymentUrl = process.env.VERCEL_URL;
  if (deploymentUrl) {
    return `https://${deploymentUrl.replace(/^https?:\/\//, "")}`;
  }

  return "http://localhost:3000";
}
