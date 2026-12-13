/**
 * The vocabulary the home-page search understands without asking a model.
 *
 * The scout writes `event_vibe` as free text — "Music", "Live Music",
 * "Concert", "DJ Night", "Dance Party", "Comedy / Performance" all appear in
 * one week — so neither a person typing "gig" nor an exact category lookup
 * would ever line up with it. A topic here is the bridge: the words that mean
 * someone WANTS it (`triggers`), and the words that mean an event IS it
 * (`matches`). Both are matched against normalized text, so plurals and
 * punctuation don't matter.
 *
 * Triggers are GENERIC words only. A specific word — karaoke, trivia, jazz,
 * yoga, drag, happy hour — is left to match literally, because someone who
 * types "karaoke" wants karaoke, not every game night the topic would pull
 * in. (That's what the first version did: "karaoke" returned cornhole.)
 *
 * Kept deliberately small and LA-shaped. Anything vaguer than this ("something
 * for my mom who likes 70s music") is what the Gemini pass is for.
 */

export interface Topic {
    key: string;
    /** Shown on the chip when the topic is recognized. */
    label: string;
    /** Words/phrases in a QUERY that ask for this topic. */
    triggers: string[];
    /** Words/phrases in an EVENT that satisfy it. */
    matches: string[];
    /** One of the category chips under the search bar. */
    chip?: boolean;
}

