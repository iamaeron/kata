export class ApiError extends Error {
	constructor(
		public status: number,
		message: string
	) {
		super(message);
	}
}
export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
	const response = await fetch(url, {
		...options,
		cache: 'no-store',
		headers: { 'content-type': 'application/json', ...options.headers }
	});
	let body;
	try {
		body = await response.json();
	} catch {
		throw new ApiError(
			response.status,
			'The server could not complete this request. Please retry.'
		);
	}
	if (!response.ok)
		throw new ApiError(
			response.status,
			typeof body?.error === 'string' ? body.error : 'Something went wrong. Please retry.'
		);
	return body as T;
}
