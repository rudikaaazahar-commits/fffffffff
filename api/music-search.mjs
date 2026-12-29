const ITUNES_SEARCH_URL = "https://itunes.apple.com/search";

export async function searchUkrainianMusic(query, fetchImpl = fetch) {
  const term = query.trim();
  if (!term) return [];

  const url = new URL(ITUNES_SEARCH_URL);
  url.search = new URLSearchParams({
    term,
    country: "ua",
    entity: "song",
    limit: "5"
  });

  const response = await fetchImpl(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    throw new Error(`Music search failed with HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data.results)) {
    throw new Error("Music search returned an invalid response");
  }

  return data.results
    .filter(track =>
      typeof track.trackName === "string" &&
      typeof track.artistName === "string" &&
      typeof track.trackViewUrl === "string" &&
      isHttpsUrl(track.trackViewUrl)
    )
    .slice(0, 5)
    .map(track => {
      const query = `${track.artistName} ${track.trackName}`;
      const encodedQuery = encodeURIComponent(query);
      return {
        title: track.trackName,
        artist: track.artistName,
        appleMusicUrl: track.trackViewUrl,
        youtubeMusicUrl: `https://music.youtube.com/search?q=${encodedQuery}`,
        spotifyUrl: `https://open.spotify.com/search/${encodedQuery}`
      };
    });
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