export const TOPICS: Topic[] = [
    {
        key: 'music', label: 'Music', chip: true,
        triggers: ['music', 'live music', 'band', 'bands', 'concert', 'concerts', 'gig', 'gigs', 'musician', 'musicians', 'live set'],
        matches: ['music', 'concert', 'band', 'live', 'singer', 'songwriter', 'jazz', 'punk', 'rock', 'folk', 'indie', 'hip hop', 'rap', 'orchestra', 'symphony', 'acoustic', 'unplugged', 'tour', 'album', 'record release', 'bolero', 'cumbia', 'soul', 'funk', 'metal', 'experimental', 'noise', 'electronic', 'ambient'],
    },
    {
        key: 'comedy', label: 'Comedy', chip: true,
        triggers: ['comedy', 'comedian', 'comedians', 'standup', 'stand up', 'stand-up', 'funny', 'laugh', 'laughs', 'jokes'],
        matches: ['comedy', 'comedian', 'standup', 'stand up', 'improv', 'sketch', 'funny', 'roast', 'variety', 'comic'],
    },
    {
        key: 'dance', label: 'Dance & DJs', chip: true,
        triggers: ['dance', 'dancing', 'club', 'clubbing', 'party', 'parties', 'dj', 'djs', 'nightlife', 'go out'],
        matches: ['dance', 'dj', 'party', 'disco', 'house', 'techno', 'club', 'nightlife', 'rave', 'afrobeats', 'amapiano', 'reggaeton', 'dance party', 'dj night', 'throwback', 'hustle'],
    },
    {
        key: 'art', label: 'Art', chip: true,
        triggers: ['art', 'arts', 'gallery', 'galleries', 'exhibit', 'exhibition', 'exhibitions', 'artsy', 'arty'],
        matches: ['art', 'gallery', 'exhibition', 'exhibit', 'opening', 'installation', 'artist', 'painting', 'performance art', 'sculpture', 'photography', 'auction'],
    },
    {
        key: 'performance', label: 'Theater & Shows',
        triggers: ['theater', 'theatre', 'play', 'plays', 'musical', 'musicals', 'performance', 'performances'],
        matches: ['theater', 'theatre', 'play', 'cabaret', 'drag', 'burlesque', 'performance', 'magic', 'puppet', 'storytelling', 'variety'],
    },
    {
        key: 'film', label: 'Film',
        triggers: ['film', 'films', 'movie', 'movies', 'cinema', 'screening', 'screenings'],
        matches: ['film', 'movie', 'screening', 'cinema'],
    },
    {
        key: 'food', label: 'Food & Drink', chip: true,
        triggers: ['food', 'foodie', 'eat', 'eats', 'eating', 'drinks', 'drink', 'drinking', 'food and drink'],
        matches: ['food', 'drink', 'happy hour', 'beer', 'wine', 'cocktail', 'brewery', 'brewing', 'tacos', 'pizza', 'dinner', 'brunch', 'tasting', 'pints', 'taps'],
    },
    {
        key: 'market', label: 'Markets', chip: true,
        triggers: ['market', 'markets', 'shopping', 'shop', 'pop-up', 'popup', 'pop up', 'popups', 'pop ups', 'makers', 'vendors'],
        matches: ['market', 'flea', 'vintage', 'pop-up', 'popup', 'pop up', 'shop', 'makers', 'vendors', 'bazaar', 'fair'],
    },
    {
        key: 'learn', label: 'Workshops', chip: true,
        triggers: ['workshop', 'workshops', 'class', 'classes', 'learn', 'learning', 'craft', 'crafts', 'diy', 'lesson', 'lessons'],
        matches: ['workshop', 'class', 'learn', 'craft', 'lesson', 'course', 'sketch party', 'drawing', 'knitting', 'sewing'],
    },
    {
        key: 'games', label: 'Games & Trivia',
        triggers: ['game', 'games', 'game night', 'board games'],
        matches: ['game', 'trivia', 'bingo', 'karaoke', 'cornhole', 'pinball', 'chess', 'quiz'],
    },
    {
        key: 'words', label: 'Books & Readings',
        triggers: ['books', 'book', 'reading', 'readings', 'author', 'authors', 'book club', 'literary'],
        matches: ['book', 'reading', 'poetry', 'author', 'storytelling', 'literary', 'open mic', 'zine'],
    },
    {
        key: 'wellness', label: 'Wellness',
        triggers: ['wellness', 'self care', 'healing'],
        matches: ['yoga', 'meditation', 'sound bath', 'wellness', 'run club', 'breathwork', 'healing'],
    },
    {
        key: 'holiday', label: 'Holiday',
        triggers: ['holiday', 'holidays', 'christmas', 'xmas', 'hanukkah', 'santa', 'festive'],
        matches: ['holiday', 'christmas', 'xmas', 'hanukkah', 'santa', 'festive', 'winter'],
    },
    // Moods. Nothing in the data is labelled "chill", so these only ever
    // widen the net — they're matched as any-of, never required.
    {
        key: 'chill', label: 'Chill',
        triggers: ['chill', 'low key', 'lowkey', 'mellow', 'relaxed', 'quiet', 'cozy'],
        matches: ['acoustic', 'jazz', 'listening', 'unplugged', 'ambient', 'wine', 'reading', 'folk', 'bolero'],
    },
    {
        key: 'date', label: 'Date night',
        triggers: ['date', 'date night', 'romantic', 'first date'],
        matches: ['jazz', 'wine', 'comedy', 'film', 'cocktail', 'listening', 'bolero', 'cabaret'],
    },
    {
        key: 'queer', label: 'Queer',
        triggers: ['queer', 'lgbt', 'lgbtq', 'lgbtqia', 'gay', 'lesbian', 'trans'],
        matches: ['queer', 'lgbt', 'lgbtq', 'gay', 'lesbian', 'trans', 'drag', 'akbar'],
    },
    {
        key: 'weird', label: 'Weird',
        triggers: ['weird', 'strange', 'experimental', 'avant garde', 'offbeat', 'unusual'],
        matches: ['experimental', 'avant', 'noise', 'performance art', 'puppet', 'variety', 'magic', 'residency'],
    },
];

export const TOPIC_BY_KEY: Record<string, Topic> = Object.fromEntries(TOPICS.map(t => [t.key, t]));

/** The category chips under the search bar, in display order. */
export const CHIP_TOPICS = TOPICS.filter(t => t.chip);

