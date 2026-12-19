import { json } from '@sveltejs/kit';
const retired = () =>
	json(
		{ error: 'Shared icon access has been retired. Use an authenticated project.' },
		{ status: 410 }
	);
export const GET = retired;
export const PUT = retired;
