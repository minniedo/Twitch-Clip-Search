const clientId = "ex0nl1oi2evqudpczpp3n1up89ib3z"; 
const accessToken = "n4dn7i62a18bg96yi3vlow5zyq65oy"; 
const startDate = "2025-09-01T00:00:00Z"; 
const endDate = new Date().toISOString();
const clipsCache = {};

// ==================== API FUNCTIONS ====================
async function getBroadcasterId(streamerName) {
  const response = await fetch(`https://api.twitch.tv/helix/users?login=${streamerName}`, {
    headers: {
      "Client-ID": clientId,
      "Authorization": `Bearer ${accessToken}`
    }
  });
  const data = await response.json();
  console.log("Raw broadcaster response:", data);
  return data.data.length ? data.data[0].id : null;
}

async function getAllClipsInChunks(broadcasterId, startDate, endDate) {
  let allClips = [];
  let currentStart = new Date(startDate);
  let currentEnd = new Date(startDate);

  while (currentStart < new Date(endDate)) {
    // Move end date one month forward
    currentEnd = new Date(currentStart);
    currentEnd.setMonth(currentEnd.getMonth() + 1);

    // Make sure we don’t go past the final endDate
    if (currentEnd > new Date(endDate)) {
      currentEnd = new Date(endDate);
    }

    console.log(
      `Fetching clips from ${currentStart.toISOString()} → ${currentEnd.toISOString()}`
    );

    const chunkClips = await getClipsForRange(
      broadcasterId,
      currentStart.toISOString(),
      currentEnd.toISOString()
    );

    allClips = allClips.concat(chunkClips);

    // Advance to next chunk
    currentStart = new Date(currentEnd.getTime() + 1);
  }

  console.log("Total clips fetched across all chunks:", allClips.length);
  return allClips;
}

// Helper: fetch clips for a single range (with pagination inside)
async function getClipsForRange(broadcasterId, startDate, endDate) {
  let allClips = [];
  let cursor = null;

  do {
    const url = new URL("https://api.twitch.tv/helix/clips");
    url.searchParams.append("broadcaster_id", broadcasterId);
    url.searchParams.append("first", "100");
    url.searchParams.append("started_at", startDate);
    url.searchParams.append("ended_at", endDate);
    if (cursor) url.searchParams.append("after", cursor);

    const response = await fetch(url, {
      headers: {
        "Client-ID": clientId,
        "Authorization": `Bearer ${accessToken}`,
      },
    });

    const data = await response.json();
    console.log(
      `Fetched ${data.data.length} clips in this page (${startDate} → ${endDate})`
    );

    allClips = allClips.concat(data.data);
    cursor = data.pagination?.cursor || null;
  } while (cursor);

  return allClips;
}


// ==================== PAGE HANDLING ====================
const searchPage = document.getElementById("search-page");
const resultsPage = document.getElementById("results-page");
const searchResultsDiv = document.getElementById("search-results");
const clipsContainer = document.getElementById("clipsContainer");
const backButton = document.getElementById("backButton");

// ==================== SEARCH BUTTON ====================
document.getElementById("searchButton").addEventListener("click", async () => {
  const streamerName = document.getElementById("streamerBox").value.trim();
  const keyword = document.getElementById("keywordBox").value.trim().toLowerCase();
  searchResultsDiv.innerHTML = "Loading...";

  const broadcasterId = await getBroadcasterId(streamerName);
  if (!broadcasterId) {
    searchResultsDiv.innerHTML = "<p>Streamer not found!</p>";
    return;
  }

  
  let clips;

  if (clipsCache[broadcasterId]) {
    console.log("Using cached clips for streamer:", streamerName);
    clips = clipsCache[broadcasterId];
  } else {
    console.log("Fetching clips from Twitch API…");
    clips = await getAllClipsInChunks(broadcasterId, startDate, endDate);
    clipsCache[broadcasterId] = clips; // save to cache
  }
console.log("Really ALL clips fetched:", clips.length);
  // Exact phrase filter (substring match)
  if (keyword) {
    const beforeCount = clips.length;
    clips = clips.filter(clip =>
      clip.title.toLowerCase().includes(keyword)
    );
    console.log(`Filtered ${beforeCount} clips → ${clips.length} clips after keyword "${keyword}"`);
  }

  if (!clips || clips.length === 0) {
    searchResultsDiv.innerHTML = "<p>No clips found.</p>";
    return;
  }

  // Clear previous results
  clipsContainer.innerHTML = "";

  // Loop through all clips
  clips.forEach(c => console.log("Title:", c.title));

  clips.forEach((clip) => {
    const clipDiv = document.createElement("div");
    clipDiv.className = "clip";

    clipDiv.innerHTML = `
      <a href="${clip.url}" target="_blank">
        <img src="${clip.thumbnail_url}" alt="${clip.title}" />
      </a>
      <p>${clip.title}</p>
    `;

    clipsContainer.appendChild(clipDiv);
  });

  // Show results page, hide search page
  searchPage.style.display = "none";
  resultsPage.style.display = "block";
});

// ==================== BACK BUTTON ====================
backButton.addEventListener("click", () => {
  resultsPage.style.display = "none";
  searchPage.style.display = "block";

  clipsContainer.innerHTML = "";
  searchResultsDiv.innerHTML = "";

  document.getElementById("streamerBox").value = "";
  document.getElementById("keywordBox").value = "";
});
