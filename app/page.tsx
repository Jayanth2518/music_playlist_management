"use client";

import React, { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  Disc3,
  ListMusic,
  Music2,
  Play,
  Plus,
  Search,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  X,
} from "lucide-react";

interface SongItem {
  name: string;
  index: number;
}

interface PlaylistApiResponse {
  songs: string[];
  items?: SongItem[];
  currentSong: number;
  currentSongName: string | null;
  totalSongs?: number;
  message?: string;
}

type BannerTone = "success" | "error" | "info";

export default function HomePage() {
  const [items, setItems] = useState<SongItem[]>([]);
  const [currentSong, setCurrentSong] = useState<number>(-1);
  const [currentSongName, setCurrentSongName] = useState<string | null>(null);
  const [totalSongs, setTotalSongs] = useState<number>(0);

  const [newSongName, setNewSongName] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<string>("Loading playlist...");
  const [bannerTone, setBannerTone] = useState<BannerTone>("info");
  const [isBusy, setIsBusy] = useState<boolean>(false);

  const searchAbortRef = useRef<AbortController | null>(null);

  const applyPlaylistState = useCallback(
    (data: PlaylistApiResponse, fallbackTone: BannerTone = "info") => {
      const normalizedItems: SongItem[] =
        data.items ??
        (data.songs ?? []).map((name, index) => ({ name, index }));

      setItems(normalizedItems);
      setCurrentSong(typeof data.currentSong === "number" ? data.currentSong : -1);
      setCurrentSongName(data.currentSongName ?? null);
      setTotalSongs(
        typeof data.totalSongs === "number"
          ? data.totalSongs
          : normalizedItems.length
      );

      if (data.message) {
        setStatusMessage(data.message);
        setBannerTone(fallbackTone);
      }
    },
    []
  );

  const fetchSongs = useCallback(
    async (query: string, updateBanner: boolean = true) => {
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;

      const trimmedQuery = query.trim();
      const url = trimmedQuery
        ? `/api/songs?q=${encodeURIComponent(trimmedQuery)}`
        : "/api/songs";

      try {
        const res = await fetch(url, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await res.json()) as PlaylistApiResponse;

        const tone: BannerTone =
          data.message === "Song not found!" || data.message === "Playlist is empty!"
            ? "error"
            : "info";

        if (updateBanner) {
          applyPlaylistState(data, tone);
        } else {
          const normalizedItems: SongItem[] =
            data.items ??
            (data.songs ?? []).map((name, index) => ({ name, index }));
          setItems(normalizedItems);
          setCurrentSong(
            typeof data.currentSong === "number" ? data.currentSong : -1
          );
          setCurrentSongName(data.currentSongName ?? null);
          setTotalSongs(
            typeof data.totalSongs === "number"
              ? data.totalSongs
              : normalizedItems.length
          );
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setStatusMessage("Failed to load playlist.");
        setBannerTone("error");
      }
    },
    [applyPlaylistState]
  );

  useEffect(() => {
    fetchSongs("", true);
    return () => {
      searchAbortRef.current?.abort();
    };
  }, [fetchSongs]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    void fetchSongs(value, true);
  };

  const handleAddSong = async (e: FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    try {
      const res = await fetch("/api/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newSongName }),
      });
      const data = (await res.json()) as PlaylistApiResponse;

      if (!res.ok) {
        setStatusMessage(data.message ?? "Could not add song.");
        setBannerTone("error");
        return;
      }

      setNewSongName("");
      setStatusMessage(data.message ?? "Song added successfully!");
      setBannerTone("success");
      await fetchSongs(searchQuery, false);
    } catch {
      setStatusMessage("Network error while adding song.");
      setBannerTone("error");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteSong = async (name: string) => {
    setIsBusy(true);
    try {
      const res = await fetch("/api/songs", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as PlaylistApiResponse;

      setStatusMessage(data.message ?? "Song removed.");
      setBannerTone(res.ok ? "success" : "error");
      await fetchSongs(searchQuery, false);
    } catch {
      setStatusMessage("Network error while deleting song.");
      setBannerTone("error");
    } finally {
      setIsBusy(false);
    }
  };

  const handlePlaybackAction = async (
    action: "play" | "next" | "previous",
    index?: number
  ) => {
    setIsBusy(true);
    try {
      const res = await fetch("/api/songs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(index !== undefined ? { action, index } : { action }),
      });
      const data = (await res.json()) as PlaylistApiResponse;

      setStatusMessage(data.message ?? "Updated playback.");
      setBannerTone(res.ok ? "success" : "error");
      setCurrentSong(typeof data.currentSong === "number" ? data.currentSong : -1);
      setCurrentSongName(data.currentSongName ?? null);
      if (typeof data.totalSongs === "number") {
        setTotalSongs(data.totalSongs);
      }
    } catch {
      setStatusMessage("Network error while controlling playback.");
      setBannerTone("error");
    } finally {
      setIsBusy(false);
    }
  };

  const bannerStyles: Record<BannerTone, string> = {
    success:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-200",
    error:
      "border-rose-500/30 bg-rose-500/10 text-rose-200",
    info:
      "border-zinc-700/70 bg-zinc-900/90 text-zinc-200",
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-950/30 via-zinc-950 to-zinc-950 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        {/* Header */}
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 ring-1 ring-emerald-500/30">
              <Music2 className="h-6 w-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Music Playlist Manager
              </h1>
              <p className="text-sm text-zinc-400">
                Full-stack Next.js playlist controller
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-zinc-800 bg-zinc-900/80 px-3.5 py-1.5 text-xs font-medium text-zinc-300 sm:self-auto">
            <ListMusic className="h-4 w-4 text-emerald-400" />
            <span>
              {totalSongs} {totalSongs === 1 ? "song" : "songs"} in playlist
            </span>
          </div>
        </header>

        {/* Status Message Banner */}
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${bannerStyles[bannerTone]}`}
        >
          <div className="flex items-center gap-2.5">
            <Volume2 className="h-4 w-4 shrink-0 opacity-85" />
            <span>{statusMessage}</span>
          </div>
          <span className="hidden text-xs uppercase tracking-wider opacity-60 sm:inline">
            API Status
          </span>
        </div>

        {/* Now Playing Bar */}
        <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/75 p-5 shadow-2xl shadow-black/40 backdrop-blur">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border ${
                  currentSongName
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    : "border-zinc-800 bg-zinc-800/70 text-zinc-500"
                }`}
              >
                <Disc3
                  className={`h-7 w-7 ${
                    currentSongName ? "animate-spin" : ""
                  }`}
                  style={{ animationDuration: "6s" }}
                />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                  Now Playing
                </p>
                <h2 className="truncate text-lg font-semibold text-white sm:text-xl">
                  {currentSongName ?? "No song playing"}
                </h2>
                <p className="text-xs text-zinc-400">
                  {currentSong >= 0 && totalSongs > 0
                    ? `Track ${currentSong + 1} of ${totalSongs}`
                    : totalSongs > 0
                    ? "Select a song or press Play"
                    : "Add songs below to start listening"}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2.5 sm:justify-end">
              <button
                type="button"
                onClick={() => void handlePlaybackAction("previous")}
                disabled={isBusy}
                aria-label="Previous song"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-800/90 px-3.5 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-700/80 active:scale-95 disabled:opacity-50"
              >
                <SkipBack className="h-4 w-4" />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={() => void handlePlaybackAction("play")}
                disabled={isBusy}
                aria-label="Play current song"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Play</span>
              </button>

              <button
                type="button"
                onClick={() => void handlePlaybackAction("next")}
                disabled={isBusy}
                aria-label="Next song"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-800/90 px-3.5 py-2.5 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 hover:bg-zinc-700/80 active:scale-95 disabled:opacity-50"
              >
                <span>Next</span>
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Controls: Add Song + Live Search */}
        <section className="grid gap-4 md:grid-cols-2">
          <form
            onSubmit={handleAddSong}
            className="flex flex-col gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4"
          >
            <label
              htmlFor="add-song-input"
              className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Add a New Song
            </label>
            <div className="flex gap-2">
              <input
                id="add-song-input"
                type="text"
                value={newSongName}
                onChange={(e) => setNewSongName(e.target.value)}
                placeholder="Enter song title..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400 active:scale-95 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Add Song</span>
              </button>
            </div>
          </form>

          <div className="flex flex-col gap-2 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 p-4">
            <label
              htmlFor="search-song-input"
              className="text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Live Search
            </label>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
              <input
                id="search-song-input"
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search songs by name..."
                className="w-full rounded-xl border border-zinc-700/80 bg-zinc-950/90 py-2.5 pl-10 pr-9 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 rounded-md p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Numbered Playlist */}
        <section className="overflow-hidden rounded-2xl border border-zinc-800/80 bg-zinc-900/60">
          <div className="flex items-center justify-between border-b border-zinc-800/80 px-5 py-3.5">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">
              {searchQuery.trim()
                ? `Search Results (${items.length})`
                : `Playlist (${items.length})`}
            </h3>
            {searchQuery.trim() && (
              <span className="text-xs text-zinc-400">
                Filtering for &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            )}
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
              <Music2 className="h-10 w-10 text-zinc-600" />
              <p className="text-sm font-medium text-zinc-300">
                {searchQuery.trim()
                  ? "No matching songs found"
                  : "Your playlist is empty"}
              </p>
              <p className="text-xs text-zinc-500">
                {searchQuery.trim()
                  ? "Try a different search term or clear the search bar."
                  : "Add a song above to build your queue."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-800/70">
              {items.map((item) => {
                const isPlaying = item.index === currentSong;
                return (
                  <li
                    key={`${item.index}-${item.name}`}
                    className={`flex items-center justify-between gap-4 px-5 py-3.5 transition ${
                      isPlaying
                        ? "bg-emerald-500/10"
                        : "hover:bg-zinc-800/40"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          isPlaying
                            ? "bg-emerald-500 text-zinc-950"
                            : "bg-zinc-800 text-zinc-400"
                        }`}
                      >
                        {item.index + 1}
                      </span>

                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium sm:text-base ${
                            isPlaying ? "text-emerald-300" : "text-zinc-100"
                          }`}
                        >
                          {item.name}
                        </p>
                        {isPlaying && (
                          <p className="text-xs font-medium text-emerald-400">
                            Currently Playing
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handlePlaybackAction("play", item.index)
                        }
                        disabled={isBusy}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition active:scale-95 disabled:opacity-50 ${
                          isPlaying
                            ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                            : "border border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-emerald-500/50 hover:text-emerald-300"
                        }`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Play</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteSong(item.name)}
                        disabled={isBusy}
                        aria-label={`Delete ${item.name}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-800/80 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-300 active:scale-95 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
