export default {
	async fetch(request, env, ctx) {
		try {
			let body;

			// Check if the request body is compressed
			const contentEncoding = request.headers.get('Content-Encoding');

			if (contentEncoding) {
				// Determine the compression format
				let format;
				switch (contentEncoding.toLowerCase()) {
					case 'br':
						format = 'br';
						break;
					case 'gzip':
						format = 'gzip';
						break;
					case 'deflate':
						format = 'deflate';
						break;
					default:
						throw new Error(`Unsupported Content-Encoding: ${contentEncoding}`);
				}

				// Decompress using DecompressionStream
				const decompressedStream = request.body.pipeThrough(new DecompressionStream(format));

				// Read the decompressed data
				const decompressedResponse = new Response(decompressedStream);
				const decompressedText = await decompressedResponse.text();

				// Parse the decompressed JSON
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
