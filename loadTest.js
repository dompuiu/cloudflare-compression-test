#!/usr/bin/env node

/**
 * Load testing script for Cloudflare Workers with compression support
 *
 * Usage:
 *   node loadTest.js <url> [compression] [options]
 *
 * Examples:
 *   node loadTest.js https://worker.workers.dev/ brotli -n 1000 -c 50
 *   node loadTest.js https://worker.workers.dev/ gzip -o json -e results.json
 */

const { makeRequest, defaultPayload } = require("./lib/apiClient");
const fs = require("fs");

/**
 * Parse command-line arguments
 */
function parseArgs(args) {
  const config = {
    url: null,
    compression: "none",
    requests: 1000,
    concurrency: 10,
    warmup: 10,
    output: "table",
    export: null,
    verbose: false,
    noWarmup: false,
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i];

    if (arg.startsWith("-")) {
      // Handle options
      switch (arg) {
        case "-n":
        case "--requests":
          config.requests = parseInt(args[++i], 10);
          break;
        case "-c":
        case "--concurrency":
          config.concurrency = parseInt(args[++i], 10);
          break;
        case "-w":
        case "--warmup":
          config.warmup = parseInt(args[++i], 10);
          break;
        case "-o":
        case "--output":
          config.output = args[++i];
          break;
        case "-e":
        case "--export":
          config.export = args[++i];
          break;
        case "--no-warmup":
          config.noWarmup = true;
          break;
        case "--verbose":
          config.verbose = true;
          break;
        case "-h":
        case "--help":
          printHelp();
          process.exit(0);
        default:
          console.error(`Unknown option: ${arg}`);
          process.exit(1);
      }
    } else {
      // Handle positional arguments
      if (!config.url) {
        config.url = arg;
      } else if (config.compression === "none") {
        config.compression = arg;
      }
    }
    i++;
  }

  return config;
}

/**
 * Print help message
 */
function printHelp() {
  console.log(`
Load Testing Script for Cloudflare Workers

Usage:
  node loadTest.js <url> [compression] [options]

Arguments:
  url                 Worker URL (required)
  compression         none|brotli|gzip|deflate (default: none)

Options:
  -n, --requests      Number of requests (default: 1000)
  -c, --concurrency   Concurrent requests (default: 10)
  -w, --warmup        Warmup requests (default: 10)
  -o, --output        Output format: table|json|csv (default: table)
  -e, --export        Export to file (e.g., results.json)
  --no-warmup         Skip warmup phase
  --verbose           Show individual request details
  -h, --help          Show this help message

Examples:
  node loadTest.js https://worker.workers.dev/ brotli -n 1000 -c 50
  node loadTest.js https://worker.workers.dev/ gzip -o json -e results.json
  node loadTest.js https://worker.workers.dev/ none -n 100 --no-warmup
  `);
}

/**
 * Validate configuration
 */
function validateConfig(config) {
  if (!config.url) {
    console.error("Error: URL is required");
    console.error("Usage: node loadTest.js <url> [compression] [options]");
    console.error("Use --help for more information");
    process.exit(1);
  }

  const validCompressions = ["none", "brotli", "gzip", "deflate", "zstd"];
  if (!validCompressions.includes(config.compression)) {
    console.error(`Error: Invalid compression type "${config.compression}"`);
    console.error(`Valid options: ${validCompressions.join(", ")}`);
    process.exit(1);
  }

  const validOutputs = ["table", "json", "csv"];
  if (!validOutputs.includes(config.output)) {
    console.error(`Error: Invalid output format "${config.output}"`);
    console.error(`Valid options: ${validOutputs.join(", ")}`);
    process.exit(1);
  }

  if (config.requests <= 0 || config.concurrency <= 0 || config.warmup < 0) {
    console.error("Error: Requests, concurrency, and warmup must be positive numbers");
    process.exit(1);
  }
}

/**
 * Run a single request
 */
async function runSingleRequest(config, requestNum) {
  const startTime = Date.now();

  try {
    const response = await makeRequest(
      config.url,
      "POST",
      defaultPayload,
      config.compression,
      { silent: true }
    );

    const endTime = Date.now();

    if (config.verbose) {
      console.log(`Request ${requestNum}: ${response.statusCode} - ${endTime - startTime}ms`);
    }

    return {
      requestNum,
      success: true,
      statusCode: response.statusCode,
      latency: endTime - startTime,
      timestamp: new Date().toISOString(),
      error: null,
    };
  } catch (error) {
    const endTime = Date.now();

    if (config.verbose) {
      console.error(`Request ${requestNum}: ERROR - ${error.error ? error.error.message : error.message}`);
    }

    return {
      requestNum,
      success: false,
      statusCode: null,
      latency: endTime - startTime,
      timestamp: new Date().toISOString(),
      error: error.error ? error.error.message : error.message,
    };
  }
}

