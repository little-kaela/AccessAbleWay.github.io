const DIRECTORY_URL = "./omaha_businesses_glide.csv";
const REPORT_LIFETIME_HOURS = 72;
const PHOTO_BUCKET = "community-photos";
const DEFAULT_THUMBNAIL = "./accessableway_thumbnail_long.png";
const NEARBY_REPORT_RADIUS_MILES = 1;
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
  picker: null,
  pickerMarker: null,
};

const elements = {
  grid: document.querySelector("#places-grid"),
  search: document.querySelector("#place-search"),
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
  welcomeDialog: document.querySelector("#welcome-dialog"),
  surveyForm: document.querySelector("#website-survey-form"),
  photo: document.querySelector("#report-photo"),
  photoName: document.querySelector("#photo-name"),
  reportLocationMap: document.querySelector("#report-location-map"),
  reportLatitude: document.querySelector("#report-latitude"),
  reportLongitude: document.querySelector("#report-longitude"),
  reportCoordinates: document.querySelector("#report-coordinates"),
  useCurrentLocation: document.querySelector("#use-current-location"),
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
    latitude: Number(report.latitude),
    longitude: Number(report.longitude),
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

function communityPhotoUrls(place) {
  return (getRatings()[place.id] || [])
    .flatMap((entry) => Array.isArray(entry.photo_paths) ? entry.photo_paths : [])
    .map(communityPhotoUrl)
    .filter(Boolean);
}

function renderBusinessGallery(place) {
  const photos = communityPhotoUrls(place);
  const mainPhoto = photos[0]
    ? `<img src="${safeText(photos[0])}" alt="${safeText(`${place.name} community photo 1`)}">`
    : `<img src="${DEFAULT_THUMBNAIL}" alt="AccessAble Way thumbnail; no community photo has been added for ${safeText(place.name)}">`;
  const thumbnails = Array.from({ length: 5 }, (_, slot) => {
    const index = slot + 1;
    const url = photos[index];
    return url
      ? `<button class="business-photo" type="button" data-photo-index="${index}" data-photo-url="${safeText(url)}" aria-label="Show community photo ${index + 1}"><img src="${safeText(url)}" alt="" loading="lazy"></button>`
      : `<div class="business-photo business-photo-placeholder" aria-hidden="true"><img src="${DEFAULT_THUMBNAIL}" alt=""></div>`;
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
  const thumbnail = communityPhotoUrls(place)[0];
  const ratingLabel = rating.count
    ? `<span class="rating-mini"><span class="star" aria-hidden="true">★</span>${rating.average.toFixed(1)} <span class="note-count">(${rating.count})</span></span>`
    : `<span class="rating-mini muted-rating">No ratings yet</span>`;
  const address = place.address || `${place.city || "Omaha area"} · Address not listed`;
  return `
    <article class="place-card" tabindex="0" role="button" aria-label="View ${safeText(place.name)} details" data-place-id="${safeText(place.id)}">
      <div class="place-art tone-${index % 6}">
        <span class="place-category">${safeText(place.category)}</span>
        <span class="place-art-icon" aria-hidden="true">${safeText(categoryIcon(place))}</span>
        <img class="place-thumbnail${thumbnail ? "" : " place-thumbnail-default"}" src="${safeText(thumbnail || DEFAULT_THUMBNAIL)}" alt="${thumbnail ? `Community-submitted photo of ${safeText(place.name)}` : "AccessAble Way thumbnail; no community photo available"}" loading="lazy">
        <span class="photo-source">${thumbnail ? "Community photo" : "AccessAble Way"}</span>
        <button class="favorite-button ${favorite ? "saved" : ""}" data-favorite-id="${safeText(place.id)}" aria-label="${favorite ? "Remove from" : "Save to"} favorites" aria-pressed="${favorite}">${favorite ? "♥" : "♡"}</button>
      </div>
      <div class="place-info">
        <div class="place-title-row"><h3 title="${safeText(place.name)}">${safeText(place.name)}</h3>${ratingLabel}</div>
        <p class="place-address">${safeText(address)}</p>
        <div class="place-meta"><span class="note-count">${rating.count ? (supabaseClient ? "Community ratings" : "Saved on this device") : "Add your perspective"}</span></div>
      </div>
    </article>`;
}

function renderPlaces() {
  const places = prioritizePlaces(getFilteredPlaces());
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
  return Number.isFinite(expiresAt) && expiresAt > Date.now()
    && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}

function distanceBetweenPoints(first, second) {
  const firstLatitude = Number(first.latitude ?? first.lat);
  const firstLongitude = Number(first.longitude ?? first.lon);
  const secondLatitude = Number(second.latitude ?? second.lat);
  const secondLongitude = Number(second.longitude ?? second.lon);
  if (![firstLatitude, firstLongitude, secondLatitude, secondLongitude].every(Number.isFinite)) return null;

  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDifference = radians(secondLatitude - firstLatitude);
  const longitudeDifference = radians(secondLongitude - firstLongitude);
  const haversine = Math.sin(latitudeDifference / 2) ** 2
    + Math.cos(radians(firstLatitude)) * Math.cos(radians(secondLatitude))
    * Math.sin(longitudeDifference / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function normalizeLocationLabel(value) {
  const suffixes = {
    ave: "avenue", av: "avenue",
    blvd: "boulevard",
    cir: "circle",
    ct: "court",
    dr: "drive",
    hwy: "highway",
    ln: "lane",
    pkwy: "parkway",
    pl: "place",
    rd: "road",
    st: "street", str: "street",
    ter: "terrace",
    trl: "trail",
    wy: "way",
  };
  const directions = { n: "north", s: "south", e: "east", w: "west" };
  return String(value || "")
    .toLowerCase()
    .replace(/[.,#]/g, " ")
    .replace(/\b[a-z]+\b/g, (word) => suffixes[word] || directions[word] || word)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function reportAddressMatchesPlace(report, place) {
  const reportAddress = normalizeLocationLabel(report.location);
  const placeAddress = normalizeLocationLabel(String(place.address || "").split(",")[0]);
  if (!reportAddress || !placeAddress || !/^\d/.test(reportAddress) || !/^\d/.test(placeAddress)) return false;
  return reportAddress === placeAddress
    || reportAddress.startsWith(`${placeAddress} `)
    || placeAddress.startsWith(`${reportAddress} `);
}

function nearbyReportsForPlace(place) {
  return getReports()
    .filter(isActiveReport)
    .map((report) => ({
      report,
      distance: distanceBetweenPoints(place, report),
      addressMatch: reportAddressMatchesPlace(report, place),
    }))
    .filter(({ distance, addressMatch }) => addressMatch || (distance !== null && distance <= NEARBY_REPORT_RADIUS_MILES))
    .sort((first, second) => (first.distance ?? Infinity) - (second.distance ?? Infinity));
}

function renderNearbyRoadblocks(place) {
  const nearbyReports = nearbyReportsForPlace(place);
  return `
    <section class="nearby-roadblocks" aria-labelledby="nearby-roadblocks-title">
      <h3 class="business-section-title" id="nearby-roadblocks-title">Nearby roadblocks</h3>
      <p class="nearby-roadblocks-disclaimer">Community-reported conditions may change; confirm before traveling.</p>
      ${nearbyReports.length
        ? `<div class="nearby-roadblock-list">${nearbyReports.map(({ report, distance }) => `
          <article class="nearby-roadblock">
            <strong>${safeText(report.type)}</strong>
            <span>${safeText(report.location || "Pinned location")} · ${distance === null
              ? "Address label matches"
              : distance > NEARBY_REPORT_RADIUS_MILES && reportAddressMatchesPlace(report, place)
                ? `Address matches; map pin is ${distance.toFixed(1)} mi away`
                : `${distance < 0.1 ? "<0.1" : distance.toFixed(1)} mi away`}</span>
            ${report.note ? `<p>${safeText(report.note)}</p>` : ""}
            <small>Reported ${safeText(new Date(report.createdAt).toLocaleString())}</small>
          </article>`).join("")}</div>`
        : `<p class="nearby-roadblocks-empty">No active reports within ${NEARBY_REPORT_RADIUS_MILES} mile.</p>`}
    </section>`;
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

function initializeReportPicker() {
  if (mapState.picker) {
    setTimeout(() => mapState.picker.invalidateSize(), 0);
    return;
  }
  if (!window.L) {
    showToast("The location picker could not load. Check your internet connection.");
    return;
  }

  mapState.picker = window.L.map(elements.reportLocationMap, { scrollWheelZoom: false }).setView([41.2565, -95.9345], 13);
  window.L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(mapState.picker);
  mapState.picker.on("click", (event) => selectReportLocation(event.latlng));
  setTimeout(() => mapState.picker.invalidateSize(), 0);
}

function selectReportLocation(point) {
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)
    || point.lat < -90 || point.lat > 90 || point.lng < -180 || point.lng > 180) return;

  if (!mapState.pickerMarker) {
    mapState.pickerMarker = window.L.marker(point).addTo(mapState.picker);
  } else {
    mapState.pickerMarker.setLatLng(point);
  }
  elements.reportLatitude.value = point.lat.toFixed(7);
  elements.reportLongitude.value = point.lng.toFixed(7);
  elements.reportCoordinates.textContent = `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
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
  mapState.reportMarkers.clearLayers();
  reports.forEach((report) => {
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
    : `<p class="report-list-empty">No active roadblock reports nearby. Share a pin to help others plan.</p>`;
}

function openPlace(placeId) {
  const place = state.places.find((item) => item.id === placeId);
  if (!place) return;
  state.activePlaceId = placeId;
  state.selectedRating = 0;
  const summary = ratingsSummary(placeId);
  const roundedRating = Math.round(summary.average);
  const overallRating = summary.count
    ? `<div class="business-overall-rating"><span aria-label="${summary.average.toFixed(1)} out of 5">${"★".repeat(roundedRating)}${"☆".repeat(5 - roundedRating)}</span><strong>${summary.average.toFixed(1)}</strong><small>(${summary.count} ${summary.count === 1 ? "rating" : "ratings"})</small></div>`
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
          ${overallRating}
          ${description}
          ${renderNearbyRoadblocks(place)}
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
              ${[1, 2, 3, 4, 5].map((rating) => `<button type="button" data-rating="${rating}" aria-label="${rating} ${rating === 1 ? "star" : "stars"}" aria-pressed="false">★</button>`).join("")}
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
  elements.detailDialog.showModal();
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

function clearReportLocation() {
  if (mapState.pickerMarker && mapState.picker) {
    mapState.picker.removeLayer(mapState.pickerMarker);
    mapState.pickerMarker = null;
  }
  elements.reportLatitude.value = "";
  elements.reportLongitude.value = "";
  elements.reportCoordinates.textContent = "No location selected";
}

async function addReport(formData) {
  const location = String(formData.get("location") || "").trim();
  const type = String(formData.get("type") || "").trim();
  const latitudeValue = String(formData.get("latitude") || "");
  const longitudeValue = String(formData.get("longitude") || "");
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (!latitudeValue || !longitudeValue || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    showToast("Choose the report location on the map first.");
    return;
  }
  if (!type) {
    showToast("Choose a report type before submitting.");
    return;
  }

  const createdAt = new Date().toISOString();
  const report = {
    id: `report-${Date.now()}`,
    latitude,
    longitude,
    location: location || "Pinned map location",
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
  clearReportLocation();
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

function showToast(message) {
  if (!elements.toast) return;
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => elements.toast.classList.remove("visible"), 3900);
}

const menu = {
  toggle: document.querySelector(".menu-toggle"),
  panel: document.querySelector("#site-menu"),
  query: window.matchMedia("(max-width: 800px)"),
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
  if (elements.welcomeDialog.open) elements.welcomeDialog.close();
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
    elements.reportDialog.showModal();
    initializeReportPicker();
    return;
  }
  const placeRequestButton = event.target.closest(".request-place-open");
  if (placeRequestButton) {
    elements.placeRequestDialog.showModal();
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
    elements.listingIssueDialog.showModal();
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

document.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".place-card")) {
    event.preventDefault();
    openPlace(event.target.dataset.placeId);
  }
  if (event.key === "Escape") {
    closeMenu({ restoreFocus: true });
    const topDialog = elements.listingIssueDialog.open
      ? elements.listingIssueDialog
      : [...document.querySelectorAll("dialog[open]")].pop();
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
elements.useCurrentLocation.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showToast("This browser does not support location sharing.");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const point = window.L.latLng(position.coords.latitude, position.coords.longitude);
      initializeReportPicker();
      if (!mapState.picker) return;
      mapState.picker.setView(point, 17);
      selectReportLocation(point);
    },
    (error) => {
      console.error("Could not get the visitor's location.", error);
      showToast("Location was unavailable. You can still place a pin on the map.");
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  );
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
});

renderMap();
elements.welcomeDialog.showModal();
Promise.all([loadPlaces(), loadRatings(), loadReports()]).then(() => {
  renderPlaces();
  renderMap();
  if (!hasSupabaseConfig) showToast("Ratings are saved only on this device until Supabase is configured.");
});
