#!/usr/bin/env node

/**
 * Simple Node.js script to make an HTTP request with JSON data
 *
 * Usage:
 *   node api-call.js <url> [compression]
 *
 * Examples:
 *   node api-call.js https://example.com           # No compression (plain JSON)
 *   node api-call.js https://example.com none      # No compression (plain JSON)
 *   node api-call.js https://example.com brotli    # Brotli compression (br)
 *   node api-call.js https://example.com gzip      # Gzip compression
 *   node api-call.js https://example.com deflate   # Deflate compression
 *   node api-call.js https://example.com zstd      # Zstandard compression (requires @mongodb-js/zstd)
 */

const { makeRequest, defaultPayload } = require("./lib/apiClient");

// Parse command-line arguments
const args = process.argv.slice(2);
const urlArg = args[0];
const compressionArg = args[1] || "none";

// Validate URL argument
if (!urlArg) {
  console.error("Error: URL is required");
  console.error("Usage: node api-call.js <url> [compression]");
  console.error("Example: node api-call.js https://example.com brotli");
  process.exit(1);
}

// Validate compression argument
const validCompressions = ["none", "brotli", "gzip", "deflate", "zstd"];
if (!validCompressions.includes(compressionArg)) {
  console.error(`Error: Invalid compression type "${compressionArg}"`);
  console.error(`Valid options: ${validCompressions.join(", ")}`);
  process.exit(1);
}

// Configuration
const config = {
  url: urlArg,
  method: "POST",
  compression: compressionArg,
  data: defaultPayload,
};

// Execute the request
console.log("=".repeat(60));
console.log(`Making ${config.method} request to: ${config.url}`);
console.log(`Compression: ${config.compression || "none"}`);
console.log("=".repeat(60));
console.log("Payload:", JSON.stringify(config.data, null, 2));
console.log("=".repeat(60));

makeRequest(config.url, config.method, config.data, config.compression, { silent: false })
  .then((response) => {
    console.log("=".repeat(60));
    console.log(`Status Code: ${response.statusCode}`);
    console.log("=".repeat(60));
    console.log("Response:", JSON.stringify(response.data, null, 2));
    console.log("=".repeat(60));

    if (response.statusCode >= 200 && response.statusCode < 300) {
      console.log("✓ Request successful!");
    } else {
      console.log("✗ Request failed!");
      process.exit(1);
    }
  })
  .catch((error) => {
    console.error("=".repeat(60));
    console.error("✗ Error:", error.error ? error.error.message : error.message);
    console.error("=".repeat(60));
    process.exit(1);
  });