/**
 * Update progress indicator
 */
function updateProgress(completed, total, startTime) {
  const percentage = ((completed / total) * 100).toFixed(1);
  const elapsed = (Date.now() - startTime) / 1000;
  const rps = (completed / elapsed).toFixed(2);
  const bar = "█".repeat(Math.floor((completed / total) * 40));
  const empty = "░".repeat(40 - Math.floor((completed / total) * 40));

  process.stdout.write(
    `\rProgress: [${bar}${empty}] ${percentage}% (${completed}/${total}) - ${rps} req/s`
  );

  if (completed === total) {
    process.stdout.write("\n");
  }
}

/**
 * Run load test with concurrency control
 */
async function runLoadTest(config) {
  console.log("\nRunning load test...\n");

  const tasks = Array(config.requests)
    .fill(null)
    .map((_, i) => () => runSingleRequest(config, i + 1));

  const results = [];
  const executing = [];
  let completed = 0;
  const startTime = Date.now();

  for (const task of tasks) {
    const promise = task().then((result) => {
      executing.splice(executing.indexOf(promise), 1);
      completed++;
      if (!config.verbose) {
        updateProgress(completed, tasks.length, startTime);
      }
      return result;
    });

    results.push(promise);
    executing.push(promise);

    if (executing.length >= config.concurrency) {
      await Promise.race(executing);
    }
  }

  const finalResults = await Promise.all(results);
  const endTime = Date.now();

  return {
    results: finalResults,
    duration: endTime - startTime,
  };
}

/**
 * Run warmup phase
 */
async function runWarmup(config) {
  if (config.noWarmup || config.warmup === 0) {
    return;
  }

  console.log(`\nWarming up (${config.warmup} requests)...`);

  const warmupPromises = [];
  for (let i = 0; i < config.warmup; i++) {
    warmupPromises.push(
      makeRequest(config.url, "POST", defaultPayload, config.compression, {
        silent: true,
      })
    );
  }

  try {
    await Promise.all(warmupPromises);
    console.log("Warmup complete!\n");
  } catch (error) {
    console.warn("Warning: Some warmup requests failed, continuing anyway...\n");
  }
}

/**
 * Calculate percentile from sorted array
 */
function calculatePercentile(sortedArray, percentile) {
  if (sortedArray.length === 0) return 0;
  const index = Math.ceil((sortedArray.length * percentile) / 100) - 1;
  return sortedArray[Math.max(0, index)];
}

/**
 * Calculate statistics from results
 */