/**
 * Spellings people type for places, mapped to the names venues actually carry.
 *
 * Only aliases go here — the real neighborhood names are matched directly from
 * whatever the feed contains, so a new area needs no entry. Regions ("east
 * side") expand to several, and the search keeps whichever have events.
 */
export const PLACE_ALIASES: Record<string, string[]> = {
    'silverlake': ['Silver Lake'],
    'dtla': ['DTLA'],
    'downtown': ['DTLA'],
    'downtown la': ['DTLA'],
    'downtown los angeles': ['DTLA'],
    'ktown': ['Koreatown'],
    'k town': ['Koreatown'],
    'hipfi': ['Historic Filipinotown'],
    'filipinotown': ['Historic Filipinotown'],
    'hlp': ['Highland Park'],
    'lb': ['Long Beach'],
    'lbc': ['Long Beach'],
    'weho': ['West Hollywood'],
    'arts district': ['Arts District'],
    'the arts district': ['Arts District'],
    'los feliz': ['Los Feliz'],
    'east hollywood': ['East Hollywood'],
    'echo': ['Echo Park'],
    'eastside': ['Silver Lake', 'Echo Park', 'Highland Park', 'Los Feliz', 'Lincoln Heights', 'Cypress Park', 'Glassell Park', 'Frogtown', 'Chinatown', 'East Hollywood', 'Boyle Heights', 'Eagle Rock', 'Atwater Village', 'Elysian Park', 'Arlington Heights'],
    'east side': ['Silver Lake', 'Echo Park', 'Highland Park', 'Los Feliz', 'Lincoln Heights', 'Cypress Park', 'Glassell Park', 'Frogtown', 'Chinatown', 'East Hollywood', 'Boyle Heights', 'Eagle Rock', 'Atwater Village', 'Elysian Park', 'Arlington Heights'],
    'westside': ['Venice', 'Santa Monica', 'Culver City', 'West LA', 'Mar Vista', 'Palms', 'Beverly Grove'],
    'west side': ['Venice', 'Santa Monica', 'Culver City', 'West LA', 'Mar Vista', 'Palms', 'Beverly Grove'],
    'nela': ['Highland Park', 'Cypress Park', 'Glassell Park', 'Eagle Rock', 'Lincoln Heights', 'Frogtown'],
    'northeast la': ['Highland Park', 'Cypress Park', 'Glassell Park', 'Eagle Rock', 'Lincoln Heights', 'Frogtown'],
    'the valley': ['Sun Valley', 'North Hollywood', 'Studio City', 'Van Nuys', 'Burbank', 'Glendale'],
};

/**
 * Words that carry no search meaning on their own. Stripped before matching so
 * "what's happening in echo park this weekend" is read as place + time, not as
 * a demand that an event's text contain "what's" and "happening".
 */
export const STOPWORDS = new Set([
    'a', 'an', 'the', 'in', 'at', 'on', 'for', 'to', 'of', 'and', 'or', 'with', 'by', 'from',
    'near', 'around', 'me', 'i', 'im', 'my', 'we', 'us', 'our', 'you', 'your', 'it', 'its',
    'is', 'are', 'be', 'there', 'this', 'that', 'these', 'those', 'some', 'any', 'anything',
    'something', 'somewhere', 'things', 'thing', 'stuff', 'event', 'events', 'whats', 'what',
    'happening', 'going', 'find', 'show', 'shows', 'looking', 'want', 'wanna', 'need', 'like',
    'good', 'fun', 'cool', 'best', 'great', 'la', 'los', 'angeles', 'place', 'places', 'spot',
    'spots', 'where', 'can', 'do', 'go', 'get', 'out', 'up', 'to', 'into', 'about', 'please',
    'lets', 'let', 'should', 'could', 'would', 'which', 'who', 'how', 'when', 'friends', 'friend',
    'type', 'kind', 'sort', 'vibe', 'vibes', 'night', 'nights', 'day', 'days', 'time', 'next',
    'all', 'just', 'really', 'very', 'maybe', 'tell', 'recommend', 'recommendations', 'ideas',
]);
