import { lookup } from 'dns/promises';
import { BlockList, isIP } from 'net';
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_LABEL } from '@/lib/media';

/**
 * Downloads an image from another website, for importing the images of
 * comics that were created with image links. Only public http(s) addresses
 * are fetched, so a link can never make the server read from its own network.
 */

const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 4;

const privateRanges = new BlockList();
for (const [net, prefix] of [
	['0.0.0.0', 8],
	['10.0.0.0', 8],
	['100.64.0.0', 10],
	['127.0.0.0', 8],
	['169.254.0.0', 16],
	['172.16.0.0', 12],
	['192.168.0.0', 16],
	['224.0.0.0', 3],
] as const) {
	privateRanges.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [
	['::', 127], // unspecified and loopback
	['fc00::', 7],
	['fe80::', 10],
	['ff00::', 8],
] as const) {
	privateRanges.addSubnet(net, prefix, 'ipv6');
}

async function assertPublicHost(hostname: string) {
	const host = hostname.replace(/^\[|\]$/g, '');
	const addresses = isIP(host)
		? [{ address: host, family: isIP(host) }]
		: await lookup(host, { all: true });

	for (const { address, family } of addresses) {
		if (privateRanges.check(address, family === 6 ? 'ipv6' : 'ipv4')) {
			throw new Error('The address is not on the public internet.');
		}
	}
}

export async function downloadImage(source: string): Promise<Buffer> {
	let url: URL;
	try {
		url = new URL(source);
	} catch {
		throw new Error('Not a valid link.');
	}

	for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
		if (url.protocol !== 'http:' && url.protocol !== 'https:') {
			throw new Error('Not a web link.');
		}
		await assertPublicHost(url.hostname);

		const res = await fetch(url, {
			redirect: 'manual',
			signal: AbortSignal.timeout(TIMEOUT_MS),
			headers: { Accept: 'image/*' },
		});

		const location = res.headers.get('location');
		if (res.status >= 300 && res.status < 400 && location) {
			url = new URL(location, url);
			continue;
		}
		if (!res.ok) throw new Error(`The other website answered ${res.status}.`);

		const tooLarge = new Error(`The image is larger than ${MAX_UPLOAD_LABEL}.`);
		if (Number(res.headers.get('content-length')) > MAX_UPLOAD_BYTES) {
			throw tooLarge;
		}

		const chunks: Uint8Array[] = [];
		let received = 0;
		const reader = res.body?.getReader();
		if (!reader) throw new Error('The other website sent no data.');
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			received += value.length;
			if (received > MAX_UPLOAD_BYTES) {
				await reader.cancel();
				throw tooLarge;
			}
			chunks.push(value);
		}
		return Buffer.concat(chunks);
	}

	throw new Error('Too many redirects.');
}
