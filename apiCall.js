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

const https = require("https");
const http = require("http");
const zlib = require("zlib");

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
  data: {
    header: {
      requestId: "9c5f40d0-7c5b-46a4-9b41-8cc70968886f-42b1e5b86bf24602",
      receivedAt: 1764019306448,
      dispatchedAt: 1764019306449,
      configId: "5d948fa8-8908-4756-97c1-56868bfd2816:prod",
      orgId: "97D1F3F459CE0AD80A495CBE@AdobeOrg",
      sandboxName: "prod",
      sandboxId: "da545950-8f2e-11ea-b1ee-3d1669ba45d3",
      httpHeaders: {
        "x-request-id": [
          "9c5f40d0-7c5b-46a4-9b41-8cc70968886f-42b1e5b86bf24602",
        ],
        "x-edge-cell": ["cell-0"],
        "x-edge-region": ["or2"],
        referer: ["http://localhost:8080/Sites/"],
        "x-forwarded-proto": ["https"],
        "x-forwarded-host": ["edge.adobedc.net"],
        "x-forwarded-for": ["192.150.9.201,52.43.30.144"],
        "x-organization-id": ["97D1F3F459CE0AD80A495CBE@AdobeOrg"],
        "x-environment-id": ["EN82c3cb9cc0b140778db303a9eef2b1a1"],
        "x-property-id": ["PR3164fd0ebae04e75992ee4e511c5dc8e"],
        "x-stack-id": ["production"],
        "content-type": ["text/plain; charset=UTF-8"],
      },
      dispatchStyle: "INTERACTIVE",
      adobeAepValidationToken: 1,
    },
    body: {
      xdm: {
        identityMap: {
          ECID: [
            {
              id: "04661819997546276113883996196176854762",
              authenticatedState: "ambiguous",
              primary: true,
            },
          ],
        },
        environment: {
          ipV4: "192.150.9.201",
          type: "browser",
          browserDetails: {
            viewportWidth: 3440,
            viewportHeight: 1228,
            userAgent:
              "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
            userAgentClientHints: {
              brands: [
                {
                  brand: "Chromium",
                  version: "142",
                },
                {
                  brand: "Google Chrome",
                  version: "142",
                },
                {
                  brand: "Not_A Brand",
                  version: "99",
                },
              ],
              mobile: false,
              platform: "macOS",
            },
          },
        },
        web: {
          webPageDetails: {
            URL: "http://localhost:8080/Sites/test_alloy_workerforplatforms.html",
          },
          webReferrer: {
            URL: "http://localhost:8080/Sites/",
          },
        },
        device: {
          screenHeight: 1440,
          screenWidth: 3440,
          screenOrientation: "landscape",
        },
        placeContext: {
          localTimezoneOffset: 420,
          localTime: "2025-11-24T14:21:46.239-07:00",
        },
        timestamp: "2025-11-24T21:21:46.239Z",
        implementationDetails: {
          name: "https://ns.adobe.com/experience/alloy",
          version: "2.28.1",
          environment: "browser",
        },
        _id: "9c5f40d0-7c5b-46a4-9b41-8cc70968886f-42b1e5b86bf24602-0",
      },
      exchanged: [],
      extra: {
        config: {
          input: {
            schemaId:
              "https://ns.adobe.com/unifiedjslab/schemas/dae74ab387ef44d2d54bea646c2065d51edfb94fd6665f43",
            additionalProperties: {},
          },
          access_type: "mixed",
          device_lookup: {
            additionalProperties: {},
            enabled: false,
            info: {
              browser: false,
              operating_system: false,
              additionalProperties: {},
              device: false,
              hardware: false,
            },
          },
          default_consent: "in",
          type: "devices",
          user_agent_collection: {
            additionalProperties: {},
            enabled: true,
          },
          ip_obfuscation: "none",
          geo_resolution: "none",
          com_adobe_launch_ssf: {
            environmentId: "EN82c3cb9cc0b140778db303a9eef2b1a1",
            propertyId: "PR3164fd0ebae04e75992ee4e511c5dc8e",
            enabled: true,
          },
        },
        state: {},
      },
    },
  },
};

/**
 * Compresses data using the specified algorithm
 * @param {Buffer} data - The data to compress
 * @param {string} algorithm - Compression algorithm ("none", "brotli", "gzip", "deflate", or "zstd")
 * @returns {Promise<{buffer: Buffer, encoding: string|null, originalSize: number, compressedSize: number}>} Compression result
 */
