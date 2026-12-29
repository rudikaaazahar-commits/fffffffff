import assert from "node:assert/strict";
import test from "node:test";
import { searchUkrainianMusic } from "../api/music-search.mjs";

test("searches the Ukraine song catalog and returns safe track links", async () => {
  let requestedUrl;
  const tracks = await searchUkrainianMusic("Океан Ельзи", async url => {
    requestedUrl = url;
    return {
      ok: true,
      json: async () => ({
        results: [
          {
            trackName: "Обійми",
            artistName: "Океан Ельзи",
            trackViewUrl: "https://music.apple.com/track/1",
            previewUrl: "https://audio-ssl.itunes.apple.com/preview.m4a"
          },
          { trackName: "Invalid result", artistName: "Unknown", trackViewUrl: "javascript:alert(1)" },
          {
            trackName: "No preview",
            artistName: "Artist",
            trackViewUrl: "https://music.apple.com/track/2",
            previewUrl: "https://example.invalid/track.m4a"
          },
          { artistName: "Missing title", trackViewUrl: "https://music.example/track/2" }
        ]
      })
    };
  });

  assert.equal(requestedUrl.searchParams.get("country"), "ua");
  assert.equal(requestedUrl.searchParams.get("entity"), "song");
  assert.deepEqual(tracks, [{
    title: "Обійми",
    artist: "Океан Ельзи",
    appleMusicUrl: "https://music.apple.com/track/1",
    youtubeMusicUrl: "https://music.youtube.com/search?q=%D0%9E%D0%BA%D0%B5%D0%B0%D0%BD%20%D0%95%D0%BB%D1%8C%D0%B7%D0%B8%20%D0%9E%D0%B1%D1%96%D0%B9%D0%BC%D0%B8",
    spotifyUrl: "https://open.spotify.com/search/%D0%9E%D0%BA%D0%B5%D0%B0%D0%BD%20%D0%95%D0%BB%D1%8C%D0%B7%D0%B8%20%D0%9E%D0%B1%D1%96%D0%B9%D0%BC%D0%B8",
    previewUrl: "https://audio-ssl.itunes.apple.com/preview.m4a"
  }, {
    title: "No preview",
    artist: "Artist",
    appleMusicUrl: "https://music.apple.com/track/2",
    youtubeMusicUrl: "https://music.youtube.com/search?q=Artist%20No%20preview",
    spotifyUrl: "https://open.spotify.com/search/Artist%20No%20preview",
    previewUrl: null
  }]);
});

test("rejects unsuccessful search responses", async () => {
  await assert.rejects(
    searchUkrainianMusic("query", async () => ({ ok: false, status: 503 })),
    /HTTP 503/
  );
});
