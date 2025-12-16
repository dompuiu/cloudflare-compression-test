import { brotliDecompressSync, gunzipSync, inflateSync, unzstdSync } from 'node:zlib';

export default {
	async fetch(request, env, ctx) {
		try {
			let body;

			// Check if the request body is compressed
			const contentEncoding = request.headers.get('Content-Encoding');

			if (contentEncoding) {
				// Get the compressed payload as a buffer
				const compressedBody = await request.arrayBuffer();
				const buffer = Buffer.from(compressedBody);

				let decompressedBuffer;

				// Decompress based on the encoding type
				switch (contentEncoding.toLowerCase()) {
					case 'br':
						decompressedBuffer = brotliDecompressSync(buffer);
						break;
					case 'gzip':
						decompressedBuffer = gunzipSync(buffer);
						break;
					case 'deflate':
						decompressedBuffer = inflateSync(buffer);
						break;
					case 'zstd':
						decompressedBuffer = unzstdSync(buffer);
						break;
					default:
						throw new Error(`Unsupported Content-Encoding: ${contentEncoding}`);
				}

				// Convert decompressed buffer to JSON
				const decompressedText = decompressedBuffer.toString('utf-8');
				body = JSON.parse(decompressedText);
			} else {
				// Parse the incoming JSON normally (no compression)
				body = await request.json();
			}

			// Return the same JSON back
			return new Response(JSON.stringify(body), {
				headers: {
					'Content-Type': 'application/json',
				},
			});
		} catch (error) {
			// Handle errors (e.g., invalid JSON or decompression failure)
			return new Response(JSON.stringify({ error: error.message || 'Invalid request' }), {
				status: 400,
				headers: {
					'Content-Type': 'application/json',
				},
			});
		}
	},
};
