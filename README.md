# cloudflare-compression-test

Compression testing and load testing for Cloudflare Workers.

## Overview

This project contains two Cloudflare Workers that demonstrate different approaches to handling compressed HTTP request payloads, along with tools for testing their performance.

## Workers

### compression-test-decompression-stream
Uses the Web Streams API `DecompressionStream` for decompressing payloads.

**Location**: `compression-test-decompression-stream/`

**Features**:
- Uses standard Web Streams API
- Supports brotli, gzip, and deflate compression
- No Node.js compatibility flags required

**Deploy**:
```bash
cd compression-test-decompression-stream
npm run deploy
```

### compression-test-zlib
Uses the Node.js `zlib` module for decompressing payloads (requires `nodejs_compat` flag).

**Location**: `compression-test-zlib/`

**Features**:
- Uses Node.js zlib module
- Synchronous decompression
- Supports brotli, gzip, and deflate compression
- Requires `nodejs_compat` compatibility flag

**Deploy**:
```bash
cd compression-test-zlib
npm run deploy
```

## Tools

### apiCall.js - Single API Request

Make a single HTTP request with optional compression to test worker functionality.

**Usage**:
```bash
node apiCall.js <url> [compression]
```

**Arguments**:
- `url` - Worker URL (required)
- `compression` - Compression type: `none`, `brotli`, `gzip`, `deflate` (default: `none`)

**Examples**:
```bash
# No compression
node apiCall.js https://worker.workers.dev/

# Brotli compression
node apiCall.js https://worker.workers.dev/ brotli

# Gzip compression
node apiCall.js https://worker.workers.dev/ gzip

# Deflate compression
node apiCall.js https://worker.workers.dev/ deflate
```

**Output**:
```
============================================================
Making POST request to: https://worker.workers.dev/
Compression: brotli
============================================================
Payload: { ... }
============================================================
Compressed: 5338 bytes → 1862 bytes (65.12% reduction)
============================================================
Status Code: 200
============================================================
Response: { ... }
============================================================
✓ Request successful!
```

---

### loadTest.js - Load Testing

Send multiple concurrent requests to test latency, throughput, and worker performance under load.

**Usage**:
```bash
node loadTest.js <url> [compression] [options]
```

**Arguments**:
- `url` - Worker URL (required)
- `compression` - Compression type: `none`, `brotli`, `gzip`, `deflate` (default: `none`)

**Options**:
- `-n, --requests <number>` - Number of requests (default: 1000)
- `-c, --concurrency <number>` - Concurrent requests (default: 10)
- `-w, --warmup <number>` - Warmup requests (default: 10)
- `-o, --output <format>` - Output format: `table`, `json`, `csv` (default: `table`)
- `-e, --export <file>` - Export results to file
- `--no-warmup` - Skip warmup phase
- `--verbose` - Show individual request details
- `-h, --help` - Show help message

**Examples**:

**Basic load test**:
```bash
node loadTest.js https://worker.workers.dev/ brotli -n 1000 -c 50
```

**Export results to JSON**:
```bash
node loadTest.js https://worker.workers.dev/ gzip -o json -e results.json
```

**Quick test without warmup**:
```bash
node loadTest.js https://worker.workers.dev/ none -n 100 --no-warmup
```

**Export detailed CSV for analysis**:
```bash
node loadTest.js https://worker.workers.dev/ deflate -o csv -e results.csv
```

**High concurrency test**:
```bash
node loadTest.js https://worker.workers.dev/ brotli -n 5000 -c 100
```

**Verbose mode (see each request)**:
```bash
node loadTest.js https://worker.workers.dev/ gzip -n 100 -c 10 --verbose
```

**Output Example**:
```
======================================================================
Load Test Configuration
======================================================================
URL:              https://worker.workers.dev/
Compression:      brotli
Total Requests:   1000
Concurrency:      50
Warmup:           10 requests
Output Format:    table
======================================================================

Warming up (10 requests)...
Warmup complete!

Running load test...

Progress: [████████████████████████████████████████] 100.0% (1000/1000) - 80.5 req/s

======================================================================
Load Test Results
======================================================================
URL:              https://worker.workers.dev/
Compression:      brotli
Total Requests:   1000
Successful:       998 (99.80%)
Failed:           2
Duration:         12.43s
Requests/sec:     80.45

Latency Statistics (ms):
  Min:            45
  Max:            523
  Average:        124.58
  Median (p50):   120
  p95:            210
  p99:            345

Compression:
  Original:       5.21 KB
  Compressed:     1.82 KB
  Ratio:          65.07% reduction
======================================================================
```

