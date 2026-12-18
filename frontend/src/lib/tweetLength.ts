export const TWEET_MAX_LENGTH = 280

/** Code points, not UTF-16 units: matches the backend's `len()` so emoji count once. */
export const tweetLength = (text: string) => [...text].length
