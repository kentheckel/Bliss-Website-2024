import SEED from "../server/thumbnailworkshop/edition.json" with { type: "json" };
import RULES from "../server/thumbnailworkshop/series-rules.json" with { type: "json" };
const REST = "https://lyvbgeaqrfwijulxpiae.supabase.co/rest/v1/";
const PUBLIC_KEY = "sb_publishable_K7WJa0BIDnR4s_gp8zD3lg_WE5BNRG_";

const showKey = (row) =>
  row.name.toLowerCase() + "|" + (row.channel_name || "").toLowerCase();
const seedByKey = new Map(
  SEED.shows.map((show) => [
    show.show.toLowerCase() + "|" + show.channel.toLowerCase(),
    show,
  ]),
);
let lastFeed;
let expiresAt = 0;
let pending;
async function publicRows(params) {
  const r = await fetch(
    REST + "chart_rankings?" + new URLSearchParams(params),
    { headers: { apikey: PUBLIC_KEY }, signal: AbortSignal.timeout(16000) },
  );
  if (!r.ok) throw Error("Public chart unavailable");
  return r.json();
}
const decode = (s) =>
  s
    ?.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, k) => {
      if (k.startsWith("#")) {
        const n =
          k[1].toLowerCase() === "x"
            ? parseInt(k.slice(2), 16)
            : Number(k.slice(1));
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
      }
      return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[k] || m;
    }) || "";
async function officialEpisodes(pl, previous, show) {
  if (!/^[A-Za-z0-9_-]{10,80}$/.test(pl)) return [];
  const r = await fetch(
    "https://www.youtube.com/feeds/videos.xml?playlist_id=" +
      encodeURIComponent(pl),
    { signal: AbortSignal.timeout(8500) },
  );
  if (!r.ok) return [];
  const xml = await r.text(),
    eps = [];
  const known = new Map((previous?.episodes || []).map((e) => [e.id, e]));
  const news =
    /ABC World News Tonight|Good Morning America Full Episodes|NBC Nightly News/i.test(
      show,
    );
  for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const entry = m[1],
      tag = (k) =>
        decode(
          entry.match(new RegExp("<" + k + ">([\\s\\S]*?)</" + k + ">"))?.[1],
        );
    const id = tag("yt:videoId"),
      title = tag("title"),
      date = tag("published");
    const duration = known.get(id)?.duration || null;
    if (
      !/^[\w-]{11}$/.test(id) ||
      !title ||
      !Number.isFinite(Date.parse(date)) ||
      Date.parse(date) > Date.now() ||
      /<link[^>]+\/shorts\//i.test(entry) ||
      (duration && duration < 480) ||
      (news && !/full (episode|broadcast)/i.test(title))
    )
      continue;
    const views = entry.match(/<media:statistics[^>]*\bviews="(\d+)"/)?.[1];
    eps.push({
      id,
      title,
      date,
      duration,
      views: views ? Number(views) : null,
    });
  }
  return eps
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 3);
}
async function podcastEpisodes(id, now, rule) {
  if (!id) return [];
  const params = new URLSearchParams({
    select:
      "youtube_video_id,title,view_count,published_at,duration_seconds" +
      (rule?.field === "description" ? ",description" : ""),
    podcast_id: "eq." + id,
    format: "eq.episode",
    duration_seconds: "gt.0",
    published_at: "lte." + now.toISOString(),
    order: "published_at.desc",
    limit: rule ? "24" : "3",
    ...(!rule && { in_podcast_playlist: "is.true" }),
  });
  const r = await fetch(REST + "youtube_videos?" + params, {
    headers: { apikey: PUBLIC_KEY },
    signal: AbortSignal.timeout(9000),
  });
  if (!r.ok) return [];
  const match = rule && new RegExp(rule.pattern, "i");
  return (await r.json())
    .filter((v) => !match || match.test((v[rule.field] || "").slice(0, 1200)))
    .slice(0, 3)
    .map((v) => ({
      id: v.youtube_video_id,
      title: v.title,
      date: v.published_at,
      views: v.view_count,
      duration: v.duration_seconds,
    }));
}
async function fetchCollection() {
  const previous = lastFeed || SEED;
  const [newest] = await publicRows({
    select: "week_ending",
    chart: "eq.podcast_shows_us",
    order: "week_ending.desc",
    limit: "1",
  });
  const weeks = [
    ...new Set([newest?.week_ending, previous.week].filter(Boolean)),
  ];
  for (const week of weeks) {
    const edition = await refreshWeek(week);
    if (edition) return edition;
  }
  throw Error("No complete chart available");
}

