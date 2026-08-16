/**
 * Daraja (M-Pesa) helpers: config validation, OAuth token caching,
 * timestamp/password generation, and API connectivity checks.
 */
require("dotenv").config();

const axios = require("axios");

// Module-level cache so we reuse a token until it is close to expiring
let cachedToken = null;
let tokenExpiryTime = null;

/**
 * Ensures every required M-Pesa env var is present and non-empty.
 * Throws listing the missing names so misconfiguration is obvious.
 */
function validateConfig() {
  const required = [
    "MPESA_CONSUMER_KEY",
    "MPESA_CONSUMER_SECRET",
    "MPESA_SHORTCODE",
    "MPESA_PASSKEY",
    "MPESA_ENV",
  ];

  const missing = required.filter((name) => {
    const value = process.env[name];
    return value === undefined || String(value).trim() === "";
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }

  // Warn when pointing at live Safaricom production instead of sandbox
  if (process.env.MPESA_ENV === "production") {
    console.warn("WARNING: Running in PRODUCTION mode");
  }

  return {
    consumerKey: process.env.MPESA_CONSUMER_KEY,
    consumerSecret: process.env.MPESA_CONSUMER_SECRET,
    shortcode: process.env.MPESA_SHORTCODE,
    passkey: process.env.MPESA_PASSKEY,
    env: process.env.MPESA_ENV,
  };
}

/**
 * Picks the Safaricom host: production API vs sandbox.
 */
function getBaseUrl() {
  const env = (process.env.MPESA_ENV || "sandbox").toLowerCase();
  if (env === "production") {
    return "https://api.safaricom.co.ke";
  }
  return "https://sandbox.safaricom.co.ke";
}

/**
 * Builds the Basic-auth credential string: Base64(key:secret).
 */
function getBase64Credentials() {
  const key = process.env.MPESA_CONSUMER_KEY;
  const secret = process.env.MPESA_CONSUMER_SECRET;

  if (!key || !secret) {
    throw new Error(
      "Missing required environment variables: MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET"
    );
  }

  return Buffer.from(`${key}:${secret}`).toString("base64");
}

/**
 * Returns a valid OAuth access token, reusing the cache when still fresh.
 * Subtracts a 60s buffer so we never send a token that is about to expire.
 */
async function getAccessToken() {
  validateConfig();

  const now = Date.now();
  // Still valid if we have a token and we are more than 60s before expiry
  if (cachedToken && tokenExpiryTime && now < tokenExpiryTime - 60000) {
    return { token: cachedToken, fromCache: true };
  }

  const url = `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`;

  try {
    const response = await axios.get(url, {
      headers: {
        Authorization: `Basic ${getBase64Credentials()}`,
      },
      timeout: 15000,
    });

    const accessToken = response.data?.access_token;
    const expiresIn = Number(response.data?.expires_in) || 3599;

    if (!accessToken) {
      cachedToken = null;
      tokenExpiryTime = null;
      throw new Error("Daraja OAuth response did not include an access_token");
    }

    cachedToken = accessToken;
    // expires_in is seconds; store absolute expiry in ms
    tokenExpiryTime = Date.now() + expiresIn * 1000;

    return { token: cachedToken, fromCache: false };
  } catch (error) {
    // Bad auth or any failure: drop cache so the next call tries again
    cachedToken = null;
    tokenExpiryTime = null;

    if (error.response) {
      const status = error.response.status;
      const detail =
        typeof error.response.data === "string"
          ? error.response.data
          : JSON.stringify(error.response.data);
      throw new Error(
        `Daraja OAuth HTTP error ${status}: ${detail || "authentication failed"}`
      );
    }

    if (error.request) {
      throw new Error(
        `Daraja OAuth network failure: ${error.message || "no response received"}`
      );
    }

    throw error;
  }
}

/**
 * Current local time as YYYYMMDDHHmmss (14 digits) for STK Push.
 */
function getTimestamp() {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

/**
 * STK Push password: Base64(Shortcode + Passkey + Timestamp).
 * Must use the same timestamp string that goes in the STK payload.
 */
function generatePassword(timestamp) {
  const shortcode = process.env.MPESA_SHORTCODE;
  const passkey = process.env.MPESA_PASSKEY;

  if (!shortcode || !passkey) {
    throw new Error(
      "Missing required environment variables: MPESA_SHORTCODE, MPESA_PASSKEY"
    );
  }

  if (!timestamp) {
    throw new Error("generatePassword requires a timestamp argument");
  }

  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}

/**
 * Probes Daraja by requesting an OAuth token and reporting latency.
 */
async function checkDarajaHealth() {
  const started = Date.now();

  try {
    const { token } = await getAccessToken();
    return {
      reachable: true,
      response_time_ms: Date.now() - started,
      token_valid: Boolean(token),
    };
  } catch (error) {
    return {
      reachable: false,
      response_time_ms: null,
      error: error.message || "Connection timed out",
    };
  }
}

module.exports = {
  validateConfig,
  getBaseUrl,
  getBase64Credentials,
  getAccessToken,
  getTimestamp,
  generatePassword,
  checkDarajaHealth,
};
