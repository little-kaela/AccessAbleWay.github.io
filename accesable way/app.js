const DIRECTORY_URL = "./omaha_businesses_glide.csv";
const REPORT_LIFETIME_HOURS = 72;
const CARD_IMAGE_FALLBACK = "./accessableway_thumbnail_long.png";
const PHOTO_BUCKET = "community-photos";
const MAX_COMMUNITY_PHOTOS = 3;
const MAX_COMMUNITY_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const ACCESSIBILITY_FEATURES = [
  "Step-free entrance",
  "Wheelchair ramp",
  "Accessible restroom",
  "Accessible parking",
  "Automatic door",
  "Elevator",
  "Wide aisles",
  "Wheelchair seating",
];
const LISTING_ISSUE_TYPES = [
  "Incorrect business name",
  "Incorrect address or location",
  "Business closed or moved",
  "Incorrect phone, website, or contact information",
  "Incorrect category or other details",
  "Accessibility information is incorrect",
  "Duplicate listing",
  "Other",
];
const STORAGE_KEYS = {
  ratings: "openway-omaha-ratings-v1",
  reports: "openway-omaha-reports-v1",
  favorites: "openway-omaha-favorites-v1",
  textSize: "accessable-way-text-size-v1",
};
const FALLBACK_PLACES = [
  { id: "sample-archetype", name: "Archetype Coffee", category: "Coffee", address: "3926 Farnam Street, Omaha, NE", city: "Omaha", status: "Accessible", lat: 41.257917, lon: -95.973071 },
  { id: "sample-legend", name: "Legend Comics & Coffee", category: "Books", address: "6068 Maple Street, Omaha, NE", city: "Omaha", status: "Accessible", lat: 41.285202, lon: -96.006928 },
  { id: "sample-roast", name: "ROAST Coffeehouse", category: "Cafe", address: "1904 South 67th Street, Omaha, NE", city: "Omaha", status: "Accessible", lat: 41.241402, lon: -96.014837 },
  { id: "sample-benson-library", name: "Benson Branch Library", category: "Library", address: "6015 Binney Street, Omaha, NE", city: "Omaha", status: "Accessible", lat: 41.2832, lon: -96.0078 },
  { id: "sample-spielbound", name: "Spielbound", category: "Cafe", address: "3229 Harney Street, Omaha, NE", city: "Omaha", status: "Accessible", lat: 41.256499, lon: -95.961202 },
  { id: "sample-common-grounds", name: "Common Grounds", category: "Cafe", address: "1600 Dodge Street, Omaha, NE", city: "Omaha", status: "Unknown", lat: 41.258926, lon: -95.938006 },
];
const CATEGORY_MATCHES = {
  food: ["restaurant", "fast food", "cafe", "coffee", "bakery", "bar", "pub", "food", "ice cream", "confectionery"],
  coffee: ["cafe", "coffee", "bakery", "tea", "restaurant"],
  outdoors: ["park", "garden", "playground", "nature", "campground", "recreation", "sports", "trail"],
  culture: ["museum", "art", "gallery", "theatre", "theater", "cinema", "music", "library", "historic", "culture"],
  shopping: ["shop", "store", "market", "clothes", "clothing", "books", "department", "mall", "supermarket", "gift", "boutique", "fashion", "shoes", "accessories", "jewelry", "electronics", "hardware", "variety"],
  grocery: ["grocery", "supermarket", "convenience", "greengrocer", "food market", "butcher"],
  clothing: ["clothes", "clothing", "apparel", "fashion", "shoes", "boutique"],
  entertainment: ["cinema", "theatre", "theater", "music venue", "events venue", "nightclub", "casino", "bowling", "arcade", "amusement", "games", "video games"],
  community: ["library", "community", "social facility", "place of worship", "government", "civic", "arts"],
};
const CATEGORY_ICONS = {
  food: "◒", cafe: "☕", coffee: "☕", culture: "✳", arts: "✳", outdoors: "⌁",
  park: "☼", library: "▤", shopping: "◈", restaurant: "♨", books: "▧",
  default: "✳",
};

const state = {
  places: [],
  ratings: {},
  reports: [],
  query: "",
  filter: "all",
  activeView: "explore",
  selectedRating: 0,
  activePlaceId: null,
  ratingExtrasAvailable: null,
  userLocation: null,
  textSize: 16,
};

const supabaseSettings = window.ACCESSABLE_SUPABASE || {};
const hasSupabaseConfig = Boolean(supabaseSettings.url && supabaseSettings.anonKey);
const supabaseClient = hasSupabaseConfig && window.supabase
  ? window.supabase.createClient(supabaseSettings.url, supabaseSettings.anonKey)
  : null;
if (hasSupabaseConfig && !supabaseClient) {
  console.error("Supabase is configured, but its client library did not load.");
}

const mapState = {
  community: null,
  placeMarkers: null,
  reportMarkers: null,
};

const elements = {
  grid: document.querySelector("#places-grid"),
  search: document.querySelector("#place-search"),
  fontSizeToggle: document.querySelector("#font-size-toggle"),
  fontSizePanel: document.querySelector("#font-size-panel"),
  fontSizeRange: document.querySelector("#font-size-range"),
  fontSizeValue: document.querySelector("#font-size-value"),
  fontSizeReset: document.querySelector("#font-size-reset"),
  distanceButton: document.querySelector("#distance-button"),
  distanceButtonLabel: document.querySelector("#distance-button-label"),
  distanceStatus: document.querySelector("#distance-status"),
  resultsTitle: document.querySelector("#results-title"),
  resultsSubtitle: document.querySelector("#results-subtitle"),
  mapCanvas: document.querySelector("#map-canvas"),
  reportList: document.querySelector("#report-list"),
  reportCount: document.querySelector("#report-count"),
  detailDialog: document.querySelector("#detail-dialog"),
  detailContent: document.querySelector("#detail-content"),
  reportDialog: document.querySelector("#report-dialog"),
  reportForm: document.querySelector("#report-form"),
  placeRequestDialog: document.querySelector("#place-request-dialog"),
  placeRequestForm: document.querySelector("#place-request-form"),
  listingIssueDialog: document.querySelector("#listing-issue-dialog"),
  listingIssueForm: document.querySelector("#listing-issue-form"),
  listingIssueBusiness: document.querySelector("#listing-issue-business"),
  surveyForm: document.querySelector("#website-survey-form"),
  photo: document.querySelector("#report-photo"),
  photoName: document.querySelector("#photo-name"),
  reportLatitude: document.querySelector("#report-latitude"),
  reportLongitude: document.querySelector("#report-longitude"),
  reportLocation: document.querySelector("#report-location"),
  reportLocationHelp: document.querySelector("#report-location-help"),
  toast: document.querySelector("#toast"),
};