**JSON Export Format**:
```json
{
  "config": {
    "url": "https://worker.workers.dev/",
    "compression": "brotli",
    "requests": 1000,
    "concurrency": 50,
    "warmup": 10
  },
  "timestamp": "2025-12-16T...",
  "results": {
    "total": 1000,
    "successful": 998,
    "failed": 2,
    "successRate": "99.80",
    "duration": 12430,
    "rps": "80.45",
    "latency": {
      "min": 45,
      "max": 523,
      "avg": "124.58",
      "median": 120,
      "p95": 210,
      "p99": 345
    },
    "errors": [...]
  },
  "compression": {
    "encoding": "br",
    "originalSize": 5338,
    "compressedSize": 1862,
    "ratio": "65.12"
  }
}
```

**CSV Export Format**:
```csv
timestamp,requestNum,success,statusCode,latency,error
2025-12-16T...,1,true,200,125,
2025-12-16T...,2,true,200,118,
2025-12-16T...,3,true,200,132,
...
```

---

## Comparing Workers

To compare the performance of both workers:

**Test DecompressionStream worker**:
```bash
node loadTest.js https://decompression-stream.workers.dev/ brotli -n 1000 -c 50 -e ds-results.json
```

**Test zlib worker**:
```bash
node loadTest.js https://zlib.workers.dev/ brotli -n 1000 -c 50 -e zlib-results.json
```

**Compare results**:
```bash
# Using jq to compare latency statistics
diff <(jq '.results.latency' ds-results.json) <(jq '.results.latency' zlib-results.json)
```

---

## Testing All Compression Types

Test all compression algorithms with a single worker:

```bash
for compression in none brotli gzip deflate; do
  echo "Testing $compression compression..."
  node loadTest.js https://worker.workers.dev/ $compression -n 500 -e "results-$compression.json"
done
```

---

## Quick Start

1. **Deploy your workers**:
   ```bash
   # Deploy DecompressionStream worker
   cd compression-test-decompression-stream
   npm run deploy
   
   # Deploy zlib worker
   cd ../compression-test-zlib
   npm run deploy
   cd ..
   ```

2. **Test with a single request**:
   ```bash
   node apiCall.js https://your-worker.workers.dev/ brotli
   ```

3. **Run a load test**:
   ```bash
   node loadTest.js https://your-worker.workers.dev/ brotli -n 1000 -c 50
   ```

4. **Compare both workers**:
   ```bash
   node loadTest.js https://decompression-stream.workers.dev/ brotli -n 1000 -e ds.json
   node loadTest.js https://zlib.workers.dev/ brotli -n 1000 -e zlib.json
   ```

---

## Project Structure

```
cloudflare-compression-test/
├── lib/
│   └── apiClient.js              # Shared compression & request logic
├── apiCall.js                     # Single request CLI tool
├── loadTest.js                    # Load testing script
├── package.json                   # Root package configuration
├── README.md                      # This file
├── compression-test-decompression-stream/
│   ├── src/
│   │   └── index.js              # Worker using DecompressionStream
│   ├── wrangler.jsonc            # Wrangler configuration
│   └── package.json
└── compression-test-zlib/
    ├── src/
    │   └── index.js              # Worker using zlib
    ├── wrangler.jsonc            # Wrangler configuration (with nodejs_compat)
    └── package.json
```

---

## Supported Compression Algorithms

- **none** - No compression (plain JSON)
- **brotli** - Brotli compression (Content-Encoding: br)
- **gzip** - Gzip compression (Content-Encoding: gzip)
- **deflate** - Deflate compression (Content-Encoding: deflate)

---

## Requirements

- Node.js (v16 or higher recommended)
- Wrangler CLI (for deploying workers)
- No external npm dependencies (uses only Node.js built-in modules)

---

## Tips

**Testing locally**:
```bash
# Start worker in dev mode
cd compression-test-decompression-stream
npm run dev

# In another terminal, test it
node apiCall.js http://localhost:8787 brotli
```

**Performance testing recommendations**:
- Start with low concurrency (10-25) and increase gradually
- Use warmup requests to initialize connections
- Test each compression type separately for accurate comparisons
- Export results to JSON for detailed analysis
- Use verbose mode for debugging individual request failures

**Optimizing load tests**:
- Higher concurrency = more throughput but also more overhead
- Default concurrency of 10 is good for most cases
- For high-traffic scenarios, test with 50-100 concurrent requests
- Consider your worker's rate limits when setting concurrency

---

## License

ISC