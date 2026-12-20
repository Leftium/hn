import { redirect } from '@sveltejs/kit';
import { FEED_NAMES } from '#lib';
import type { Actions, PageServerLoad } from './$types';

const COOKIE_OPTIONS = {
	path: '/',
	maxAge: 60 * 60 * 24 * 365
};

function parseFeedSource(value: FormDataEntryValue | string | null | undefined): string {
	if (typeof value === 'string' && Object.hasOwn(FEED_NAMES, value)) {
		return value;
	}
	return 'hckrnews';
}

function parseOptionalPositiveInt(
	value: FormDataEntryValue | string | null | undefined
): string | null {
	if (typeof value !== 'string' || !value) return null;
	const parsed = parseInt(value, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed.toString() : null;
}

export const load: PageServerLoad = async ({ cookies, url }) => {
	const visitHistory =
		cookies
			.get('visits_history')
			?.split('-')
			.map(Number)
			.filter((v) => Number.isFinite(v) && v > 0) ?? [];
	const parsedTotal = parseInt(cookies.get('visits_total') ?? '0', 10);
	const total = Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : 0;
	const thresholdCookie = cookies.get('new_item_threshold');
	const sessionStartCookie = cookies.get('session_start');

	const previousSession = visitHistory.length > 1 ? visitHistory[visitHistory.length - 2] : null;
	const parsedThreshold = thresholdCookie ? parseInt(thresholdCookie, 10) : NaN;
	const validThreshold =
		Number.isFinite(parsedThreshold) && parsedThreshold > 0 ? parsedThreshold : null;
	const isOverridden = validThreshold !== null && validThreshold !== previousSession;

	if (validThreshold !== null) {
		cookies.set('new_item_threshold', validThreshold.toString(), {
			path: '/',
			maxAge: 20 * 60,
			httpOnly: false
		});
	}

	const validSessionStart = parseOptionalPositiveInt(sessionStartCookie);
	if (validSessionStart) {
		cookies.set('session_start', validSessionStart, {
			path: '/',
			maxAge: 20 * 60,
			httpOnly: false
		});
	}

	const parsedPagesPerLoad = parseInt(cookies.get('pages_per_load') ?? '1', 10);

	return {
		recent: visitHistory,
		total,
		source: parseFeedSource(url.searchParams.get('from')),
		pagesPerLoad:
			Number.isFinite(parsedPagesPerLoad) && parsedPagesPerLoad > 0 ? parsedPagesPerLoad : 1,
		minKarma: parseOptionalPositiveInt(cookies.get('min_user_karma')),
		minAgeYears: parseOptionalPositiveInt(cookies.get('min_user_age_years')),
		selectedOverride: isOverridden ? validThreshold : null
	};
};

export const actions: Actions = {
	updateSettings: async ({ request, cookies, url }) => {
		const data = await request.formData();
		const pagesPerLoad = parseOptionalPositiveInt(data.get('pages_per_load'));
		const thresholdSource = data.get('threshold_source');
		const customDatetime = data.get('custom_datetime');
		const minKarma = parseOptionalPositiveInt(data.get('min_user_karma'));
		const minAgeYears = parseOptionalPositiveInt(data.get('min_user_age_years'));

		if (pagesPerLoad) {
			cookies.set('pages_per_load', pagesPerLoad, COOKIE_OPTIONS);
		}

		if (minKarma) {
			cookies.set('min_user_karma', minKarma, COOKIE_OPTIONS);
		} else {
			cookies.delete('min_user_karma', { path: '/' });
		}

		if (minAgeYears) {
			cookies.set('min_user_age_years', minAgeYears, COOKIE_OPTIONS);
		} else {
			cookies.delete('min_user_age_years', { path: '/' });
		}

		if (thresholdSource === 'custom' && typeof customDatetime === 'string' && customDatetime) {
			const timestamp = Math.floor(new Date(customDatetime).getTime() / 1000);
			if (Number.isFinite(timestamp) && timestamp > 0) {
				cookies.set('new_item_threshold', timestamp.toString(), {
					path: '/',
					maxAge: 20 * 60,
					httpOnly: false
				});
			}
		} else if (thresholdSource && thresholdSource !== 'custom') {
			const parsedThreshold = parseOptionalPositiveInt(thresholdSource);
			if (parsedThreshold) {
				cookies.set('new_item_threshold', parsedThreshold, {
					path: '/',
					maxAge: 20 * 60,
					httpOnly: false
				});
			}
		}

		const selectedFeed = parseFeedSource(data.get('feed') || url.searchParams.get('from'));
		throw redirect(303, `/config?from=${selectedFeed}`);
	},
	clearOverride: async ({ cookies, url }) => {
		const visitHistory =
			cookies
				.get('visits_history')
				?.split('-')
				.map(Number)
				.filter((v) => Number.isFinite(v) && v > 0) ?? [];
		const previousSession = visitHistory.length > 1 ? visitHistory[visitHistory.length - 2] : null;

		if (previousSession) {
			cookies.set('new_item_threshold', previousSession.toString(), {
				path: '/',
				maxAge: 20 * 60,
				httpOnly: false
			});
		} else {
			cookies.delete('new_item_threshold', { path: '/' });
		}

		const selectedFeed = parseFeedSource(url.searchParams.get('from'));
		throw redirect(303, `/config?from=${selectedFeed}`);
	}
};