async function refreshWeek(week) {
  const now = new Date(),
    rows = await publicRows({
      chart: "eq.podcast_shows_us",
      week_ending: "eq." + week,
      order: "rank.asc",
      limit: "100",
      select:
        "rank,podcast_id,name,channel_name,external_playlist_id,youtube_channel_id,podcasts(thumbnail_url,episodes_playlist_id)",
    });
  if (rows.length !== 100) return null;
  const shows = [],
    lookup = new Map(
      (lastFeed?.shows || []).map((s) => [
        s.show.toLowerCase() + "|" + s.channel.toLowerCase(),
        s,
      ]),
    );
  // Only advance to a newer chart when every position can be matched to its show.
  const knownShow = (row) =>
    lookup.get(showKey(row)) || seedByKey.get(showKey(row));
  const playlistFor = (row) =>
    row.external_playlist_id ||
    knownShow(row)?.playlist ||
    row.podcasts?.episodes_playlist_id;
  if (rows.some((row) => !playlistFor(row))) return null;
  let retained = 0,
    idx = 0;
  async function readNext() {
    while (idx < rows.length) {
      const i = idx++,
        r = rows[i],
        k = r.name.toLowerCase() + "|" + (r.channel_name || "").toLowerCase(),
        p = r.podcasts,
        old =
          lookup.get(k) ||
          seedByKey.get(k) ||
          SEED.shows.find(
            (s) =>
              s.show === r.name &&
              (!r.external_playlist_id ||
                s.playlist === r.external_playlist_id),
          );
      const prev =
          old &&
          (!r.external_playlist_id || old.playlist === r.external_playlist_id)
            ? old
            : null,
        pl = playlistFor(r);
      let episodes = [];
      if (pl && p?.episodes_playlist_id === pl) {
        try {
          episodes = await podcastEpisodes(r.podcast_id, now);
        } catch {}
      }
      let source = "PodMonitor";
      if (
        !episodes.length ||
        now - Date.parse(episodes[0].date) > 21 * 86400000
      ) {
        let alternatives = [];
        try {
          alternatives = await officialEpisodes(pl, prev, r.name);
        } catch {}
        if (
          alternatives.length &&
          (!episodes.length ||
            Date.parse(alternatives[0].date) > Date.parse(episodes[0].date))
        ) {
          episodes = alternatives;
          source = "YouTube";
        }
      }
      if (
        RULES[pl] &&
        (!episodes.length || now - Date.parse(episodes[0].date) > 21 * 86400000)
      ) {
        try {
          const named = await podcastEpisodes(r.podcast_id, now, RULES[pl]);
          if (
            named.length &&
            (!episodes.length ||
              Date.parse(named[0].date) > Date.parse(episodes[0].date))
          ) {
            episodes = named;
            source = "PodMonitor · series match";
          }
        } catch {}
      }
      if (!episodes.length && prev?.episodes.length) {
        episodes = prev.episodes;
        source = prev.source;
        retained++;
      }
      if (!episodes.length) continue;
      shows[i] = {
        rank: r.rank,
        show: r.name,
        channel: r.channel_name || prev?.channel || r.name,
        playlist: pl,
        channelId: r.youtube_channel_id || prev?.channelId,
        avatar: p?.thumbnail_url || prev?.avatar || "",
        source,
        episodes,
      };
    }
  }
  await Promise.all(Array.from({ length: 10 }, readNext));
  if (shows.filter(Boolean).length !== 100) return null;
  return { week, asOf: now.toISOString().slice(0, 10), retained, shows };
}

export default async function handler(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.setHeader("Allow", "GET, HEAD");
    response.writeHead(405);
    return response.end();
  }

  response.setHeader("Content-Type", "application/json; charset=utf-8");
  try {
    if (!lastFeed || Date.now() >= expiresAt) {
      pending ??= fetchCollection()
        .then((feed) => {
          lastFeed = feed;
          expiresAt = Date.now() + 30 * 60 * 1000;
        })
        .finally(() => {
          pending = undefined;
        });
      await pending;
    }
    response.setHeader(
      "Cache-Control",
      "public, max-age=0, s-maxage=1800, stale-while-revalidate=3600",
    );
    response.end(
      request.method === "HEAD" ? undefined : JSON.stringify(lastFeed),
    );
  } catch {
    // Serve the last verified complete collection with its original week and capture date.
    const saved = lastFeed || SEED;
    response.setHeader("Cache-Control", "no-store");
    response.end(
      request.method === "HEAD"
        ? undefined
        : JSON.stringify({ ...saved, retained: saved.shows.length }),
    );
  }
}
