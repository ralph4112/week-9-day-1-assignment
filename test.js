/**
 * Unit checks for timestamp and password helpers (Task 3).
 */
require("dotenv").config();

const { getTimestamp, generatePassword, validateConfig } = require("./mpesa");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

/**
 * Runs the Task 3 assertions and returns whether everything passed.
 */
function runPasswordTests() {
  validateConfig();

  const timestamp = getTimestamp();
  const year = String(new Date().getFullYear());

  // Timestamp must be exactly 14 numeric characters
  assert(/^\d{14}$/.test(timestamp), "getTimestamp() must return exactly 14 digits");

  // First four characters should be the current year
  assert(
    timestamp.startsWith(year),
    `getTimestamp() must start with the current year (${year})`
  );

  const fixed = "20260503143045";
  const passwordA = generatePassword(fixed);
  const passwordB = generatePassword(fixed);

  // Same inputs must always produce the same Base64 password
  assert(
    passwordA === passwordB,
    "generatePassword() must return a consistent value for the same timestamp"
  );

  // Output should only use the Base64 alphabet
  assert(
    /^[A-Za-z0-9+/=]+$/.test(passwordA),
    "generatePassword() output must be valid Base64"
  );

  return {
    timestamp,
    password: generatePassword(timestamp),
    tests_passed: true,
  };
}

// Allow `node test.js` from the CLI
if (require.main === module) {
  try {
    const result = runPasswordTests();
    console.log("All Task 3 unit tests passed.");
    console.log(JSON.stringify(result, null, 2));
    process.exit(0);
  } catch (error) {
    console.error("Tests failed:", error.message);
    process.exit(1);
  }
}

module.exports = { runPasswordTests };