function readStorage(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch (error) {
    console.error(`Could not read ${key} from local storage.`, error);
    showToast("Saved data could not be read. You can still explore places.");
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Could not save ${key} to local storage.`, error);
    showToast("This change could not be saved on this device.");
    return false;
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        value += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(value);
      value = "";
    } else if (char === "\n") {
      row.push(value.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  if (value.length || row.length) {
    row.push(value.replace(/\r$/, ""));
    rows.push(row);
  }
  if (rows.length < 2) throw new Error("The Omaha places directory did not contain any rows.");
  const headers = rows.shift();
  return rows.filter((item) => item.length >= headers.length).map((item) => {
    const record = Object.fromEntries(headers.map((header, index) => [header, item[index] || ""]));
    const city = record.city.trim().length > 2 ? record.city.trim() : "Omaha area";
    const street = record.street.trim().length > 4 ? record.street.trim() : "";
    const address = street
      ? [
      street,
      record.city.trim().length > 2 ? record.city : "",
      [record.state, record.zip].filter(Boolean).join(" "),
      ].filter(Boolean).join(", ")
      : /^(?:NE|Nebraska)(?:\s+\d{5})?$/i.test(record.full_address.trim())
        ? ""
        : record.full_address;
    return {
      id: record.business_id,
      name: record.name,
      category: record.category || "Local place",
      address,
      city,
      status: normalizeStatus(record.wheelchair_status),
      description: record.wheelchair_description,
      lat: parseFloat(record.lat),
      lon: parseFloat(record.lon),
      website: record.website,
      phone: record.phone,
    };
  }).filter((place) => place.id && place.name);
}

function normalizeStatus(status) {
  const normalized = (status || "").trim().toLowerCase();
  if (normalized === "accessible") return "Accessible (listed)";
  if (normalized.includes("partial")) return "Partially accessible (listed)";
  if (normalized.includes("not accessible")) return "Not accessible (listed)";
  return "No access information";
}

async function loadPlaces() {
  try {
    const response = await fetch(DIRECTORY_URL);
    if (!response.ok) throw new Error(`The local directory returned ${response.status}.`);
    const csv = await response.text();
    state.places = parseCsv(csv);
  } catch (error) {
    console.error("Could not load the Omaha places directory.", error);
    state.places = FALLBACK_PLACES;
    showToast("Showing a small starter list; run the app with its local CSV to browse the full directory.");
  }
  renderPlaces();
  renderMap();
}

async function loadRatings() {
  if (!hasSupabaseConfig) {
    state.ratings = readStorage(STORAGE_KEYS.ratings, {});
    return;
  }
  if (!supabaseClient) {
    showToast("Supabase could not be initialized. Check your connection and configuration.");
    return;
  }

  let result;
  let ratingExtrasAvailable = false;
  try {
    result = await supabaseClient
      .from("ratings")
      .select("place_id, rating, note, photo_paths, features, created_at")
      .order("created_at", { ascending: true });
    if (result.error && ["42703", "PGRST204"].includes(result.error.code) && /(photo_paths|features)/i.test(result.error.message || "")) {
      result = await supabaseClient
        .from("ratings")
        .select("place_id, rating, note, created_at")
        .order("created_at", { ascending: true });
    } else if (!result.error) {
      ratingExtrasAvailable = true;
    }
  } catch (error) {
    console.error("Could not load shared ratings from Supabase.", error);
    showToast("Community ratings could not be loaded. Please try again later.");
    return;
  }

  if (result.error) {
    console.error("Could not load shared ratings from Supabase.", result.error);
    showToast("Community ratings could not be loaded. Please try again later.");
    return;
  }

  state.ratingExtrasAvailable = ratingExtrasAvailable;
  state.ratings = (result.data || []).reduce((ratings, entry) => {
    if (!ratings[entry.place_id]) ratings[entry.place_id] = [];
    ratings[entry.place_id].push({
      rating: entry.rating,
      note: entry.note,
      photo_paths: entry.photo_paths || [],
      features: entry.features || [],
      date: entry.created_at,
    });
    return ratings;
  }, {});
}

async function loadReports() {
  if (!hasSupabaseConfig) {
    const storedReports = readStorage(STORAGE_KEYS.reports, []);
    const reports = Array.isArray(storedReports) ? storedReports : [];
    state.reports = reports.filter(isActiveReport);
    if (state.reports.length !== reports.length) writeStorage(STORAGE_KEYS.reports, state.reports);
    return;
  }
  if (!supabaseClient) {
    showToast("Supabase could not be initialized. Community reports are unavailable.");
    return;
  }

  let result;
  try {
    result = await supabaseClient
      .from("reports")
      .select("id, latitude, longitude, type, location, note, created_at, expires_at")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
  } catch (error) {
    console.error("Could not load community reports from Supabase.", error);
    showToast("Community reports could not be loaded. Please try again later.");
    return;
  }

  if (result.error) {
    console.error("Could not load community reports from Supabase.", result.error);
    showToast("Community reports could not be loaded. Check that the reports table is set up.");
    return;
  }

  state.reports = (result.data || []).map((report) => ({
    id: report.id,
    latitude: report.latitude === null || report.latitude === undefined ? null : Number(report.latitude),
    longitude: report.longitude === null || report.longitude === undefined ? null : Number(report.longitude),
    type: report.type,
    location: report.location,
    note: report.note,
    createdAt: report.created_at,
    expiresAt: report.expires_at,
  })).filter(isActiveReport);
}

function safeText(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function getRatings() {
  return state.ratings;
}

function getPhotoFiles(formData) {
  return formData.getAll("photos").filter((file) => file instanceof File && file.size > 0);
}

function validatePhotoFiles(files) {
  if (files.length > MAX_COMMUNITY_PHOTOS) {
    showToast(`Choose up to ${MAX_COMMUNITY_PHOTOS} photos.`);
    return false;
  }
  for (const file of files) {
    if (!Object.prototype.hasOwnProperty.call(PHOTO_EXTENSIONS, file.type)) {
      showToast("Photos must be JPG, PNG, or WebP images.");
      return false;
    }
    if (file.size > MAX_COMMUNITY_PHOTO_BYTES) {
      showToast("Each photo must be 5 MB or smaller.");
      return false;
    }
  }
  return true;
}

async function uploadCommunityPhotos(files, folder) {
  if (!files.length) return [];
  if (!supabaseClient) {
    showToast("Photo uploads require the shared Supabase database.");
    return null;
  }
  if (!state.ratingExtrasAvailable) {
    showToast(state.ratingExtrasAvailable === false
      ? "Run the updated Supabase schema before uploading photos or access features."
      : "Could not verify the photo schema. Reload the page and try again.");
    return null;
  }

  const paths = [];
  for (const file of files) {
    const path = `${folder}/${crypto.randomUUID()}.${PHOTO_EXTENSIONS[file.type]}`;
    const { error } = await supabaseClient.storage.from(PHOTO_BUCKET).upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
    if (error) throw error;
    paths.push(path);
  }
  return paths;
}

function communityPhotoUrl(path) {
  if (!supabaseClient || typeof path !== "string" || !/^ratings\/[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(path)) return "";
  const { data } = supabaseClient.storage.from(PHOTO_BUCKET).getPublicUrl(path);
  return data && data.publicUrl ? data.publicUrl : "";
}

function getCommunityPhotoUrls(placeId) {
  return (getRatings()[placeId] || [])
    .flatMap((entry) => Array.isArray(entry.photo_paths) ? entry.photo_paths : [])
    .map(communityPhotoUrl)
    .filter(Boolean);
}

function renderBusinessGallery(place) {
  const photos = getCommunityPhotoUrls(place.id);
  const mainPhoto = photos[0]
    ? `<img src="${safeText(photos[0])}" alt="${safeText(`${place.name} community photo 1`)}">`
    : "";
  const thumbnails = Array.from({ length: 5 }, (_, slot) => {
    const index = slot + 1;
    const url = photos[index];
    return url
      ? `<button class="business-photo" type="button" data-photo-index="${index}" data-photo-url="${safeText(url)}" aria-label="Show community photo ${index + 1}"><img src="${safeText(url)}" alt="" loading="lazy"></button>`
      : `<div class="business-photo business-photo-placeholder" aria-hidden="true"></div>`;
  }).join("");
  const lastTile = photos.length > 6
    ? `<button class="business-photo photo-more" type="button" data-photo-next data-photo-urls="${safeText(JSON.stringify(photos))}" data-next-index="6" aria-label="Show more community photos">+${photos.length - 6}</button>`
    : `<button class="business-photo business-photo-add" type="button" data-add-photo aria-label="Add photos with your rating">+</button>`;
  return `
    <div class="business-gallery">
      <div class="business-photo business-photo-main${photos.length ? "" : " business-photo-placeholder"}">${mainPhoto}</div>
      <div class="business-photo-thumbnails">${thumbnails}${lastTile}</div>
    </div>`;
}

function renderFeatureSummary(placeId) {
  const counts = new Map(ACCESSIBILITY_FEATURES.map((feature) => [feature, 0]));
  (getRatings()[placeId] || []).forEach((entry) => {
    (Array.isArray(entry.features) ? entry.features : []).forEach((feature) => {
      if (counts.has(feature)) counts.set(feature, counts.get(feature) + 1);
    });
  });
  const reported = [...counts.entries()].filter(([, count]) => count > 0);
  return reported.length
    ? `<div class="feature-chips">${reported.map(([feature, count]) => `<span class="feature-chip">${safeText(feature)}<small>${count}</small></span>`).join("")}</div>`
    : `<p class="feature-empty">No accessibility features reported yet.</p>`;
}

function renderRatingRows(placeId) {
  const entries = [...(getRatings()[placeId] || [])].reverse();
  return entries.length
    ? entries.map((entry) => `
      <article class="business-review">
        <div class="business-review-heading"><span aria-hidden="true">★</span><strong>${Number(entry.rating)}/5</strong><span>User</span></div>
        <p>${entry.note ? safeText(entry.note) : "No written note was added."}</p>
      </article>`).join("")
    : `<p class="feature-empty">No ratings yet. Your perspective can help someone plan.</p>`;
}

function reportsForPlace(place) {
  const normalizeAddress = (address) => String(address || "")
    .split(",")[0]
    .toLowerCase()
    .replace(/\bst\b/g, "street")
    .replace(/\bave\b/g, "avenue")
    .replace(/\brd\b/g, "road")
    .replace(/\bblvd\b/g, "boulevard")
    .replace(/\bdr\b/g, "drive")
    .replace(/\bct\b/g, "court")
    .replace(/\bln\b/g, "lane")
    .replace(/\bpkwy\b/g, "parkway")
    .replace(/\bhwy\b/g, "highway")
    .replace(/[^a-z0-9]/g, "");
  const placeAddress = normalizeAddress(place.address);
  const hasCoordinates = Number.isFinite(place.lat) && Number.isFinite(place.lon);
  return getReports().filter(isActiveReport).filter((report) => {
    const sameAddress = placeAddress && normalizeAddress(report.location) === placeAddress;
    const sameCoordinates = hasCoordinates
      && Number(report.latitude) === place.lat
      && Number(report.longitude) === place.lon;
    return sameAddress || sameCoordinates;
  }).sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime());
}

function renderPlaceReports(place) {
  const reports = reportsForPlace(place);
  return `
    <section class="business-roadblocks" aria-labelledby="business-roadblocks-title">
      <h3 class="business-section-title" id="business-roadblocks-title">Active roadblocks</h3>
      ${reports.length
        ? reports.map((report) => `
          <article class="business-roadblock">
            <strong>${safeText(report.type)}</strong>
            <p>${safeText(report.location)}${report.note ? ` · ${safeText(report.note)}` : ""}</p>
            <small>Reported ${safeText(new Date(report.createdAt).toLocaleString())}</small>
          </article>`).join("")
        : `<p class="feature-empty">No active roadblock reports for this location.</p>`}
      <button class="outline-button detail-roadblock-open" type="button" data-roadblock-place-id="${safeText(place.id)}" aria-label="Report a roadblock at ${safeText(place.name)}">＋ Report a roadblock here</button>
    </section>`;
}

function getReports() {
  return state.reports;
}

function getFavorites() {
  return readStorage(STORAGE_KEYS.favorites, []);
}

function categoryIcon(place) {
  const category = `${place.category} ${place.name}`.toLowerCase();
  const match = Object.keys(CATEGORY_ICONS).find((key) => key !== "default" && hasCategory(category, [key]));
  return CATEGORY_ICONS[match] || CATEGORY_ICONS.default;
}

function hasCategory(text, keywords) {
  return keywords.some((keyword) => new RegExp(`(^|[^a-z0-9])${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i").test(text));
}

function accessClass(status) {
  if (status.startsWith("Accessible")) return "known";
  if (status.startsWith("Partially")) return "partial";
  if (status.startsWith("Not accessible")) return "no";
  return "unknown";
}

function ratingsSummary(placeId) {
  const entries = getRatings()[placeId] || [];
  if (!entries.length) return { count: 0, average: 0 };
  const average = entries.reduce((sum, entry) => sum + Number(entry.rating), 0) / entries.length;
  return { count: entries.length, average };
}

function distanceFromUser(place) {
  if (!state.userLocation || !Number.isFinite(place.lat) || !Number.isFinite(place.lon)) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDifference = radians(place.lat - state.userLocation.latitude);
  const longitudeDifference = radians(place.lon - state.userLocation.longitude);
  const startLatitude = radians(state.userLocation.latitude);
  const endLatitude = radians(place.lat);
  const haversine = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(startLatitude) * Math.cos(endLatitude) * Math.sin(longitudeDifference / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function formatDistanceFromUser(place) {
  const distance = distanceFromUser(place);
  if (distance === null) return "";
  return distance < 0.1 ? "<0.1 mi" : `${distance.toFixed(1)} mi`;
}

function updateDistanceDisplay() {
  const enabled = Boolean(state.userLocation);
  elements.distanceButton.setAttribute("aria-pressed", String(enabled));
  elements.distanceButtonLabel.textContent = enabled ? "Hide distances" : "Show distance from me";
  elements.distanceStatus.textContent = enabled
    ? "Distances are approximate and your location isn’t saved."
    : "Your location is used only to calculate distances on this page and isn’t saved.";
  renderPlaces();
}

function toggleDistanceDisplay() {
  if (state.userLocation) {
    state.userLocation = null;
    updateDistanceDisplay();
    return;
  }
  if (!navigator.geolocation) {
    showToast("This browser does not support location sharing.");
    return;
  }

  elements.distanceButton.disabled = true;
  elements.distanceButtonLabel.textContent = "Finding you…";
  navigator.geolocation.getCurrentPosition(
    (position) => {
      state.userLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      elements.distanceButton.disabled = false;
      updateDistanceDisplay();
    },
    (error) => {
      elements.distanceButton.disabled = false;
      elements.distanceButtonLabel.textContent = "Show distance from me";
      if (error.code === error.PERMISSION_DENIED) {
        showToast("Location permission was denied. Allow location access in your browser to show distances.");
      } else if (error.code === error.TIMEOUT) {
        showToast("Your location couldn’t be found in time. Please try again.");
      } else {
        showToast("Your location is unavailable. Please try again.");
      }
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
  );
}

function isInFilter(place, filter) {
  const category = `${place.category} ${place.name}`.toLowerCase();
  if (filter === "all") return true;
  if (filter === "known") return place.status !== "No access information";
  if (filter === "food") return hasCategory(category, CATEGORY_MATCHES.food);
  if (filter === "outdoors") return hasCategory(place.category.toLowerCase(), CATEGORY_MATCHES.outdoors);
  if (filter === "culture") return hasCategory(category, CATEGORY_MATCHES.culture);
  if (["shopping", "grocery", "clothing", "entertainment"].includes(filter)) {
    return hasCategory(place.category.toLowerCase(), CATEGORY_MATCHES[filter]);
  }
  return true;
}

function getFilteredPlaces() {
  const query = normalizeSearchText(state.query);
  return state.places.filter((place) => {
    const searchable = normalizeSearchText(`${place.name} ${place.category} ${place.address} ${place.city}`);
    return (!query || searchable.includes(query)) && isInFilter(place, state.filter);
  });
}

function normalizeSearchText(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function distanceFromDowntown(place) {
  if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon)) return Infinity;
  return Math.hypot((place.lat - 41.2565) * 1.15, place.lon + 95.9345);
}

function prioritizePlaces(places) {
  return [...places].sort((a, b) => {
    const aAccessible = a.status.startsWith("Accessible") ? 1 : 0;
    const bAccessible = b.status.startsWith("Accessible") ? 1 : 0;
    const aCategory = `${a.category} ${a.name}`.toLowerCase();
    const bCategory = `${b.category} ${b.name}`.toLowerCase();
    const aRelevant = ["food", "outdoors", "culture", "shopping", "grocery", "clothing", "entertainment", "community"].some((key) => hasCategory(aCategory, CATEGORY_MATCHES[key]));
    const bRelevant = ["food", "outdoors", "culture", "shopping", "grocery", "clothing", "entertainment", "community"].some((key) => hasCategory(bCategory, CATEGORY_MATCHES[key]));
    const aCoffee = hasCategory(aCategory, CATEGORY_MATCHES.coffee);
    const bCoffee = hasCategory(bCategory, CATEGORY_MATCHES.coffee);
    const aRank = aAccessible * 3 + (aRelevant ? 2 : 0) + (aCoffee ? 1 : 0);
    const bRank = bAccessible * 3 + (bRelevant ? 2 : 0) + (bCoffee ? 1 : 0);
    return bRank - aRank || distanceFromDowntown(a) - distanceFromDowntown(b);
  });
}

function renderPlaceCard(place, index) {
  const rating = ratingsSummary(place.id);
  const favorites = getFavorites();
  const favorite = favorites.includes(place.id);
  const thumbnail = getCommunityPhotoUrls(place.id)[0] || CARD_IMAGE_FALLBACK;
  const ratingLabel = rating.count
    ? `<span class="rating-mini"><span class="star" aria-hidden="true">★</span>${rating.average.toFixed(1)} <span class="note-count">(${rating.count})</span></span>`
    : `<span class="rating-mini muted-rating">No ratings yet</span>`;
  const address = place.address || `${place.city || "Omaha area"} · Address not listed`;
  const distance = formatDistanceFromUser(place);
  const placeCoordinatesAvailable = Number.isFinite(place.lat) && Number.isFinite(place.lon);
  return `
    <article class="place-card" tabindex="0" role="button" aria-label="View ${safeText(place.name)} details" data-place-id="${safeText(place.id)}">
      <div class="place-art tone-${index % 6} has-photo">
        <img class="place-card-image" src="${safeText(thumbnail)}" alt="" loading="lazy" decoding="async">
        <span class="place-category">${safeText(place.category)}</span>
        <button class="favorite-button ${favorite ? "saved" : ""}" data-favorite-id="${safeText(place.id)}" aria-label="${favorite ? "Remove from" : "Save to"} favorites" aria-pressed="${favorite}">${favorite ? "♥" : "♡"}</button>
      </div>
      <div class="place-info">
        <div class="place-title-row"><h3 title="${safeText(place.name)}">${safeText(place.name)}</h3>${ratingLabel}</div>
        <p class="place-address">${safeText(address)}</p>
        <div class="place-meta"><span class="note-count">${rating.count ? (supabaseClient ? "Community ratings" : "Saved on this device") : "Add your perspective"}</span>${distance ? `<span class="place-distance">${distance} away</span>` : ""}</div>
        <button class="card-roadblock-button" type="button" data-roadblock-place-id="${safeText(place.id)}" aria-label="Report a roadblock at ${safeText(place.name)}" ${placeCoordinatesAvailable ? "" : "data-no-map-pin"}>＋ Report a roadblock here</button>
      </div>
    </article>`;
}

function renderPlaces() {
  const places = prioritizePlaces(getFilteredPlaces());
  elements.grid.classList.toggle("search-results", Boolean(state.query));
  const displayPlaces = (state.query || state.filter !== "all" ? places : places.slice(0, 9));
  if (!displayPlaces.length) {
    elements.grid.innerHTML = `<div class="empty-state"><strong>No places found just yet</strong><p>Try a different search or clear your filters.</p><button class="text-button clear-filters">Clear search and filters <span aria-hidden="true">→</span></button></div>`;
  } else {
    elements.grid.innerHTML = displayPlaces.slice(0, 30).map(renderPlaceCard).join("");
  }
  if (state.query) {
    elements.resultsTitle.textContent = `${places.length} ${places.length === 1 ? "place" : "places"} for “${state.query}”`;
    elements.resultsSubtitle.textContent = "Directory listings are not a guarantee of current access.";
  } else if (state.filter !== "all") {
    elements.resultsTitle.textContent = state.filter === "known" ? "Places with listed access information" : `${filterTitle(state.filter)} around Omaha`;
    elements.resultsSubtitle.textContent = `${places.length} directory ${places.length === 1 ? "listing" : "listings"} match this filter.`;
  } else {
    elements.resultsTitle.textContent = "Places to get you started";
    elements.resultsSubtitle.textContent = "Local listings with room for your perspective.";
  }
}

function filterTitle(filter) {
  return ({
    food: "Food & drink",
    outdoors: "Outdoors",
    culture: "Arts & culture",
    shopping: "Shopping",
    grocery: "Grocery",
    clothing: "Clothing",
    entertainment: "Entertainment",
  })[filter] || filter;
}

function isActiveReport(report) {
  const expiresAt = new Date(report.expiresAt).getTime();
  const latitude = Number(report.latitude);
  const longitude = Number(report.longitude);
  const hasNoCoordinates = (report.latitude === null || report.latitude === undefined)
    && (report.longitude === null || report.longitude === undefined);
  const hasCoordinates = Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
  return Number.isFinite(expiresAt) && expiresAt > Date.now() && (hasNoCoordinates || hasCoordinates);
}

function initializeCommunityMap() {
  if (mapState.community) return true;
  if (!window.L || !window.L.markerClusterGroup) {
    elements.mapCanvas.textContent = "The interactive map could not load. Check your internet connection and reload.";
    showToast("The map service could not be loaded.");
    return false;
  }

  mapState.community = window.L.map(elements.mapCanvas, { scrollWheelZoom: false }).setView([41.2565, -95.9345], 12);
  window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(mapState.community);
  mapState.placeMarkers = window.L.markerClusterGroup({
    chunkedLoading: true,
    maxClusterRadius: 45,
    showCoverageOnHover: false,
  }).addTo(mapState.community);
  mapState.reportMarkers = window.L.layerGroup().addTo(mapState.community);
  return true;
}

function reportPopup(report) {
  const content = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = report.type;
  const location = document.createElement("p");
  location.textContent = report.location || "Pinned location";
  content.append(title, location);
  if (report.note) {
    const note = document.createElement("p");
    note.textContent = report.note;
    content.append(note);
  }
  const submitted = document.createElement("p");
  submitted.textContent = `Reported ${new Date(report.createdAt).toLocaleString()}`;
  content.append(submitted);
  return content;
}

function renderMap() {
  if (!initializeCommunityMap()) return;

  const places = state.places.filter((place) =>
    Number.isFinite(place.lat) && Number.isFinite(place.lon)
    && place.lat >= 41.19 && place.lat <= 41.33
    && place.lon >= -96.13 && place.lon <= -95.86,
  );
  const placeMarkers = prioritizePlaces(places).map((place) => {
    const marker = window.L.marker([place.lat, place.lon], {
      title: place.name,
      alt: `Place: ${place.name}`,
      icon: window.L.divIcon({
        className: "place-map-icon",
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      }),
    });
    marker.on("click", () => openPlace(place.id));
    return marker;
  });
  mapState.placeMarkers.clearLayers();
  mapState.placeMarkers.addLayers(placeMarkers);

  const reports = getReports().filter(isActiveReport);
  const pinnedReports = reports.filter((report) => Number.isFinite(report.latitude) && Number.isFinite(report.longitude));
  mapState.reportMarkers.clearLayers();
  pinnedReports.forEach((report) => {
    const marker = window.L.marker([report.latitude, report.longitude], {
      title: `${report.type}: ${report.location || "Pinned location"}`,
      alt: `Community report: ${report.type}`,
      icon: window.L.divIcon({
        className: "community-report-icon",
        html: "!",
        iconSize: [26, 26],
        iconAnchor: [13, 26],
      }),
    });
    marker.bindPopup(reportPopup(report));
    marker.addTo(mapState.reportMarkers);
  });

  elements.reportCount.textContent = String(reports.length);
  elements.reportList.innerHTML = reports.length
    ? reports.map((report) => `
      <article class="report-item">
        <span class="report-icon" aria-hidden="true">!</span>
        <div><h3>${safeText(report.type)}</h3>
        <p>${safeText(report.location || "Pinned map location")}${report.note ? ` · ${safeText(report.note)}` : ""}</p>
        <span class="report-meta">Reported ${safeText(new Date(report.createdAt).toLocaleString())}</span></div>
      </article>`).join("")
    : `<p class="report-list-empty">No active roadblock reports nearby. Share an address to help others plan.</p>`;
}

function openPlace(placeId) {
  const place = state.places.find((item) => item.id === placeId);
  if (!place) return;
  state.activePlaceId = placeId;
  state.selectedRating = 0;
  const summary = ratingsSummary(placeId);
  const placeDistance = formatDistanceFromUser(place);
  const distanceDescription = placeDistance ? `<p class="business-distance">${placeDistance} from you</p>` : "";
  const overallRating = summary.count
    ? `<div class="business-overall-rating"><span class="business-rating-stars" role="img" aria-label="${summary.average.toFixed(1)} out of 5 stars">${Array.from({ length: 5 }, (_, index) => {
      const score = summary.average - index;
      const fill = score >= 1 ? "filled" : score >= 0.5 ? "half" : "empty";
      return `<span class="business-rating-star ${fill}" aria-hidden="true">${fill === "empty" ? "☆" : "★"}</span>`;
    }).join("")}</span><strong>${summary.average.toFixed(1)}</strong><small>(${summary.count} ${summary.count === 1 ? "rating" : "ratings"})</small></div>`
    : `<p class="feature-empty">No ratings yet.</p>`;
  const description = place.description ? `<p class="business-description">${safeText(place.description)}</p>` : "";
  elements.detailContent.innerHTML = `
    <div class="business-detail">
      <div class="eyebrow small-eyebrow"><span class="eyebrow-line"></span> OMAHA PLACES DIRECTORY</div>
      ${renderBusinessGallery(place)}
      <div class="business-info-grid">
        <section class="business-overview" aria-labelledby="detail-title">
          <p class="detail-kicker">${safeText(place.category)}</p>
          <h2 id="detail-title">${safeText(place.name)}</h2>
          <p class="detail-address">${safeText(place.address || place.city || "Omaha area")} ${place.phone ? `· ${safeText(place.phone)}` : ""}</p>
          ${distanceDescription}
          ${overallRating}
          ${description}
          ${renderPlaceReports(place)}
          <h3 class="business-section-title">Accessibility features</h3>
          ${renderFeatureSummary(placeId)}
          <p class="feature-disclaimer">Features are community-reported and haven’t been independently verified.</p>
          <button class="text-button listing-issue-open" type="button">Report a listing issue <span aria-hidden="true">→</span></button>
        </section>
        <section class="business-ratings" aria-labelledby="business-ratings-title">
          <h3 class="business-section-title" id="business-ratings-title">Ratings</h3>
          <div class="business-review-list">${renderRatingRows(placeId)}</div>
          <button class="primary-button rate-business-open" type="button" aria-controls="review-form" aria-expanded="false">Rate this business <span aria-hidden="true">→</span></button>
          <form class="review-form" id="review-form" hidden>
            <h3>Rate this business</h3>
            <label id="rating-label">Your rating <span class="required">*</span></label>
            <div class="star-picker" role="group" aria-labelledby="rating-label">
              ${[1, 2, 3, 4, 5].map((rating) => `<button type="button" class="rating-star-button" data-rating="${rating}" aria-label="${rating} ${rating === 1 ? "star" : "stars"}" aria-pressed="false">★</button>`).join("")}
            </div>
            <label id="review-features-label">Accessibility features you noticed <span class="optional">(optional)</span></label>
            <div class="feature-picker" role="group" aria-labelledby="review-features-label">
              ${ACCESSIBILITY_FEATURES.map((feature) => `<label class="feature-option"><input type="checkbox" name="features" value="${safeText(feature)}"><span>${safeText(feature)}</span></label>`).join("")}
            </div>
            <label for="review-note">Access note <span class="optional">(optional)</span></label>
            <textarea id="review-note" name="note" rows="2" maxlength="240" placeholder="Share a helpful detail about your visit…"></textarea>
            <div class="photo-upload">
              <label for="review-photos">Add photos <span class="optional">(optional)</span></label>
              <input id="review-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple>
              <span class="upload-help">Up to 3 public photos, 5 MB each. JPG, PNG, or WebP.</span>
            </div>
            <button class="primary-button review-submit" type="submit">Save my rating <span aria-hidden="true">→</span></button>
          </form>
        </section>
      </div>
    </div>`;
  showAppDialog(elements.detailDialog);
}

async function addRating(placeId, rating, note, files, features) {
  if (supabaseClient && (files.length || features.length) && state.ratingExtrasAvailable !== true) {
    showToast(state.ratingExtrasAvailable === false
      ? "Run the updated Supabase schema before adding photos or accessibility features."
      : "Could not verify the photo schema. Reload the page and try again.");
    return;
  }
  if (!validatePhotoFiles(files)) return;
  const photoPaths = await uploadCommunityPhotos(files, "ratings");
  if (!photoPaths) return;
  const entry = { rating, note, photo_paths: photoPaths, features, date: new Date().toISOString() };

  if (supabaseClient) {
    const ratingData = {
      place_id: placeId,
      rating,
      note,
    };
    if (state.ratingExtrasAvailable) {
      ratingData.photo_paths = photoPaths;
      ratingData.features = features;
    }
    const { error } = await supabaseClient.from("ratings").insert(ratingData);
    if (error) {
      console.error("Could not save rating to Supabase.", error);
      showToast("Your rating could not be saved. Please try again.");
      return;
    }
  } else {
    if (hasSupabaseConfig) {
      showToast("Supabase is not ready, so your rating was not saved.");
      return;
    }
    const ratings = { ...getRatings() };
    ratings[placeId] = [...(ratings[placeId] || []), entry];
    if (!writeStorage(STORAGE_KEYS.ratings, ratings)) return;
    state.ratings = ratings;
  }

  if (supabaseClient) state.ratings[placeId] = [...(state.ratings[placeId] || []), entry];
  renderPlaces();
  openPlace(placeId);
  showToast(supabaseClient ? "Thanks for sharing with the community." : "Thanks! This rating is saved on this device.");
}

async function addReport(formData) {
  const location = String(formData.get("location") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const latitudeValue = String(formData.get("latitude") || "");
  const longitudeValue = String(formData.get("longitude") || "");
  if (!location || location.length > 100) {
    showToast("Enter the roadblock’s address before submitting.");
    return;
  }
  if (!type) {
    showToast("Choose a report type before submitting.");
    return;
  }
  const hasLatitude = Boolean(latitudeValue);
  const hasLongitude = Boolean(longitudeValue);
  if (hasLatitude !== hasLongitude) {
    showToast("The map location for this report is incomplete. Close the form and try again.");
    return;
  }
  const latitude = hasLatitude ? Number(latitudeValue) : null;
  const longitude = hasLongitude ? Number(longitudeValue) : null;
  if (hasLatitude && (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
    showToast("The map location for this report is invalid. Close the form and try again.");
    return;
  }

  const createdAt = new Date().toISOString();
  const report = {
    id: `report-${Date.now()}`,
    latitude,
    longitude,
    location,
    type,
    note: String(formData.get("note") || "").trim(),
    createdAt,
    expiresAt: new Date(Date.now() + REPORT_LIFETIME_HOURS * 60 * 60 * 1000).toISOString(),
  };

  if (supabaseClient) {
    const { error } = await supabaseClient.from("reports").insert({
      latitude,
      longitude,
      location: report.location,
      type,
      note: report.note,
    });
    if (error) {
      console.error("Could not save community report to Supabase.", error);
      showToast("Your report could not be saved. Check that the reports table is set up.");
      return;
    }
  } else {
    if (hasSupabaseConfig) {
      showToast("Supabase is not ready, so your report was not saved.");
      return;
    }
    const reports = [report, ...getReports()];
    if (!writeStorage(STORAGE_KEYS.reports, reports)) return;
  }

  state.reports = [report, ...getReports()];
  elements.reportForm.reset();
  elements.photoName.textContent = "";
  elements.reportDialog.close();
  renderMap();
  showToast(supabaseClient ? "Report shared with the community." : "Report saved on this device.");
}

async function addPlaceRequest(formData) {
  const name = String(formData.get("name") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const details = String(formData.get("details") || "").trim();
  const files = getPhotoFiles(formData);
  if (!name || !address) {
    showToast("Enter the place name and address before submitting.");
    return;
  }
  if (!validatePhotoFiles(files)) return;
  if (!supabaseClient) {
    showToast("Location requests can’t be sent until the Supabase database is set up.");
    return;
  }

  const photoPaths = await uploadCommunityPhotos(files, "requests");
  if (!photoPaths) return;
  const requestData = {
    name,
    address,
    details,
  };
  if (photoPaths.length) requestData.photo_paths = photoPaths;
  const { error } = await supabaseClient.from("place_requests").insert(requestData);
  if (error) {
    console.error("Could not save location request to Supabase.", error);
    showToast("Your request could not be saved. Check that the place_requests table is set up.");
    return;
  }

  elements.placeRequestForm.reset();
  elements.placeRequestDialog.close();
  showToast("Thanks! Your location request was sent for review.");
}

async function submitListingIssue(formData) {
  const place = state.places.find((item) => item.id === state.activePlaceId);
  const issueType = String(formData.get("issue_type") || "");
  const details = String(formData.get("details") || "").trim();

  if (!place || !LISTING_ISSUE_TYPES.includes(issueType) || details.length > 500) {
    showToast("Choose an issue type and check the report details.");
    return;
  }
  if (!supabaseClient) {
    showToast("Listing issues can’t be sent until the Supabase database is set up.");
    return;
  }

  const { error } = await supabaseClient.from("listing_issue_reports").insert({
    business_id: place.id,
    business_name: place.name,
    issue_type: issueType,
    details,
  });
  if (error) {
    console.error("Could not save listing issue report to Supabase.", error);
    showToast("Your report could not be saved. Check that the listing_issue_reports table is set up.");
    return;
  }

  elements.listingIssueForm.reset();
  elements.listingIssueDialog.close();
  showToast("Thanks for helping us keep the directory accurate.");
}

async function submitWebsiteSurvey(formData) {
  const easeRating = Number(formData.get("ease_rating"));
  const readabilityRating = Number(formData.get("readability_rating"));
  const task = String(formData.get("task") || "");
  const foundInfo = String(formData.get("found_info") || "");
  const assistiveTechnology = String(formData.get("assistive_technology") || "");
  const assistiveTechnologyExperience = String(formData.get("assistive_technology_experience") || "");
  const workedWell = String(formData.get("worked_well") || "").trim();
  const improvements = String(formData.get("improvements") || "").trim();
  const desiredFeatures = String(formData.get("desired_features") || "").trim();

  if (!Number.isInteger(easeRating) || easeRating < 1 || easeRating > 5
    || !Number.isInteger(readabilityRating) || readabilityRating < 1 || readabilityRating > 5
    || !task || !foundInfo || !assistiveTechnologyExperience) {
    showToast("Answer the required survey questions before submitting.");
    return;
  }
  if (!supabaseClient) {
    showToast("Survey responses can’t be saved until Supabase is connected.");
    return;
  }

  const { error } = await supabaseClient.from("website_feedback").insert({
    ease_rating: easeRating,
    readability_rating: readabilityRating,
    task,
    found_info: foundInfo,
    assistive_technology: assistiveTechnology,
    assistive_technology_experience: assistiveTechnologyExperience,
    worked_well: workedWell,
    improvements,
    desired_features: desiredFeatures,
  });
  if (error) {
    console.error("Could not save website survey response to Supabase.", error);
    showToast("Your feedback could not be saved. Check that the website_feedback table is set up.");
    return;
  }

  elements.surveyForm.reset();
  showToast("Thank you for helping us improve AccessAble Way.");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function moveToastTo(host) {
  const isOpen = elements.toast.matches(":popover-open");
  if (elements.toast.parentElement === host) return;
  if (isOpen) elements.toast.hidePopover();
  host.append(elements.toast);
  if (isOpen) elements.toast.showPopover();
}

function showToast(message) {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  clearTimeout(showToast.timeout);
  clearTimeout(showToast.closeTimeout);
  const activeDialog = [...document.querySelectorAll("dialog.app-dialog[open]")].pop();
  moveToastTo(activeDialog || document.body);
  if (!elements.toast.matches(":popover-open")) elements.toast.showPopover();
  requestAnimationFrame(() => elements.toast.classList.add("visible"));
  showToast.timeout = setTimeout(() => {
    elements.toast.classList.remove("visible");
    showToast.closeTimeout = setTimeout(() => {
      if (elements.toast.matches(":popover-open")) elements.toast.hidePopover();
      moveToastTo(document.body);
    }, 200);
  }, 3900);
}

function showAppDialog(dialog) {
  document.querySelectorAll("dialog[open]").forEach((openDialog) => {
    if (openDialog !== dialog) openDialog.close();
  });
  if (!dialog.open) dialog.showModal();
  if (elements.toast.matches(":popover-open")) moveToastTo(dialog);
}

function openRoadblockReport(place = null) {
  elements.reportForm.reset();
  elements.photoName.textContent = "";
  elements.reportLatitude.value = "";
  elements.reportLongitude.value = "";
  if (place) {
    elements.reportLocation.value = place.address || "";
    const hasCoordinates = Number.isFinite(place.lat) && Number.isFinite(place.lon);
    if (hasCoordinates) {
      elements.reportLatitude.value = String(place.lat);
      elements.reportLongitude.value = String(place.lon);
    }
    elements.reportLocationHelp.textContent = hasCoordinates
      ? `A map pin will be placed at ${place.name}.`
      : `No map coordinates are listed for ${place.name}; the address will appear in the report list without a pin.`;
  } else {
    elements.reportLocationHelp.textContent = "Enter the roadblock’s street address or nearest intersection. Address-only reports appear in the report list.";
  }
  showAppDialog(elements.reportDialog);
}

function setTextSize(size, { save = true } = {}) {
  const validSize = size === null || (Number.isInteger(size) && size >= 20 && size <= 32 && size % 2 === 0);
  if (!validSize) return;
  state.textSize = size || 16;
  document.documentElement.style.setProperty("--body-font-size", `${state.textSize}px`);
  document.documentElement.style.setProperty("--heading-font-size", `${Math.max(28, state.textSize * 1.25)}px`);
  elements.fontSizeRange.value = String(size || 20);
  elements.fontSizeValue.value = size ? `${size === 20 ? "Large" : size === 32 ? "XXL" : `${size}px`} (${size}px)` : "Default (16px)";
  elements.fontSizeRange.setAttribute("aria-valuetext", size ? `${size} pixels` : "Default, 16 pixels");
  if (save && !writeStorage(STORAGE_KEYS.textSize, size)) return;
}

function toggleFontSizePanel(forceOpen = null) {
  const open = forceOpen === null ? elements.fontSizePanel.hidden : forceOpen;
  elements.fontSizePanel.hidden = !open;
  elements.fontSizeToggle.setAttribute("aria-expanded", String(open));
  if (open) elements.fontSizeRange.focus();
}

const savedTextSize = readStorage(STORAGE_KEYS.textSize, null);
setTextSize(Number.isInteger(savedTextSize) ? savedTextSize : null, { save: false });

const menu = {
  toggle: document.querySelector(".menu-toggle"),
  panel: document.querySelector("#site-menu"),
  query: window.matchMedia("(max-width: 900px)"),
};

function isMenuOpen() {
  return document.body.classList.contains("menu-open");
}

function openMenu() {
  document.body.classList.add("menu-open");
  menu.toggle.setAttribute("aria-expanded", "true");
  menu.panel.querySelector(".menu-close").focus();
}

function closeMenu({ restoreFocus = false } = {}) {
  if (!isMenuOpen()) return;
  document.body.classList.remove("menu-open");
  menu.toggle.setAttribute("aria-expanded", "false");
  if (restoreFocus) menu.toggle.focus();
}

menu.toggle.addEventListener("click", () => (isMenuOpen() ? closeMenu() : openMenu()));
menu.query.addEventListener("change", (event) => {
  if (!event.matches) closeMenu();
});
menu.panel.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || !isMenuOpen()) return;
  const focusable = [...menu.panel.querySelectorAll("a[href], button:not([disabled])")];
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function switchView(view) {
  if (!["explore", "map", "survey"].includes(view)) return;
  closeMenu();
  state.activeView = view;
  document.querySelectorAll(".view-panel").forEach((panel) => {
    const active = panel.id === `${view}-view`;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (button.classList.contains("nav-link")) {
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  });
  document.querySelector("#topbar-context").textContent = ({
    explore: "Find your next stop",
    map: "Community access map",
    survey: "Website survey",
  })[view];
  if (view === "map") {
    renderMap();
    setTimeout(() => mapState.community?.invalidateSize(), 0);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-menu]")) {
    closeMenu({ restoreFocus: true });
    return;
  }
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    event.preventDefault();
    switchView(viewButton.dataset.view);
    return;
  }
  const filterButton = event.target.closest(".filter-chip");
  if (filterButton) {
    state.filter = filterButton.dataset.filter;
    document.querySelectorAll(".filter-chip").forEach((button) => {
      const selected = button === filterButton;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderPlaces();
    return;
  }
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) {
    event.stopPropagation();
    const favorites = getFavorites();
    const id = favoriteButton.dataset.favoriteId;
    const updated = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    if (writeStorage(STORAGE_KEYS.favorites, updated)) {
      renderPlaces();
      showToast(updated.includes(id) ? "Saved to your favorites." : "Removed from your favorites.");
    }
    return;
  }
  const placeCard = event.target.closest("[data-place-id]");
  const roadblockPlaceButton = event.target.closest("[data-roadblock-place-id]");
  if (roadblockPlaceButton) {
    event.preventDefault();
    event.stopPropagation();
    const place = state.places.find((item) => item.id === roadblockPlaceButton.dataset.roadblockPlaceId);
    if (!place) {
      showToast("Could not find this listing. Close and reopen the business page.");
      return;
    }
    openRoadblockReport(place);
    return;
  }
  if (placeCard) {
    openPlace(placeCard.dataset.placeId);
    return;
  }
  const addPhotoButton = event.target.closest("[data-add-photo]");
  if (addPhotoButton) {
    document.querySelector("#review-photos")?.click();
    return;
  }
  const morePhotosButton = event.target.closest("[data-photo-next]");
  if (morePhotosButton) {
    const urls = JSON.parse(morePhotosButton.dataset.photoUrls);
    const index = Number(morePhotosButton.dataset.nextIndex);
    const mainPhoto = morePhotosButton.closest(".business-gallery").querySelector(".business-photo-main img");
    if (urls[index] && mainPhoto) {
      mainPhoto.src = urls[index];
      mainPhoto.alt = `${document.querySelector("#detail-title").textContent} community photo ${index + 1}`;
      morePhotosButton.dataset.nextIndex = String(index + 1 >= urls.length ? 6 : index + 1);
    }
    return;
  }
  const thumbnail = event.target.closest("[data-photo-index]");
  if (thumbnail) {
    const mainPhoto = thumbnail.closest(".business-gallery").querySelector(".business-photo-main img");
    if (mainPhoto) {
      mainPhoto.src = thumbnail.dataset.photoUrl;
      mainPhoto.alt = `${document.querySelector("#detail-title").textContent} community photo ${Number(thumbnail.dataset.photoIndex) + 1}`;
    }
    return;
  }
  const ratingButton = event.target.closest("[data-rating]");
  if (ratingButton) {
    state.selectedRating = Number(ratingButton.dataset.rating);
    document.querySelectorAll(".star-picker [data-rating]").forEach((button) => {
      const selected = Number(button.dataset.rating) <= state.selectedRating;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-pressed", String(Number(button.dataset.rating) === state.selectedRating));
    });
    return;
  }
  const reportButton = event.target.closest(".report-open");
  if (reportButton) {
    openRoadblockReport();
    return;
  }
  const placeRequestButton = event.target.closest(".request-place-open");
  if (placeRequestButton) {
    showAppDialog(elements.placeRequestDialog);
    return;
  }
  const listingIssueButton = event.target.closest(".listing-issue-open");
  if (listingIssueButton) {
    const place = state.places.find((item) => item.id === state.activePlaceId);
    if (!place) {
      showToast("Could not find this listing. Close and reopen the business page.");
      return;
    }
    elements.listingIssueForm.reset();
    elements.listingIssueBusiness.textContent = place.name;
    showAppDialog(elements.listingIssueDialog);
    return;
  }
  const closeButton = event.target.closest("[data-close-dialog]");
  if (closeButton) closeButton.closest("dialog").close();
  if (event.target.closest(".clear-filters")) {
    state.query = "";
    state.filter = "all";
    elements.search.value = "";
    document.querySelectorAll(".filter-chip").forEach((button) => {
      const selected = button.dataset.filter === "all";
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderPlaces();
  }
});

document.addEventListener("error", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)
    || !image.classList.contains("place-card-image")
    || image.dataset.fallbackAttempted) return;
  image.dataset.fallbackAttempted = "true";
  image.src = CARD_IMAGE_FALLBACK;
}, true);

document.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".place-card")) {
    event.preventDefault();
    openPlace(event.target.dataset.placeId);
  }
  if (event.key === "Escape") {
    closeMenu({ restoreFocus: true });
    if (!elements.fontSizePanel.hidden) {
      event.preventDefault();
      toggleFontSizePanel(false);
      elements.fontSizeToggle.focus();
      return;
    }
    const topDialog = [...document.querySelectorAll("dialog[open]")].pop();
    if (topDialog) {
      event.preventDefault();
      topDialog.close();
    }
  }
});

elements.search.addEventListener("input", () => {
  state.query = elements.search.value;
  renderPlaces();
});
document.querySelector("#search-button").addEventListener("click", () => {
  state.query = elements.search.value;
  renderPlaces();
  elements.search.focus();
});
elements.distanceButton.addEventListener("click", toggleDistanceDisplay);
elements.fontSizeToggle.addEventListener("click", () => toggleFontSizePanel());
elements.fontSizeRange.addEventListener("input", () => setTextSize(Number(elements.fontSizeRange.value)));
elements.fontSizeReset.addEventListener("click", () => setTextSize(null));
document.addEventListener("click", (event) => {
  if (!elements.fontSizePanel.hidden && !event.target.closest(".font-size-control")) {
    toggleFontSizePanel(false);
  }
});
elements.photo.addEventListener("change", () => {
  const file = elements.photo.files[0];
  elements.photoName.textContent = file ? `Selected: ${file.name} (file itself is not uploaded in this prototype)` : "";
});
elements.reportForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const submitButton = elements.reportForm.querySelector("[type='submit']");
  submitButton.disabled = true;
  addReport(new FormData(elements.reportForm))
    .catch((error) => {
      console.error("Could not submit community report.", error);
      showToast("Your report could not be saved. Please try again.");
    })
    .finally(() => {
      if (submitButton.isConnected) submitButton.disabled = false;
    });
});
elements.placeRequestForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const submitButton = elements.placeRequestForm.querySelector("[type='submit']");
  submitButton.disabled = true;
  addPlaceRequest(new FormData(elements.placeRequestForm))
    .catch((error) => {
      console.error("Could not submit location request.", error);
      showToast("Your request could not be saved. Please try again.");
    })
    .finally(() => {
      if (submitButton.isConnected) submitButton.disabled = false;
    });
});
elements.listingIssueForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!elements.listingIssueForm.reportValidity()) return;
  const submitButton = elements.listingIssueForm.querySelector("[type='submit']");
  submitButton.disabled = true;
  submitListingIssue(new FormData(elements.listingIssueForm))
    .catch((error) => {
      console.error("Could not submit listing issue report.", error);
      showToast("Your report could not be saved. Please try again.");
    })
    .finally(() => {
      if (submitButton.isConnected) submitButton.disabled = false;
    });
});
elements.surveyForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!elements.surveyForm.reportValidity()) return;
  const submitButton = elements.surveyForm.querySelector("[type='submit']");
  submitButton.disabled = true;
  submitWebsiteSurvey(new FormData(elements.surveyForm))
    .catch((error) => {
      console.error("Could not submit website survey.", error);
      showToast("Your feedback could not be saved. Please try again.");
    })
    .finally(() => {
      if (submitButton.isConnected) submitButton.disabled = false;
    });
});
elements.detailContent.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".feature-option input[type='checkbox']");
  if (checkbox) checkbox.closest(".feature-option").classList.toggle("selected", checkbox.checked);
});
elements.detailContent.addEventListener("click", (event) => {
  const button = event.target.closest(".rate-business-open");
  if (!button) return;
  const form = elements.detailContent.querySelector("#review-form");
  if (!form) return;
  form.hidden = !form.hidden;
  button.setAttribute("aria-expanded", String(!form.hidden));
  button.firstChild.textContent = form.hidden ? "Rate this business " : "Hide rating form ";
  if (!form.hidden) form.querySelector(".star-picker button")?.focus();
});
elements.detailContent.addEventListener("submit", (event) => {
  if (event.target.id !== "review-form") return;
  event.preventDefault();
  if (!state.selectedRating) {
    showToast("Choose a star rating before saving.");
    return;
  }
  const formData = new FormData(event.target);
  const note = formData.get("note");
  const files = getPhotoFiles(formData);
  const features = formData.getAll("features")
    .filter((feature) => typeof feature === "string" && ACCESSIBILITY_FEATURES.includes(feature));
  if (!validatePhotoFiles(files)) return;
  const submitButton = event.target.querySelector("[type='submit']");
  submitButton.disabled = true;
  addRating(state.activePlaceId, state.selectedRating, String(note || "").trim(), files, features)
    .catch((error) => {
      console.error("Could not submit rating.", error);
      showToast("Your rating could not be saved. Please try again.");
    })
    .finally(() => {
      if (submitButton.isConnected) submitButton.disabled = false;
    });
});

document.querySelectorAll(".app-dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!elements.toast.matches(":popover-open") || elements.toast.parentElement !== dialog) return;
    const activeDialog = [...document.querySelectorAll("dialog.app-dialog[open]")].pop();
    moveToastTo(activeDialog || document.body);
  });
});

renderMap();
Promise.all([loadPlaces(), loadRatings(), loadReports()]).then(() => {
  renderPlaces();
  renderMap();
  if (!hasSupabaseConfig) showToast("Ratings are saved only on this device until Supabase is configured.");
});
