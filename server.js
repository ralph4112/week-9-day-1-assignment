/**
 * Express API for Daraja OAuth setup: token caching, health, and password tests.
 */
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const {
  validateConfig,
  getAccessToken,
  getTimestamp,
  generatePassword,
  checkDarajaHealth,
} = require("./mpesa");
const { runPasswordTests } = require("./test");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "Week 9 Day 1 — Daraja OAuth & Setup",
    endpoints: [
      "GET /api/health",
      "GET /api/mpesa/token",
      "GET /api/mpesa/test-password",
      "GET /api/mpesa/health",
    ],
  });
});

/**
 * Reports whether M-Pesa env vars are loaded and which environment is active.
 */
app.get("/api/health", (req, res) => {
  try {
    const config = validateConfig();
    res.json({
      status: "ok",
      mpesa_configured: true,
      environment: config.env,
      shortcode: config.shortcode,
    });
  } catch (error) {
    res.status(500).json({
      status: "error",
      mpesa_configured: false,
      message: error.message,
    });
  }
});

/**
 * Fetches (or returns cached) OAuth token and reports how long it took.
 */
app.get("/api/mpesa/token", async (req, res) => {
  const started = Date.now();

  try {
    const { token, fromCache } = await getAccessToken();
    const fetchTimeMs = Date.now() - started;
    const preview =
      token.length > 20 ? `${token.slice(0, 20)}...` : token;

    res.json({
      success: true,
      token_preview: preview,
      fetch_time_ms: fetchTimeMs,
      message: fromCache
        ? "Token returned from cache (fast)"
        : "Token fetched from Daraja (network request)",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
      fetch_time_ms: Date.now() - started,
    });
  }
});

/**
 * Builds a live timestamp/password pair and runs the Task 3 unit checks.
 */
app.get("/api/mpesa/test-password", (req, res) => {
  try {
    const testResult = runPasswordTests();
    const password = testResult.password;
    const preview =
      password.length > 20 ? `${password.slice(0, 20)}...` : password;

    res.json({
      timestamp: testResult.timestamp,
      password_preview: preview,
      password_length: password.length,
      tests_passed: testResult.tests_passed,
    });
  } catch (error) {
    res.status(500).json({
      tests_passed: false,
      message: error.message,
    });
  }
});

/**
 * Bonus: measures whether Daraja is reachable via an OAuth round-trip.
 */
app.get("/api/mpesa/health", async (req, res) => {
  const result = await checkDarajaHealth();
  const statusCode = result.reachable ? 200 : 503;
  res.status(statusCode).json(result);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);

  try {
    validateConfig();
    console.log(
      `M-Pesa env: ${process.env.MPESA_ENV} | shortcode: ${process.env.MPESA_SHORTCODE}`
    );
  } catch (error) {
    console.warn(`Config warning: ${error.message}`);
  }
});