function calculateStatistics(results, totalDuration, compression) {
  const successfulResults = results.filter((r) => r.success);
  const latencies = successfulResults.map((r) => r.latency).sort((a, b) => a - b);

  const successful = successfulResults.length;
  const failed = results.length - successful;
  const successRate = ((successful / results.length) * 100).toFixed(2);

  const stats = {
    total: results.length,
    successful,
    failed,
    successRate,
    duration: totalDuration,
    rps: (results.length / (totalDuration / 1000)).toFixed(2),
    latency: {
      min: latencies.length > 0 ? Math.min(...latencies) : 0,
      max: latencies.length > 0 ? Math.max(...latencies) : 0,
      avg: latencies.length > 0 ? (latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(2) : 0,
      median: calculatePercentile(latencies, 50),
      p95: calculatePercentile(latencies, 95),
      p99: calculatePercentile(latencies, 99),
    },
    errors: results
      .filter((r) => !r.success)
      .map((r) => ({
        requestNum: r.requestNum,
        error: r.error,
      })),
  };

  return stats;
}

/**
 * Get compression info from a sample request
 */
async function getCompressionInfo(config) {
  try {
    const response = await makeRequest(
      config.url,
      "POST",
      defaultPayload,
      config.compression,
      { silent: true }
    );

    return response.compression;
  } catch (error) {
    return {
      encoding: config.compression === "none" ? null : config.compression,
      originalSize: 0,
      compressedSize: 0,
      ratio: 0,
    };
  }
}

/**
 * Output results as table
 */
function outputTable(config, stats, compressionInfo) {
  console.log("\n" + "=".repeat(70));
  console.log("Load Test Results");
  console.log("=".repeat(70));
  console.log(`URL:              ${config.url}`);
  console.log(`Compression:      ${config.compression}`);
  console.log(`Total Requests:   ${stats.total}`);
  console.log(`Successful:       ${stats.successful} (${stats.successRate}%)`);
  console.log(`Failed:           ${stats.failed}`);
  console.log(`Duration:         ${(stats.duration / 1000).toFixed(2)}s`);
  console.log(`Requests/sec:     ${stats.rps}`);
  console.log();
  console.log("Latency Statistics (ms):");
  console.log(`  Min:            ${stats.latency.min}`);
  console.log(`  Max:            ${stats.latency.max}`);
  console.log(`  Average:        ${stats.latency.avg}`);
  console.log(`  Median (p50):   ${stats.latency.median}`);
  console.log(`  p95:            ${stats.latency.p95}`);
  console.log(`  p99:            ${stats.latency.p99}`);

  if (compressionInfo.encoding) {
    console.log();
    console.log("Compression:");
    console.log(`  Original:       ${(compressionInfo.originalSize / 1024).toFixed(2)} KB`);
    console.log(`  Compressed:     ${(compressionInfo.compressedSize / 1024).toFixed(2)} KB`);
    console.log(`  Ratio:          ${compressionInfo.ratio}% reduction`);
  }

  if (stats.failed > 0) {
    console.log();
    console.log(`Errors (showing first 10):`);
    stats.errors.slice(0, 10).forEach((e) => {
      console.log(`  Request ${e.requestNum}: ${e.error}`);
    });
    if (stats.errors.length > 10) {
      console.log(`  ... and ${stats.errors.length - 10} more errors`);
    }
  }

  console.log("=".repeat(70));
}

/**
 * Output results as JSON
 */
function outputJSON(config, stats, compressionInfo) {
  return JSON.stringify(
    {
      config: {
        url: config.url,
        compression: config.compression,
        requests: config.requests,
        concurrency: config.concurrency,
        warmup: config.noWarmup ? 0 : config.warmup,
      },
      timestamp: new Date().toISOString(),
      results: stats,
      compression: compressionInfo,
    },
    null,
    2
  );
}

/**
 * Output results as CSV
 */
function outputCSV(results) {
  const header = "timestamp,requestNum,success,statusCode,latency,error\n";
  const rows = results
    .map(
      (r) =>
        `${r.timestamp},${r.requestNum},${r.success},${r.statusCode || ""},${r.latency},"${r.error || ""}"`
    )
    .join("\n");

  return header + rows;
}

/**
 * Export results to file
 */
function exportResults(filename, content) {
  try {
    fs.writeFileSync(filename, content);
    console.log(`\nResults exported to: ${filename}`);
  } catch (error) {
    console.error(`\nError exporting results: ${error.message}`);
  }
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2);
  const config = parseArgs(args);

  // Validate configuration
  validateConfig(config);

  // Print test configuration
  console.log("=".repeat(70));
  console.log("Load Test Configuration");
  console.log("=".repeat(70));
  console.log(`URL:              ${config.url}`);
  console.log(`Compression:      ${config.compression}`);
  console.log(`Total Requests:   ${config.requests}`);
  console.log(`Concurrency:      ${config.concurrency}`);
  console.log(`Warmup:           ${config.noWarmup ? "Disabled" : `${config.warmup} requests`}`);
  console.log(`Output Format:    ${config.output}`);
  if (config.export) {
    console.log(`Export File:      ${config.export}`);
  }
  console.log("=".repeat(70));

  // Get compression info
  const compressionInfo = await getCompressionInfo(config);

  // Run warmup
  await runWarmup(config);

  // Run load test
  const { results, duration } = await runLoadTest(config);

  // Calculate statistics
  const stats = calculateStatistics(results, duration, config.compression);

  // Output results
  if (config.output === "table") {
    outputTable(config, stats, compressionInfo);
  } else if (config.output === "json") {
    const json = outputJSON(config, stats, compressionInfo);
    console.log("\n" + json);
  } else if (config.output === "csv") {
    const csv = outputCSV(results);
    console.log("\n" + csv);
  }

  // Export results
  if (config.export) {
    let content;
    if (config.export.endsWith(".json")) {
      content = outputJSON(config, stats, compressionInfo);
    } else if (config.export.endsWith(".csv")) {
      content = outputCSV(results);
    } else {
      // Default to JSON
      content = outputJSON(config, stats, compressionInfo);
    }
    exportResults(config.export, content);
  }

  // Exit with error code if there were failures
  if (stats.failed > 0) {
    process.exit(1);
  }
}

// Run main function
main().catch((error) => {
  console.error("\nFatal error:", error.message);
  process.exit(1);
});
