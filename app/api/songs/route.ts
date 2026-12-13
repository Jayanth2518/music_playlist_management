import { NextRequest, NextResponse } from "next/server";

interface PlaylistState {
  songs: string[];
  currentSong: number;
}

const globalForPlaylist = globalThis as typeof globalThis & {
  __musicPlaylistState?: PlaylistState;
};

function getPlaylistState(): PlaylistState {
  if (!globalForPlaylist.__musicPlaylistState) {
    globalForPlaylist.__musicPlaylistState = {
      songs: [],
      currentSong: -1,
    };
  }
  return globalForPlaylist.__musicPlaylistState;
}

function buildResponse(
  state: PlaylistState,
  message: string,
  extra?: Record<string, unknown>
) {
  const currentSongName =
    state.currentSong >= 0 && state.currentSong < state.songs.length
      ? state.songs[state.currentSong]
      : null;

  return {
    songs: [...state.songs],
    currentSong: state.currentSong,
    currentSongName,
    totalSongs: state.songs.length,
    message,
    ...extra,
  };
}

export async function GET(request: NextRequest) {
  const state = getPlaylistState();
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  const allItems = state.songs.map((name, index) => ({ name, index }));

  if (!query) {
    const message =
      state.songs.length === 0
        ? "Playlist is empty!"
        : `Loaded ${state.songs.length} song${state.songs.length === 1 ? "" : "s"}.`;

    return NextResponse.json(
      buildResponse(state, message, { items: allItems }),
      { status: 200 }
    );
  }

  const normalizedQuery = query.toLowerCase();
  const matchedItems = allItems.filter((item) =>
    item.name.toLowerCase().includes(normalizedQuery)
  );
  const matchedSongs = matchedItems.map((item) => item.name);

  const message =
    state.songs.length === 0
      ? "Playlist is empty!"
      : matchedItems.length === 0
      ? "Song not found!"
      : `Found ${matchedItems.length} matching song${matchedItems.length === 1 ? "" : "s"}.`;

  return NextResponse.json(
    {
      ...buildResponse(state, message, { items: matchedItems }),
      songs: matchedSongs,
    },
    { status: 200 }
  );
}

export async function POST(request: NextRequest) {
  const state = getPlaylistState();
  let body: { name?: unknown; song?: unknown } = {};

  try {
    body = (await request.json()) as { name?: unknown; song?: unknown };
  } catch {
    body = {};
  }

  const rawName =
    typeof body?.name === "string"
      ? body.name
      : typeof body?.song === "string"
      ? body.song
      : "";
  const trimmedName = rawName.trim();

  if (!trimmedName) {
    return NextResponse.json(
      buildResponse(state, "Song name cannot be empty!"),
      { status: 400 }
    );
  }

  state.songs.push(trimmedName);

  return NextResponse.json(
    buildResponse(state, "Song added successfully!"),
    { status: 201 }
  );
}

export async function DELETE(request: NextRequest) {
  const state = getPlaylistState();
  let rawName = request.nextUrl.searchParams.get("name") ?? "";

  if (!rawName) {
    try {
      const body = (await request.json()) as { name?: unknown; song?: unknown };
      if (typeof body?.name === "string") {
        rawName = body.name;
      } else if (typeof body?.song === "string") {
        rawName = body.song;
      }
    } catch {
      // Ignore empty or non-JSON DELETE body
    }
  }

  const trimmedName = rawName.trim();
  if (!trimmedName) {
    return NextResponse.json(
      buildResponse(state, "Song name cannot be empty!"),
      { status: 400 }
    );
  }

  if (state.songs.length === 0) {
    return NextResponse.json(
      buildResponse(state, "Playlist is empty!"),
      { status: 404 }
    );
  }

  const removeIndex = state.songs.findIndex(
    (song) => song.toLowerCase() === trimmedName.toLowerCase()
  );

  if (removeIndex === -1) {
    return NextResponse.json(
      buildResponse(state, "Song not found!"),
      { status: 404 }
    );
  }

  state.songs.splice(removeIndex, 1);

  if (state.songs.length === 0) {
    state.currentSong = -1;
  } else if (state.currentSong >= 0) {
    if (removeIndex < state.currentSong) {
      state.currentSong -= 1;
    } else if (
      removeIndex === state.currentSong &&
      state.currentSong >= state.songs.length
    ) {
      state.currentSong = 0;
    }
  }

  return NextResponse.json(
    buildResponse(state, "Song removed successfully!"),
    { status: 200 }
  );
}

export async function PATCH(request: NextRequest) {
  const state = getPlaylistState();
  let body: { action?: unknown; index?: unknown; name?: unknown } = {};

  try {
    body = (await request.json()) as {
      action?: unknown;
      index?: unknown;
      name?: unknown;
    };
  } catch {
    body = {};
  }

  const action =
    typeof body?.action === "string" ? body.action.trim().toLowerCase() : "";

  if (state.songs.length === 0) {
    return NextResponse.json(
      buildResponse(state, "Playlist is empty!"),
      { status: 400 }
    );
  }

  if (action === "play") {
    if (body?.index !== undefined && body?.index !== null) {
      const idx =
        typeof body.index === "number" ? body.index : Number(body.index);
      if (!Number.isInteger(idx) || idx < 0 || idx >= state.songs.length) {
        return NextResponse.json(
          buildResponse(state, "Song not found!"),
          { status: 404 }
        );
      }
      state.currentSong = idx;
    } else if (typeof body?.name === "string" && body.name.trim()) {
      const target = body.name.trim().toLowerCase();
      const idx = state.songs.findIndex((s) => s.toLowerCase() === target);
      if (idx === -1) {
        return NextResponse.json(
          buildResponse(state, "Song not found!"),
          { status: 404 }
        );
      }
      state.currentSong = idx;
    } else if (state.currentSong < 0 || state.currentSong >= state.songs.length) {
      state.currentSong = 0;
    }

    return NextResponse.json(
      buildResponse(state, `Now Playing: ${state.songs[state.currentSong]}`),
      { status: 200 }
    );
  }

  if (action === "next") {
    if (state.currentSong < 0 || state.currentSong >= state.songs.length) {
      state.currentSong = 0;
    } else {
      state.currentSong = (state.currentSong + 1) % state.songs.length;
    }

    return NextResponse.json(
      buildResponse(state, `Now Playing: ${state.songs[state.currentSong]}`),
      { status: 200 }
    );
  }

  if (action === "previous") {
    if (state.currentSong < 0 || state.currentSong >= state.songs.length) {
      state.currentSong = state.songs.length - 1;
    } else {
      state.currentSong =
        (state.currentSong - 1 + state.songs.length) % state.songs.length;
    }

    return NextResponse.json(
      buildResponse(state, `Now Playing: ${state.songs[state.currentSong]}`),
      { status: 200 }
    );
  }

  return NextResponse.json(
    buildResponse(state, "Invalid action! Use 'play', 'next', or 'previous'."),
    { status: 400 }
  );
}