async function compressData(data, algorithm) {
  const originalSize = data.length;

  if (algorithm === "none" || !algorithm) {
    return {
      buffer: data,
      encoding: null,
      originalSize,
      compressedSize: originalSize,
    };
  }

  if (algorithm === "brotli") {
    return new Promise((resolve, reject) => {
      zlib.brotliCompress(data, (err, result) => {
        if (err) reject(err);
        else
          resolve({
            buffer: result,
            encoding: "br",
            originalSize,
            compressedSize: result.length,
          });
      });
    });
  }

  if (algorithm === "gzip") {
    return new Promise((resolve, reject) => {
      zlib.gzip(data, (err, result) => {
        if (err) reject(err);
        else
          resolve({
            buffer: result,
            encoding: "gzip",
            originalSize,
            compressedSize: result.length,
          });
      });
    });
  }

  if (algorithm === "deflate") {
    return new Promise((resolve, reject) => {
      zlib.deflate(data, (err, result) => {
        if (err) reject(err);
        else
          resolve({
            buffer: result,
            encoding: "deflate",
            originalSize,
            compressedSize: result.length,
          });
      });
    });
  }

  if (algorithm === "zstd") {
    try {
      // Try to load zstd module (requires: npm install @mongodb-js/zstd)
      const zstd = require("@mongodb-js/zstd");
      const compressed = await zstd.compress(data);
      return {
        buffer: compressed,
        encoding: "zstd",
        originalSize,
        compressedSize: compressed.length,
      };
    } catch (error) {
      console.error(
        "Zstd compression requires @mongodb-js/zstd package. Install with: npm install @mongodb-js/zstd",
      );
      throw error;
    }
  }

  throw new Error(`Unsupported compression algorithm: ${algorithm}`);
}

/**
 * Makes an HTTP/HTTPS request with JSON data
 * @param {string} url - The endpoint URL
 * @param {string} method - HTTP method (GET, POST, etc.)
 * @param {object} data - JSON data to send
 * @param {string} compression - Compression algorithm to use
 * @returns {Promise<object>} Response data
 */
async function makeRequest(url, method, data, compression = "none") {
  const urlObj = new URL(url);
  const protocol = urlObj.protocol === "https:" ? https : http;

  const jsonPayload = JSON.stringify(data);
  const payloadBuffer = Buffer.from(jsonPayload, "utf-8");

  // Compress the payload
  const {
    buffer: compressedPayload,
    encoding,
    originalSize,
    compressedSize,
  } = await compressData(payloadBuffer, compression);

  // Log compression stats
  if (encoding) {
    const ratio = ((1 - compressedSize / originalSize) * 100).toFixed(2);
    console.log(
      `Compressed: ${originalSize} bytes → ${compressedSize} bytes (${ratio}% reduction)`,
    );
  }

  const headers = {
    "Content-Type": "application/json",
    "Content-Length": compressedPayload.length,
  };

  // Add Content-Encoding header if compressed
  if (encoding) {
    headers["Content-Encoding"] = encoding;
  }

  const options = {
    hostname: urlObj.hostname,
    port: urlObj.port,
    path: urlObj.pathname + urlObj.search,
    method: method,
    headers: headers,
  };

  return new Promise((resolve, reject) => {
    const req = protocol.request(options, (res) => {
      let responseData = "";

      res.on("data", (chunk) => {
        responseData += chunk;
      });

      res.on("end", () => {
        try {
          const parsedData = JSON.parse(responseData);
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: parsedData,
          });
        } catch (error) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            data: responseData,
          });
        }
      });
    });

    req.on("error", (error) => {
      reject(error);
    });

    // Write compressed data to request body
    req.write(compressedPayload);
    req.end();
  });
}

// Execute the request
console.log("=".repeat(60));
console.log(`Making ${config.method} request to: ${config.url}`);
console.log(`Compression: ${config.compression || "none"}`);
console.log("=".repeat(60));
console.log("Payload:", JSON.stringify(config.data, null, 2));
console.log("=".repeat(60));

makeRequest(config.url, config.method, config.data, config.compression)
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
    console.error("✗ Error:", error.message);
    console.error("=".repeat(60));
    process.exit(1);
  });
