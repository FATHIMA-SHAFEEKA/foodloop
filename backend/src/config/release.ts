import { isIP } from "node:net";
import { readFileSync } from "node:fs";

type DatabaseTls =
  | true
  | {
      ca: string;
      rejectUnauthorized: true;
    }
  | undefined;

function isLoopback(host: string): boolean {
  return [
    "127.0.0.1",
    "::1",
    "[::1]",
  ].includes(host);
}

export function readTrustedProxyAddresses(
  input: NodeJS.ProcessEnv,
): false | string[] {
  const value = input.TRUSTED_PROXY_ADDRESSES;

  if (!value?.trim()) {
    return false;
  }

  const addresses = value
    .split(",")
    .map((address) => address.trim());

  if (addresses.some((address) => isIP(address) === 0)) {
    throw new Error("Invalid TRUSTED_PROXY_ADDRESSES.");
  }

  return [...new Set(addresses)];
}

export function readDatabaseTls(
  input: NodeJS.ProcessEnv,
  production: boolean,
  host: string,
): DatabaseTls {
  const mode = input.DB_TLS_MODE
    ?? (production ? "verify" : "default");

  const caFile = input.DB_TLS_CA_FILE?.trim();

  if (mode === "default" && !production && !caFile) {
    return undefined;
  }

  if (mode === "local-only") {
    if (!isLoopback(host) || caFile) {
      throw new Error("Invalid local database TLS configuration.");
    }

    return undefined;
  }

  if (mode !== "verify") {
    throw new Error("Invalid DB_TLS_MODE.");
  }

  if (!caFile) {
    return true;
  }

  try {
    const ca = readFileSync(caFile, "utf8");

    if (!ca.trim()) {
      throw new Error("Empty certificate.");
    }

    return {
      ca,
      rejectUnauthorized: true,
    };
  } catch {
    throw new Error("Unable to load database CA certificate.");
  }
}

export function readReleaseMigrationUrl(
  input: NodeJS.ProcessEnv,
): string {
  const raw = input.FOODLOOP_RELEASE_DATABASE_URL;
  const name = input.FOODLOOP_RELEASE_DATABASE_NAME;

  if (
    input.NODE_ENV !== "production" ||
    !raw ||
    !name ||
    !/^(?:[a-zA-Z0-9]+_)*foodloop_release$/.test(name)
  ) {
    throw new Error("Invalid release migration configuration.");
  }

  let url: URL;

  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid release database URL.");
  }

  if (
    url.protocol !== "mysql:" ||
    !url.hostname ||
    !url.username ||
    url.username.toLowerCase() === "root" ||
    !url.password ||
    url.pathname !== `/${name}` ||
    url.hash ||
    url.searchParams.has("socket")
  ) {
    throw new Error("Invalid release database identity.");
  }

  if (
    !isLoopback(url.hostname) &&
    (
      url.searchParams.getAll("sslaccept").length !== 1 ||
      url.searchParams.get("sslaccept") !== "strict" ||
      url.searchParams.getAll("sslcert").length !== 1 ||
      !url.searchParams.get("sslcert")
    )
  ) {
    throw new Error("Remote release migrations require verified TLS.");
  }

  return raw;
}
