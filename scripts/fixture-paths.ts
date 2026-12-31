// Each checkout owns its browser and offline fixtures.
export const fixtureBase = 'output/test-fixtures';
export const offlineFixtures = fixtureBase + '/offline';
export const fixtureRoot = process.env.LINGFERN_OFFLINE_FIXTURES === '1' ? offlineFixtures : fixtureBase + '/browser';
export const fixtureDist = fixtureBase + '/dist';
