const DIRECTORY_URL = "./omaha_businesses_glide.csv";
const PLACE_IMAGES_URL = "./place-images.json";
const PLACE_CONTACTS_URL = "./place-contacts.json";
const REPORT_LIFETIME_HOURS = 72;
const PHOTO_BUCKET = "community-photos";
const MAX_COMMUNITY_PHOTOS = 3;
const MAX_COMMUNITY_PHOTO_BYTES = 5 * 1024 * 1024;
const RESULTS_PAGE_SIZE = 30;
const SEARCH_DEBOUNCE_MS = 200;
const NAME_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const PHOTO_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const CONDITIONAL_ACCESS_ITEMS = [
  { requiredField: "ramp_required", presentField: "ramp_present", label: "Wheelchair ramp", weight: 25 },
  { requiredField: "elevator_required", presentField: "elevator_present", label: "Elevator", weight: 25 },
];
const DIRECT_ACCESS_ITEMS = [
  { field: "disabled_parking", label: "Disabled parking", weight: 10 },
  { field: "accessible_restroom_stalls", label: "Wheelchair-accessible restroom stalls", weight: 10 },
  { field: "wide_aisles", label: "Wide aisles", weight: 10 },
  { field: "rest_areas", label: "Areas to sit and rest", weight: 5 },
  { field: "automatic_doors", label: "Automatic doors", weight: 20 },
];
const MAX_MOBILITY_ACCESS_FEATURES = 8;
const MAX_STORED_ACCESS_FEATURES = 11;
const MAX_ACCESS_FEATURE_LENGTH = 60;
const ACCESS_ANSWER_LABELS = {
  yes: "Yes",
  no: "No",
  not_sure: "Not sure",
};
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
  "place of worship": "◇", school: "▤", university: "▤", college: "▤", kindergarten: "▤",
  supermarket: "▦", grocery: "▦", convenience: "▦", marketplace: "▦",
  fuel: "⛽", gas: "⛽", cafe: "☕", coffee: "☕", bakery: "♨",
  restaurant: "♨", "fast food": "♨", bar: "◒", pub: "◒", food: "♨",
  bank: "$", pharmacy: "+", chemist: "+", hospital: "+", clinic: "+", doctors: "+", dentist: "+",
  library: "▤", books: "▤", theatre: "✦", theater: "✦", cinema: "▶", "events venue": "✦",
  mall: "◈", shopping: "◈", clothes: "◈", "department store": "◈", store: "◈",
  "car repair": "⌕", car: "◇", "car wash": "◇", bicycle: "◇",
  hairdresser: "✂", beauty: "✦", veterinary: "♢", pet: "♢",
  park: "♧", outdoors: "♧", sports: "◉", government: "▥", "public building": "▥",
  hotel: "⌂", bed: "⌂", community: "◎", culture: "✳", arts: "✳",
  default: "•",
};

const state = {
  places: [],
  placeImages: {},
  placeContacts: {},
  ratings: {},
  reports: [],
  query: "",
  filter: "all",
  exploreSort: "name-asc",
  exploreNumberSort: "number-asc",
  exploreSortMode: "letter",
  searchLimit: RESULTS_PAGE_SIZE,
  exploreLimit: RESULTS_PAGE_SIZE,
  activeView: "search",
  activePlaceId: null,
  ratingSchemaAvailable: null,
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
  exploreGrid: document.querySelector("#explore-places-grid"),
  searchGrid: document.querySelector("#search-places-grid"),
  searchForm: document.querySelector("#place-search-form"),
  search: document.querySelector("#place-search"),
  fontSizeToggle: document.querySelector("#font-size-toggle"),
  fontSizePanel: document.querySelector("#font-size-panel"),
  fontSizeRange: document.querySelector("#font-size-range"),
  fontSizeValue: document.querySelector("#font-size-value"),
  fontSizeReset: document.querySelector("#font-size-reset"),
  distanceButtons: [...document.querySelectorAll("[data-distance-toggle]")],
  distanceButtonLabels: [...document.querySelectorAll(".distance-button-label")],
  distanceStatuses: [...document.querySelectorAll(".distance-status")],
  exploreResultsTitle: document.querySelector("#explore-results-title"),
  exploreResultsSubtitle: document.querySelector("#explore-results-subtitle"),
  exploreSort: document.querySelector("#explore-sort"),
  exploreNumberSort: document.querySelector("#explore-number-sort"),
  directoryPreviewNotice: document.querySelector("#directory-preview-notice"),
  searchResultsTitle: document.querySelector("#search-results-title"),
  searchResultsSubtitle: document.querySelector("#search-results-subtitle"),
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
      searchName: normalizeSearchText(record.name),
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
    const [response, imageResponse, contactResponse] = await Promise.all([
      fetch(DIRECTORY_URL),
      fetch(PLACE_IMAGES_URL).catch(() => null),
      fetch(PLACE_CONTACTS_URL).catch(() => null),
    ]);
    if (!response.ok) throw new Error(`The local directory returned ${response.status}.`);
    const csv = await response.text();
    state.places = parseCsv(csv);
    if (imageResponse && imageResponse.ok) {
      try {
        const imageRegistry = await imageResponse.json();
        state.placeImages = imageRegistry && typeof imageRegistry === "object" ? imageRegistry : {};
      } catch (imageError) {
        console.error("Could not load the verified place-image registry.", imageError);
      }
    }
    if (contactResponse && contactResponse.ok) {
      try {
        const contactRegistry = await contactResponse.json();
        state.placeContacts = contactRegistry && typeof contactRegistry === "object" ? contactRegistry : {};
        state.places = state.places.map((place) => {
          const supplement = state.placeContacts[place.id] || {};
          return {
            ...place,
            phone: place.phone || supplement.phone || "",
            website: place.website || supplement.website || "",
          };
        });
      } catch (contactError) {
        console.error("Could not load the OpenStreetMap contact supplement.", contactError);
      }
    }
  } catch (error) {
    console.error("Could not load the Omaha places directory.", error);
    state.places = FALLBACK_PLACES;
    const isFilePreview = window.location.protocol === "file:";
    elements.directoryPreviewNotice.hidden = !isFilePreview;
    showToast(isFilePreview
      ? "Open the published website to browse the full directory. This file preview shows six starter businesses."
      : "The full directory could not load. Showing six starter businesses.");
  }
  renderPlaces();
  renderMap();
}

async function loadRatings() {
  if (!hasSupabaseConfig) {
    const storedRatings = readStorage(STORAGE_KEYS.ratings, {});
    const localRatings = {};
    let removedLegacyRatings = false;
    Object.entries(storedRatings).forEach(([placeId, entries]) => {
      if (!Array.isArray(entries)) {
        localRatings[placeId] = entries;
        return;
      }
      const checklistEntries = entries.filter(hasChecklist).map((entry) => ({
        ...entry,
        features: normalizeAccessFeatures(entry.features),
      }));
      if (checklistEntries.length !== entries.length) removedLegacyRatings = true;
      if (checklistEntries.length) localRatings[placeId] = checklistEntries;
    });
    state.ratings = localRatings;
    if (removedLegacyRatings) writeStorage(STORAGE_KEYS.ratings, localRatings);
    return;
  }
  if (!supabaseClient) {
    showToast("Supabase could not be initialized. Check your connection and configuration.");
    return;
  }

  let result;
  let ratingSchemaAvailable = false;
  try {
    result = await supabaseClient
      .from("ratings")
      .select("place_id, rating, note, photo_paths, features, ramp_required, ramp_present, disabled_parking, accessible_restroom_stalls, elevator_required, elevator_present, wide_aisles, rest_areas, automatic_doors, created_at")
      .order("created_at", { ascending: true });
    if (result.error && ["42703", "PGRST204"].includes(result.error.code)
      && /(ramp_required|ramp_present|disabled_parking|accessible_restroom_stalls|elevator_required|elevator_present|wide_aisles|rest_areas|automatic_doors)/i.test(result.error.message || "")) {
      result = await supabaseClient
        .from("ratings")
        .select("place_id, rating, note, photo_paths, features, created_at")
        .order("created_at", { ascending: true });
    } else if (!result.error) {
      ratingSchemaAvailable = true;
    }
    if (result.error && ["42703", "PGRST204"].includes(result.error.code) && /photo_paths/i.test(result.error.message || "")) {
      result = await supabaseClient
        .from("ratings")
        .select("place_id, rating, note, created_at")
        .order("created_at", { ascending: true });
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

  state.ratingSchemaAvailable = ratingSchemaAvailable;
  state.ratings = (result.data || []).reduce((ratings, entry) => {
    if (!ratings[entry.place_id]) ratings[entry.place_id] = [];
    ratings[entry.place_id].push({
      rating: entry.rating ?? null,
      note: entry.note,
      photo_paths: entry.photo_paths || [],
      features: normalizeAccessFeatures(entry.features),
      ramp_required: entry.ramp_required || null,
      ramp_present: entry.ramp_present || null,
      disabled_parking: entry.disabled_parking || null,
      accessible_restroom_stalls: entry.accessible_restroom_stalls || null,
      elevator_required: entry.elevator_required || null,
      elevator_present: entry.elevator_present || null,
      wide_aisles: entry.wide_aisles || null,
      rest_areas: entry.rest_areas || null,
      automatic_doors: entry.automatic_doors || null,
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

function normalizeAccessFeature(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeAccessFeatures(features, limit = MAX_STORED_ACCESS_FEATURES) {
  const normalized = [];
  const seen = new Set();
  (Array.isArray(features) ? features : []).forEach((value) => {
    const feature = normalizeAccessFeature(value);
    const key = feature.toLocaleLowerCase();
    if (!feature || feature.length > MAX_ACCESS_FEATURE_LENGTH || seen.has(key) || normalized.length >= limit) return;
    seen.add(key);
    normalized.push(feature);
  });
  return normalized;
}

function parseMobilityAccessFeatures(value) {
  const entered = String(value || "")
    .split(/\n+/)
    .map(normalizeAccessFeature)
    .filter(Boolean);
  const tooLong = entered.find((feature) => feature.length > MAX_ACCESS_FEATURE_LENGTH);
  if (tooLong) {
    showToast(`Each mobility accessibility feature must be ${MAX_ACCESS_FEATURE_LENGTH} characters or fewer.`);
    return null;
  }
  const features = normalizeAccessFeatures(entered, Number.POSITIVE_INFINITY);
  if (features.length > MAX_MOBILITY_ACCESS_FEATURES) {
    showToast(`Add up to ${MAX_MOBILITY_ACCESS_FEATURES} mobility accessibility features.`);
    return null;
  }
  return features;
}

function mobilityFeaturesFromEditor(form) {
  const storedValue = form?.querySelector('input[name="features_text"]')?.value || "";
  return normalizeAccessFeatures(storedValue.split("\n"), MAX_MOBILITY_ACCESS_FEATURES);
}

function updateMobilityFeatureEditor(form, features) {
  if (!form) return;
  const normalized = normalizeAccessFeatures(features, MAX_MOBILITY_ACCESS_FEATURES);
  const hiddenInput = form.querySelector('input[name="features_text"]');
  const addButton = form.querySelector(".mobility-feature-add");
  const tagList = form.querySelector(".mobility-feature-editor-tags");
  const count = form.querySelector(".mobility-feature-count");
  if (hiddenInput) hiddenInput.value = normalized.join("\n");
  if (tagList) {
    tagList.replaceChildren(...normalized.map((feature, index) => {
      const item = document.createElement("li");
      const text = document.createElement("span");
      const removeButton = document.createElement("button");
      text.textContent = feature;
      removeButton.type = "button";
      removeButton.className = "mobility-feature-remove";
      removeButton.dataset.featureIndex = String(index);
      removeButton.setAttribute("aria-label", `Remove ${feature}`);
      removeButton.textContent = "×";
      item.append(text, removeButton);
      return item;
    }));
    tagList.hidden = normalized.length === 0;
  }
  if (count) count.textContent = `${normalized.length} of ${MAX_MOBILITY_ACCESS_FEATURES} features added`;
  const atLimit = normalized.length >= MAX_MOBILITY_ACCESS_FEATURES;
  if (addButton) addButton.disabled = atLimit;
}

function addMobilityFeaturesFromInput(form, { focusInput = true, requireValue = false } = {}) {
  const input = form?.querySelector(".mobility-feature-input");
  if (!input) return true;
  if (!normalizeAccessFeature(input.value)) {
    if (requireValue) showToast("Type a mobility feature to add.");
    if (focusInput) input.focus();
    return true;
  }
  const candidates = parseMobilityAccessFeatures(input.value);
  if (candidates === null) {
    if (focusInput) input.focus();
    return false;
  }
  if (!candidates.length) return true;
  const existing = mobilityFeaturesFromEditor(form);
  const features = normalizeAccessFeatures([...existing, ...candidates], Number.POSITIVE_INFINITY);
  if (features.length > MAX_MOBILITY_ACCESS_FEATURES) {
    showToast(`Add up to ${MAX_MOBILITY_ACCESS_FEATURES} mobility accessibility features.`);
    if (focusInput) input.focus();
    return false;
  }
  if (features.length === existing.length) showToast("That mobility feature is already added.");
  updateMobilityFeatureEditor(form, features);
  input.value = "";
  if (focusInput) input.focus();
  return true;
}

function normalizedWebsiteUrl(value) {
  const rawValue = String(value || "").trim();
  if (!rawValue) return "";
  const candidate = /^https?:\/\//i.test(rawValue) ? rawValue : `https://${rawValue}`;
  try {
    const url = new URL(candidate);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch (error) {
    return "";
  }
}

function renderAccessStars(score, { showValue = true } = {}) {
  const numericScore = Math.max(0, Math.min(100, Number(score) || 0));
  const stars = Math.round((numericScore / 20) * 2) / 2;
  const starLabel = Number.isInteger(stars) ? String(stars) : stars.toFixed(1);
  return `<span class="access-star-rating" role="img" aria-label="Access rating ${starLabel} out of 5 stars, converted from ${Math.round(numericScore)} out of 100">
    <span class="star-symbols" aria-hidden="true"><span class="star-empty">★★★★★</span><span class="star-filled" style="--star-fill:${stars * 20}%">★★★★★</span></span>
    ${showValue ? `<span class="star-value" aria-hidden="true">${starLabel}/5</span>` : ""}
  </span>`;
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
  if (state.ratingSchemaAvailable !== true) {
    showToast(state.ratingSchemaAvailable === false
      ? "Run the updated Supabase schema before uploading photos or accessibility ratings."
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
  const verifiedImage = getVerifiedPlaceImage(place);
  const communityPhotos = getCommunityPhotoUrls(place.id);
  const photos = [...(verifiedImage ? [verifiedImage.src] : []), ...communityPhotos];
  const mainPhoto = verifiedImage
    ? `<img class="verified-place-photo" src="${safeText(verifiedImage.src)}" alt="${safeText(verifiedImage.alt)}">`
    : photos[0]
      ? `<img src="${safeText(photos[0])}" alt="${safeText(`${place.name} community photo 1`)}">`
      : `<span class="place-art-icon" aria-hidden="true">${safeText(categoryIcon(place))}</span><span class="category-placeholder-label">${safeText(place.category)}</span>`;
  const thumbnails = Array.from({ length: 5 }, (_, slot) => {
    const index = slot + 1;
    const url = photos[index];
    return url
      ? `<button class="business-photo" type="button" data-photo-index="${index}" data-photo-url="${safeText(url)}" aria-label="Show community photo ${index + 1}"><img src="${safeText(url)}" alt="" loading="lazy"></button>`
      : `<div class="business-photo business-photo-placeholder" aria-hidden="true"></div>`;
  }).join("");
  const lastTile = photos.length > 6
    ? `<button class="business-photo photo-more" type="button" data-photo-next data-photo-urls="${safeText(JSON.stringify(photos))}" data-next-index="6" aria-label="Show more community photos">+${photos.length - 6}</button>`
    : `<button class="business-photo business-photo-add" type="button" data-add-photo aria-label="Add photos with your accessibility rating">+</button>`;
  return `
    <div class="business-gallery">
      <div class="business-photo business-photo-main${photos.length ? "" : ` category-placeholder tone-${categoryTone(place)}`}">${mainPhoto}</div>
      <div class="business-photo-thumbnails">${thumbnails}${lastTile}</div>
    </div>
    ${verifiedImage ? `<p class="photo-credit">Place photo: <a href="${safeText(verifiedImage.sourceUrl)}" target="_blank" rel="noopener noreferrer">${safeText(verifiedImage.creator)}</a> · <a href="${safeText(verifiedImage.licenseUrl)}" target="_blank" rel="noopener noreferrer">${safeText(verifiedImage.license)}</a>. Verified for ${safeText(verifiedImage.verifiedLocation)}.</p>` : ""}`;
}

function hasChecklist(entry) {
  return [...CONDITIONAL_ACCESS_ITEMS.flatMap((item) => [item.requiredField, item.presentField]), ...DIRECT_ACCESS_ITEMS.map((item) => item.field)]
    .some((field) => Object.prototype.hasOwnProperty.call(ACCESS_ANSWER_LABELS, entry[field]));
}

function calculateAssessment(entry) {
  let possiblePoints = 0;
  let earnedPoints = 0;
  let assessedItems = 0;
  let notWheelchairAccessible = false;

  CONDITIONAL_ACCESS_ITEMS.forEach((item) => {
    const requirement = entry[item.requiredField];
    if (requirement === "no") {
      assessedItems += 1;
      return;
    }
    if (requirement !== "yes") return;
    const present = entry[item.presentField];
    if (present !== "yes" && present !== "no") return;
    assessedItems += 1;
    possiblePoints += item.weight;
    if (present === "yes") earnedPoints += item.weight;
    else notWheelchairAccessible = true;
  });

  DIRECT_ACCESS_ITEMS.forEach((item) => {
    const answer = entry[item.field];
    if (answer !== "yes" && answer !== "no") return;
    assessedItems += 1;
    possiblePoints += item.weight;
    if (answer === "yes") earnedPoints += item.weight;
  });

  return {
    score: possiblePoints ? Math.round((earnedPoints / possiblePoints) * 100) : null,
    assessedItems,
    notWheelchairAccessible,
  };
}

function renderAssessmentResponses(entry) {
  const responses = [
    ["Ramp needed", entry.ramp_required],
    ...(entry.ramp_required === "yes" ? [["Ramp present", entry.ramp_present]] : []),
    ["Disabled parking", entry.disabled_parking],
    ["Accessible restroom stalls", entry.accessible_restroom_stalls],
    ["Elevator needed", entry.elevator_required],
    ...(entry.elevator_required === "yes" ? [["Elevator present", entry.elevator_present]] : []),
    ["Wide aisles", entry.wide_aisles],
    ["Areas to sit and rest", entry.rest_areas],
    ["Automatic doors", entry.automatic_doors],
  ];
  return `<ul class="assessment-response-list">${responses.map(([label, answer]) => `<li><strong>${safeText(label)}:</strong> ${safeText(ACCESS_ANSWER_LABELS[answer] || "Not answered")}</li>`).join("")}</ul>`;
}

function renderChecklistSummary(placeId) {
  const entries = (getRatings()[placeId] || []).filter(hasChecklist);
  if (!entries.length) return `<p class="feature-empty">No accessibility checklist results yet.</p>`;

  const rows = [
    { label: "Ramp needed", field: "ramp_required" },
    { label: "Ramp present when needed", field: "ramp_present", filter: (entry) => entry.ramp_required === "yes" },
    { label: "Disabled parking", field: "disabled_parking" },
    { label: "Accessible restroom stalls", field: "accessible_restroom_stalls" },
    { label: "Elevator needed", field: "elevator_required" },
    { label: "Elevator present when needed", field: "elevator_present", filter: (entry) => entry.elevator_required === "yes" },
    { label: "Wide aisles", field: "wide_aisles" },
    { label: "Areas to sit and rest", field: "rest_areas" },
    { label: "Automatic doors", field: "automatic_doors" },
  ];
  const summaries = rows.map((row) => {
    const counts = { yes: 0, no: 0, not_sure: 0 };
    entries.filter(row.filter || (() => true)).forEach((entry) => {
      if (Object.prototype.hasOwnProperty.call(counts, entry[row.field])) counts[entry[row.field]] += 1;
    });
    const report = [
      counts.yes ? `Yes ${counts.yes}` : "",
      counts.no ? `No ${counts.no}` : "",
      counts.not_sure ? `Not sure ${counts.not_sure}` : "",
    ].filter(Boolean).join(" · ");
    return report ? `<div class="assessment-summary-item"><strong>${safeText(row.label)}</strong><span>${report}</span></div>` : "";
  }).filter(Boolean);

  return summaries.length
    ? `<div class="assessment-summary">${summaries.join("")}</div>`
    : `<p class="feature-empty">No accessibility checklist results yet.</p>`;
}

function communityFeatureTags(placeId) {
  const counts = new Map();
  (getRatings()[placeId] || []).forEach((entry) => {
    normalizeAccessFeatures(entry.features).forEach((feature) => {
      const key = feature.toLocaleLowerCase();
      const existing = counts.get(key);
      if (existing) existing[1] += 1;
      else counts.set(key, [feature, 1]);
    });
  });
  return [...counts.values()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
}

function renderCommunityFeatureTags(placeId, { limit = Infinity, showCounts = false } = {}) {
  const tags = communityFeatureTags(placeId).slice(0, limit);
  if (!tags.length) return "";
  return `<ul class="access-feature-tags" aria-label="Community-reported mobility accessibility features">${tags.map(([feature, count]) => `
    <li>${safeText(feature)}${showCounts ? ` <span aria-label="reported by ${count} ${count === 1 ? "person" : "people"}">${count}</span>` : ""}</li>`).join("")}</ul>`;
}

function renderFeatureTagPicker() {
  return `
    <fieldset class="feature-tag-picker">
      <legend>Mobility accessibility features <span class="optional">(optional)</span></legend>
      <p id="mobility-features-help">Type a mobility feature you observed that is not already covered by the rating questions, then press Enter or Add feature. Add up to ${MAX_MOBILITY_ACCESS_FEATURES} features, ${MAX_ACCESS_FEATURE_LENGTH} characters each. Do not include personal information.</p>
      <label for="review-mobility-feature-input">Add a mobility feature</label>
      <div class="mobility-feature-entry">
        <input class="mobility-feature-input" id="review-mobility-feature-input" type="text" maxlength="${MAX_ACCESS_FEATURE_LENGTH}" autocomplete="off" enterkeyhint="done" aria-describedby="mobility-features-help mobility-feature-count" placeholder="Example: Adjustable-height table">
        <button class="mobility-feature-add" type="button" aria-controls="review-mobility-feature-tags"><span aria-hidden="true">＋</span> Add feature</button>
      </div>
      <input id="review-mobility-features" name="features_text" type="hidden" value="">
      <ul class="mobility-feature-editor-tags" id="review-mobility-feature-tags" aria-label="Mobility features added" hidden></ul>
      <p class="mobility-feature-count" id="mobility-feature-count" role="status" aria-live="polite" aria-atomic="true">0 of ${MAX_MOBILITY_ACCESS_FEATURES} features added</p>
    </fieldset>`;
}

function renderRatingRows(placeId) {
  const entries = [...(getRatings()[placeId] || [])].filter(hasChecklist).reverse();
  return entries.length
    ? entries.map((entry) => {
      const assessment = calculateAssessment(entry);
      const mobilityFeatureTags = renderCommunityFeatureTagsForEntry(entry.features);
      return `
        <article class="business-review">
          <div class="business-review-heading"><strong>${assessment.score === null ? "Assessment in progress" : renderAccessStars(assessment.score)}</strong><span>Community report</span></div>
          <small class="assessment-coverage">${assessment.assessedItems} of 7 checklist areas assessed</small>
          ${assessment.notWheelchairAccessible ? `<p class="access-warning"><strong>Not wheelchair accessible.</strong> A required ramp or elevator was reported missing.</p>` : ""}
          ${renderAssessmentResponses(entry)}
          ${mobilityFeatureTags ? `<div class="rating-feature-tags"><strong>Mobility features observed</strong>${mobilityFeatureTags}</div>` : ""}
          <p>${entry.note ? safeText(entry.note) : "No written note was added."}</p>
        </article>`;
    }).join("")
    : `<p class="feature-empty">No checklist ratings yet. Your responses can help someone plan.</p>`;
}

function renderCommunityFeatureTagsForEntry(features) {
  const validFeatures = normalizeAccessFeatures(features);
  if (!validFeatures.length) return "";
  return `<ul class="access-feature-tags" aria-label="Mobility accessibility features reported with this rating">${validFeatures.map((feature) => `<li>${safeText(feature)}</li>`).join("")}</ul>`;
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
  const category = place.category.toLowerCase();
  const match = Object.keys(CATEGORY_ICONS).find((key) => key !== "default" && hasCategory(category, [key]));
  return CATEGORY_ICONS[match] || CATEGORY_ICONS.default;
}

function categoryTone(place) {
  return [...place.category].reduce((total, character) => total + character.charCodeAt(0), 0) % 6;
}

function getVerifiedPlaceImage(place) {
  const image = state.placeImages[place.id];
  if (!image || image.placeName !== place.name) return null;
  const requiredFields = ["src", "alt", "creator", "sourceUrl", "license", "licenseUrl", "verifiedLocation"];
  return requiredFields.every((field) => typeof image[field] === "string" && image[field].trim()) ? image : null;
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
  const entries = (getRatings()[placeId] || []).filter(hasChecklist);
  const scoredEntries = entries
    .map((entry) => calculateAssessment(entry))
    .filter((assessment) => assessment.score !== null);
  const average = scoredEntries.length
    ? scoredEntries.reduce((sum, assessment) => sum + assessment.score, 0) / scoredEntries.length
    : 0;
  return {
    count: scoredEntries.length,
    assessmentCount: entries.length,
    average,
    notWheelchairAccessible: entries.some((entry) => calculateAssessment(entry).notWheelchairAccessible),
  };
}

function renderAssessmentQuestion(name, question, conditional = false) {
  const required = conditional ? "" : " required";
  return `
    <fieldset class="assessment-question">
      <legend>${safeText(question)}</legend>
      <div class="assessment-options">
        ${Object.entries(ACCESS_ANSWER_LABELS).map(([value, label]) => `
          <label class="assessment-option">
            <input type="radio" name="${name}" value="${value}"${required}>
            <span>${label}</span>
          </label>`).join("")}
      </div>
    </fieldset>`;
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
  elements.distanceButtons.forEach((button) => button.setAttribute("aria-pressed", String(enabled)));
  elements.distanceButtonLabels.forEach((label) => {
    label.textContent = enabled ? "Hide distances" : "Show distance from me";
  });
  elements.distanceStatuses.forEach((status) => {
    status.textContent = enabled
      ? "Distances are approximate and your location isn’t saved."
      : "Your location is used only to calculate distances on this page and isn’t saved.";
  });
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

  elements.distanceButtons.forEach((button) => { button.disabled = true; });
  elements.distanceButtonLabels.forEach((label) => { label.textContent = "Finding you…"; });
  navigator.geolocation.getCurrentPosition(
    (position) => {
      state.userLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      elements.distanceButtons.forEach((button) => { button.disabled = false; });
      updateDistanceDisplay();
    },
    (error) => {
      elements.distanceButtons.forEach((button) => { button.disabled = false; });
      elements.distanceButtonLabels.forEach((label) => { label.textContent = "Show distance from me"; });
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

function getFilteredPlaces({ query = "", filter = "all" } = {}) {
  const normalizedQuery = normalizeSearchText(query);
  return state.places.filter((place) => {
    const businessName = place.searchName || normalizeSearchText(place.name);
    return (!normalizedQuery || businessName.includes(normalizedQuery)) && isInFilter(place, filter);
  });
}

function normalizeSearchText(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function distanceFromDowntown(place) {
  if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon)) return Infinity;
  return Math.hypot((place.lat - 41.2565) * 1.15, place.lon + 95.9345);
}

function placePriority(place) {
  if (Number.isFinite(place.priorityRank)) return place.priorityRank;
  const category = `${place.category} ${place.name}`.toLowerCase();
  const relevant = ["food", "outdoors", "culture", "shopping", "grocery", "clothing", "entertainment", "community"]
    .some((key) => hasCategory(category, CATEGORY_MATCHES[key]));
  place.priorityRank = (place.status.startsWith("Accessible") ? 3 : 0)
    + (relevant ? 2 : 0)
    + (hasCategory(category, CATEGORY_MATCHES.coffee) ? 1 : 0);
  place.downtownDistance = distanceFromDowntown(place);
  return place.priorityRank;
}

function prioritizePlaces(places, query = "") {
  const normalizedQuery = normalizeSearchText(query);
  return [...places].sort((a, b) => {
    if (normalizedQuery) {
      const aStartsWith = (a.searchName || normalizeSearchText(a.name)).startsWith(normalizedQuery) ? 1 : 0;
      const bStartsWith = (b.searchName || normalizeSearchText(b.name)).startsWith(normalizedQuery) ? 1 : 0;
      if (aStartsWith !== bStartsWith) return bStartsWith - aStartsWith;
    }
    return placePriority(b) - placePriority(a)
      || a.downtownDistance - b.downtownDistance
      || a.name.localeCompare(b.name);
  });
}

function sortExplorePlaces(places) {
  const letterDirection = state.exploreSort === "name-desc" ? -1 : 1;
  const numberDirection = state.exploreNumberSort === "number-desc" ? -1 : 1;
  return [...places].sort((a, b) => {
    const aStartsWithNumber = /^\s*\d/.test(a.name);
    const bStartsWithNumber = /^\s*\d/.test(b.name);
    if (aStartsWithNumber !== bStartsWithNumber) {
      const numbersFirst = state.exploreSortMode === "number";
      return aStartsWithNumber === numbersFirst ? -1 : 1;
    }
    const direction = aStartsWithNumber ? numberDirection : letterDirection;
    return direction * NAME_COLLATOR.compare(a.name, b.name)
      || NAME_COLLATOR.compare(a.address, b.address)
      || NAME_COLLATOR.compare(a.id, b.id);
  });
}

function renderPlaceCard(place, index, favorites = new Set()) {
  const rating = ratingsSummary(place.id);
  const favorite = favorites.has(place.id);
  const verifiedImage = getVerifiedPlaceImage(place);
  const thumbnail = verifiedImage ? verifiedImage.src : "./accessableway_thumbnail_long.png";
  const cardVisual = `<img class="place-card-image${verifiedImage ? "" : " backup-thumbnail"}" src="${safeText(thumbnail)}" alt="" loading="lazy" decoding="async">`;
  const ratingLabel = rating.count
    ? `<span class="rating-mini"><span class="rating-prefix">Access</span>${renderAccessStars(rating.average)}</span>`
    : `<span class="rating-mini muted-rating">${rating.assessmentCount ? "Assessment in progress" : "No access ratings yet"}</span>`;
  const address = place.address || `${place.city || "Omaha area"} · Address not listed`;
  const phone = String(place.phone || "").trim();
  const phoneHref = phone.replace(/[^0-9+*#,;x]/gi, "");
  const websiteUrl = normalizedWebsiteUrl(place.website);
  const distance = formatDistanceFromUser(place);
  const accessWarning = rating.notWheelchairAccessible
    ? `<span class="place-access-warning">Not wheelchair accessible</span>`
    : "";
  return `
    <article class="place-card" tabindex="0" role="button" aria-label="View ${safeText(place.name)} details" data-place-id="${safeText(place.id)}">
      <div class="place-art tone-${categoryTone(place)}${thumbnail ? " has-photo" : ""}" data-placeholder-icon="${safeText(categoryIcon(place))}">
        ${cardVisual}
        <span class="place-category">${safeText(place.category)}</span>
        <button class="favorite-button ${favorite ? "saved" : ""}" data-favorite-id="${safeText(place.id)}" aria-label="${favorite ? "Remove from" : "Save to"} favorites" aria-pressed="${favorite}">${favorite ? "♥" : "♡"}</button>
      </div>
      <div class="place-info">
        <div class="place-title-row"><h3 title="${safeText(place.name)}">${safeText(place.name)}</h3>${ratingLabel}</div>
        <p class="place-address">${safeText(address)}</p>
        ${renderCommunityFeatureTags(place.id, { limit: 3 })}
        <div class="place-contact-lines">
          <div><span>Phone</span>${phone ? `<a class="place-contact-link" href="tel:${safeText(phoneHref)}">${safeText(phone)}</a>` : `<span class="contact-unavailable">Phone number not available</span>`}</div>
          <div><span>Website</span>${websiteUrl ? `<a class="place-contact-link" href="${safeText(websiteUrl)}" target="_blank" rel="noopener noreferrer">Visit website <span aria-hidden="true">↗</span><span class="sr-only"> for ${safeText(place.name)}</span></a>` : `<span class="contact-unavailable">Website not available</span>`}</div>
        </div>
        <div class="place-meta"><span class="note-count">${rating.count ? `${rating.count} community ${rating.count === 1 ? "assessment" : "assessments"}` : "Add your perspective"}</span>${distance ? `<span class="place-distance">${distance} away</span>` : ""}${accessWarning}</div>
      </div>
    </article>`;
}

function renderPlaces() {
  if (state.activeView === "map") return;
  const favorites = new Set(getFavorites());
  const searchQuery = state.query.trim();
  const hasSearchQuery = Boolean(normalizeSearchText(searchQuery));
  if (state.activeView === "search" && hasSearchQuery) {
    const searchPlaces = prioritizePlaces(getFilteredPlaces({ query: searchQuery }), searchQuery);
    const visiblePlaces = searchPlaces.slice(0, state.searchLimit);
    if (!searchPlaces.length) {
      elements.searchGrid.classList.remove("search-results");
      elements.searchGrid.innerHTML = `<div class="empty-state"><strong>No business names found for “${safeText(searchQuery)}”</strong><p>Try another business name.</p><button class="text-button clear-search">Clear search <span aria-hidden="true">→</span></button></div>`;
      elements.searchResultsTitle.textContent = "No matching businesses";
      elements.searchResultsSubtitle.textContent = "Search checks business names only.";
      return;
    }
    elements.searchGrid.classList.add("search-results");
    elements.searchGrid.innerHTML = visiblePlaces.map((place, index) => renderPlaceCard(place, index, favorites)).join("")
      + renderLoadMore("search", visiblePlaces.length, searchPlaces.length);
    elements.searchResultsTitle.textContent = `${searchPlaces.length} ${searchPlaces.length === 1 ? "place" : "places"} for “${searchQuery}”`;
    elements.searchResultsSubtitle.textContent = `Showing ${visiblePlaces.length} of ${searchPlaces.length} business-name matches.`;
    return;
  }

  if (state.activeView === "search") {
    elements.searchGrid.classList.remove("search-results");
    elements.searchGrid.innerHTML = `<div class="empty-state"><strong>Search to see matching businesses</strong><p>Enter a business name above.</p></div>`;
    elements.searchResultsTitle.textContent = "Search results";
    elements.searchResultsSubtitle.textContent = "Results appear after you search by business name.";
    return;
  }

  const explorePlaces = sortExplorePlaces(getFilteredPlaces({ filter: state.filter }));
  const visiblePlaces = explorePlaces.slice(0, state.exploreLimit);
  if (!explorePlaces.length) {
    elements.exploreGrid.innerHTML = `<div class="empty-state"><strong>No places match this filter</strong><p>Choose another category or show everything.</p><button class="text-button clear-filters">Clear filters <span aria-hidden="true">→</span></button></div>`;
  } else {
    elements.exploreGrid.innerHTML = visiblePlaces.map((place, index) => renderPlaceCard(place, index, favorites)).join("")
      + renderLoadMore("explore", visiblePlaces.length, explorePlaces.length);
  }
  if (state.filter !== "all") {
    elements.exploreResultsTitle.textContent = state.filter === "known"
      ? "Places with listed access information"
      : `${filterTitle(state.filter)} around Omaha`;
    elements.exploreResultsSubtitle.textContent = `${explorePlaces.length} directory ${explorePlaces.length === 1 ? "listing" : "listings"} match this filter.`;
  } else {
    elements.exploreResultsTitle.textContent = "All Omaha businesses";
    elements.exploreResultsSubtitle.textContent = `${explorePlaces.length} directory ${explorePlaces.length === 1 ? "business" : "businesses"} to explore.`;
  }
}

function renderLoadMore(view, visibleCount, totalCount) {
  if (visibleCount >= totalCount) return "";
  const remaining = totalCount - visibleCount;
  return `<div class="load-more-row"><span>Showing ${visibleCount} of ${totalCount}</span><button class="outline-button load-more-places" type="button" data-results-view="${view}">Load ${Math.min(RESULTS_PAGE_SIZE, remaining)} more</button></div>`;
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
  if (!window.L || !window.L.markerClusterGroup || !window.L.maplibreGL) {
    elements.mapCanvas.textContent = "The interactive map could not load. Check your internet connection and reload.";
    showToast("The map service could not be loaded.");
    return false;
  }

  mapState.community = window.L.map(elements.mapCanvas, {
    scrollWheelZoom: false,
    minZoom: 1,
    maxZoom: 20,
  }).setView([41.2565, -95.9345], 12);
  window.L.maplibreGL({
    style: "https://tiles.openfreemap.org/styles/liberty",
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
  if (state.activeView !== "map") return;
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
  const summary = ratingsSummary(placeId);
  const placeDistance = formatDistanceFromUser(place);
  const distanceDescription = placeDistance ? `<p class="business-distance">${placeDistance} from you</p>` : "";
  const overallRating = summary.count
    ? `<div class="business-overall-rating"><strong>Access rating: ${renderAccessStars(summary.average)}</strong><small>Average of ${summary.count} scored ${summary.count === 1 ? "assessment" : "assessments"}</small></div>`
    : `<p class="feature-empty">${summary.assessmentCount ? "Checklist responses received; more yes/no answers are needed to calculate a score." : "No accessibility checklist ratings yet."}</p>`;
  const accessWarning = summary.notWheelchairAccessible
    ? `<div class="access-warning" role="status"><strong>Not wheelchair accessible.</strong><p>A community checklist reports that a required ramp or elevator is missing. Confirm current access with the business.</p></div>`
    : "";
  const description = place.description ? `<p class="business-description">${safeText(place.description)}</p>` : "";
  const featureTags = renderCommunityFeatureTags(placeId, { showCounts: true });
  const phone = String(place.phone || "").trim();
  const phoneHref = phone.replace(/[^0-9+*#,;x]/gi, "");
  const websiteUrl = normalizedWebsiteUrl(place.website);
  const contactDetails = `
    <dl class="business-contact-list">
      <div><dt>Phone</dt><dd>${phone ? `<a href="tel:${safeText(phoneHref)}">${safeText(phone)}</a>` : "Phone number not available"}</dd></div>
      <div><dt>Website</dt><dd>${websiteUrl ? `<a href="${safeText(websiteUrl)}" target="_blank" rel="noopener noreferrer">Visit website<span class="sr-only"> for ${safeText(place.name)}</span> <span aria-hidden="true">↗</span></a>` : "Website not available"}</dd></div>
    </dl>`;
  elements.detailContent.innerHTML = `
    <div class="business-detail">
      <div class="eyebrow small-eyebrow"><span class="eyebrow-line"></span> OMAHA PLACES DIRECTORY</div>
      ${renderBusinessGallery(place)}
      <div class="business-info-grid">
        <section class="business-overview" aria-labelledby="detail-title">
          <p class="detail-kicker">${safeText(place.category)}</p>
          <h2 id="detail-title">${safeText(place.name)}</h2>
          <p class="detail-address">${safeText(place.address || place.city || "Omaha area")}</p>
          ${contactDetails}
          ${distanceDescription}
          ${overallRating}
          ${accessWarning}
          ${description}
          <section class="community-feature-section" aria-labelledby="community-features-title">
            <h3 class="business-section-title" id="community-features-title">Mobility accessibility features</h3>
            ${featureTags || `<p class="feature-empty">No mobility accessibility features have been reported yet.</p>`}
            <p class="feature-disclaimer">Mobility features are entered by community members, are not included in the access rating score, and haven’t been independently verified. Confirm features with the business before visiting.</p>
          </section>
          ${renderPlaceReports(place)}
          <h3 class="business-section-title">Accessibility checklist results</h3>
          ${renderChecklistSummary(placeId)}
          <p class="feature-disclaimer">Checklist answers are community-reported and haven’t been independently verified.</p>
          <button class="text-button listing-issue-open" type="button">Report a listing issue <span aria-hidden="true">→</span></button>
        </section>
        <section class="business-ratings" aria-labelledby="business-ratings-title">
          <h3 class="business-section-title" id="business-ratings-title">Accessibility ratings</h3>
          <div class="business-review-list">${renderRatingRows(placeId)}</div>
          <button class="primary-button rate-business-open" type="button" aria-controls="review-form" aria-expanded="false">Add an accessibility rating <span aria-hidden="true">→</span></button>
          <form class="review-form" id="review-form" hidden>
            <h3>Share an accessibility rating</h3>
            <p class="assessment-help">Your answers calculate an accessibility rating displayed out of 5 stars. The underlying weights are: ramp and elevator 25 each, automatic doors 20, parking, restroom stalls, and wide aisles 10 each, and rest areas 5. The rating is normalized across applicable yes/no answers; “Not sure” is excluded, and ramps/elevators count only when needed.</p>
            ${renderAssessmentQuestion("ramp_required", "Does this place need a wheelchair ramp?")}
            <div class="conditional-question" data-conditional-for="ramp_required" hidden>
              ${renderAssessmentQuestion("ramp_present", "If yes, does it have a wheelchair ramp?", true)}
            </div>
            ${renderAssessmentQuestion("disabled_parking", "Is there disabled parking?")}
            ${renderAssessmentQuestion("accessible_restroom_stalls", "Are there wheelchair-accessible restroom stalls?")}
            ${renderAssessmentQuestion("elevator_required", "Does this place need an elevator?")}
            <div class="conditional-question" data-conditional-for="elevator_required" hidden>
              ${renderAssessmentQuestion("elevator_present", "If yes, does it have an elevator?", true)}
            </div>
            ${renderAssessmentQuestion("wide_aisles", "Are the aisles wide enough for a wheelchair?")}
            ${renderAssessmentQuestion("rest_areas", "Are there areas to sit and rest?")}
            ${renderAssessmentQuestion("automatic_doors", "Are there automatic doors?")}
            <p class="access-warning assessment-live-warning" role="alert" hidden>Not wheelchair accessible: a required ramp or elevator is missing.</p>
            ${renderFeatureTagPicker()}
            <label for="review-note">Access note <span class="optional">(optional)</span></label>
            <textarea id="review-note" name="note" rows="2" maxlength="240" placeholder="Share a helpful detail about your visit…"></textarea>
            <div class="photo-upload">
              <label for="review-photos">Add photos <span class="optional">(optional)</span></label>
              <input id="review-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple>
              <span class="upload-help">Up to 3 public photos, 5 MB each. JPG, PNG, or WebP.</span>
            </div>
            <button class="primary-button review-submit" type="submit">Save accessibility rating <span aria-hidden="true">→</span></button>
          </form>
        </section>
      </div>
    </div>`;
  showAppDialog(elements.detailDialog);
}

async function addRating(placeId, assessment, features, note, files) {
  if (supabaseClient && state.ratingSchemaAvailable !== true) {
    showToast(state.ratingSchemaAvailable === false
      ? "Run the updated Supabase schema before saving accessibility ratings."
      : "Could not verify the rating schema. Reload the page and try again.");
    return;
  }
  if (!validatePhotoFiles(files)) return;
  const photoPaths = await uploadCommunityPhotos(files, "ratings");
  if (!photoPaths) return;
  const entry = {
    rating: null,
    note,
    photo_paths: photoPaths,
    features,
    ...assessment,
    date: new Date().toISOString(),
  };

  if (supabaseClient) {
    const ratingData = {
      place_id: placeId,
      rating: null,
      note,
      photo_paths: photoPaths,
      features,
      ...assessment,
    };
    const { error } = await supabaseClient.from("ratings").insert(ratingData);
    if (error) {
      console.error("Could not save accessibility rating to Supabase.", error);
      const featureSchemaError = /features|ratings_features_check/i.test(`${error.message || ""} ${error.details || ""}`)
        || (features.length > 0 && error.code === "42501");
      showToast(featureSchemaError
        ? "Run the updated Supabase schema before saving mobility accessibility features."
        : "Your accessibility rating could not be saved. Please try again.");
      return;
    }
  } else {
    if (hasSupabaseConfig) {
      showToast("Supabase is not ready, so your accessibility rating was not saved.");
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
  showToast(supabaseClient ? "Thanks for sharing your accessibility rating." : "Thanks! This rating is saved on this device.");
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
  if (!["explore", "search", "map"].includes(view)) return;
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
    explore: "Explore AccessAble Way",
    search: "Find your next stop",
    map: "Community access map",
  })[view];
  if (view === "map") {
    renderMap();
    setTimeout(() => mapState.community?.invalidateSize(), 0);
  } else {
    renderPlaces();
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
    state.exploreLimit = RESULTS_PAGE_SIZE;
    document.querySelectorAll(".filter-chip").forEach((button) => {
      const selected = button === filterButton;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderPlaces();
    return;
  }
  const loadMoreButton = event.target.closest(".load-more-places");
  if (loadMoreButton) {
    if (loadMoreButton.dataset.resultsView === "search") {
      state.searchLimit += RESULTS_PAGE_SIZE;
    } else {
      state.exploreLimit += RESULTS_PAGE_SIZE;
    }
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
  const contactLink = event.target.closest(".place-contact-link");
  if (contactLink) {
    event.stopPropagation();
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
    state.filter = "all";
    state.exploreLimit = RESULTS_PAGE_SIZE;
    document.querySelectorAll(".filter-chip").forEach((button) => {
      const selected = button.dataset.filter === "all";
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    renderPlaces();
    return;
  }
  if (event.target.closest(".clear-search")) {
    state.query = "";
    state.searchLimit = RESULTS_PAGE_SIZE;
    elements.search.value = "";
    renderPlaces();
  }
});

document.addEventListener("error", (event) => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement)
    || !image.classList.contains("place-card-image")) return;
  if (!image.classList.contains("backup-thumbnail") && !image.dataset.fallbackAttempted) {
    image.dataset.fallbackAttempted = "true";
    image.classList.add("backup-thumbnail");
    image.src = "./accessableway_thumbnail_long.png";
    return;
  }
  image.dataset.fallbackAttempted = "true";
  const artwork = image.closest(".place-art");
  if (!artwork) return;
  image.remove();
  artwork.classList.remove("has-photo");
  const icon = document.createElement("span");
  icon.className = "place-art-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = artwork.dataset.placeholderIcon || CATEGORY_ICONS.default;
  artwork.prepend(icon);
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

let searchDebounceTimer;
elements.search.addEventListener("input", () => {
  state.query = elements.search.value;
  state.searchLimit = RESULTS_PAGE_SIZE;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(renderPlaces, SEARCH_DEBOUNCE_MS);
});
elements.searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(searchDebounceTimer);
  state.query = elements.search.value;
  state.searchLimit = RESULTS_PAGE_SIZE;
  renderPlaces();
  elements.search.focus();
});
elements.distanceButtons.forEach((button) => button.addEventListener("click", toggleDistanceDisplay));
elements.exploreSort.addEventListener("change", () => {
  if (!elements.exploreSort.value) return;
  state.exploreSort = elements.exploreSort.value;
  state.exploreSortMode = "letter";
  elements.exploreNumberSort.value = "";
  state.exploreLimit = RESULTS_PAGE_SIZE;
  renderPlaces();
});
elements.exploreNumberSort.addEventListener("change", () => {
  if (!elements.exploreNumberSort.value) return;
  state.exploreNumberSort = elements.exploreNumberSort.value;
  state.exploreSortMode = "number";
  elements.exploreSort.value = "";
  state.exploreLimit = RESULTS_PAGE_SIZE;
  renderPlaces();
});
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
elements.detailContent.addEventListener("change", (event) => {
  const radio = event.target;
  if (!(radio instanceof HTMLInputElement) || radio.type !== "radio") return;
  const optionGroup = radio.closest(".assessment-options");
  optionGroup?.querySelectorAll(".assessment-option").forEach((option) => {
    option.classList.toggle("selected", option.querySelector("input")?.checked === true);
  });

  if (["ramp_required", "elevator_required"].includes(radio.name)) {
    const form = radio.closest(".review-form");
    const conditional = form.querySelector(`[data-conditional-for="${radio.name}"]`);
    const shouldAsk = radio.value === "yes";
    conditional.hidden = !shouldAsk;
    conditional.querySelectorAll("input[type='radio']").forEach((input) => {
      input.required = shouldAsk;
      if (!shouldAsk) {
        input.checked = false;
        input.closest(".assessment-option").classList.remove("selected");
      }
    });
  }

  const form = radio.closest(".review-form");
  const rampMissing = form.querySelector("[name='ramp_required']:checked")?.value === "yes"
    && form.querySelector("[name='ramp_present']:checked")?.value === "no";
  const elevatorMissing = form.querySelector("[name='elevator_required']:checked")?.value === "yes"
    && form.querySelector("[name='elevator_present']:checked")?.value === "no";
  form.querySelector(".assessment-live-warning").hidden = !rampMissing && !elevatorMissing;
});
elements.detailContent.addEventListener("click", (event) => {
  const addButton = event.target.closest(".mobility-feature-add");
  if (addButton) {
    addMobilityFeaturesFromInput(addButton.closest("form"), { requireValue: true });
    return;
  }
  const removeButton = event.target.closest(".mobility-feature-remove");
  if (!removeButton) return;
  const form = removeButton.closest("form");
  const features = mobilityFeaturesFromEditor(form);
  const featureIndex = Number.parseInt(removeButton.dataset.featureIndex, 10);
  if (!Number.isInteger(featureIndex) || featureIndex < 0 || featureIndex >= features.length) return;
  features.splice(featureIndex, 1);
  updateMobilityFeatureEditor(form, features);
  const remainingRemoveButtons = [...form.querySelectorAll(".mobility-feature-remove")];
  (remainingRemoveButtons[Math.min(featureIndex, remainingRemoveButtons.length - 1)]
    || form.querySelector(".mobility-feature-input"))?.focus();
});
elements.detailContent.addEventListener("keydown", (event) => {
  if (!event.target.matches(".mobility-feature-input") || event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  addMobilityFeaturesFromInput(event.target.closest("form"), { requireValue: true });
});
elements.detailContent.addEventListener("click", (event) => {
  const button = event.target.closest(".rate-business-open");
  if (!button) return;
  const form = elements.detailContent.querySelector("#review-form");
  if (!form) return;
  form.hidden = !form.hidden;
  button.setAttribute("aria-expanded", String(!form.hidden));
  button.firstChild.textContent = form.hidden ? "Add an accessibility rating " : "Hide rating form ";
  if (!form.hidden) form.querySelector(".assessment-question input")?.focus();
});
elements.detailContent.addEventListener("submit", (event) => {
  if (event.target.id !== "review-form") return;
  event.preventDefault();
  if (!addMobilityFeaturesFromInput(event.target, { focusInput: false })) return;
  const formData = new FormData(event.target);
  const getAnswer = (name) => {
    const answer = formData.get(name);
    return typeof answer === "string" && Object.prototype.hasOwnProperty.call(ACCESS_ANSWER_LABELS, answer)
      ? answer
      : null;
  };
  const rampRequired = getAnswer("ramp_required");
  const elevatorRequired = getAnswer("elevator_required");
  const assessment = {
    ramp_required: rampRequired,
    ramp_present: rampRequired === "yes" ? getAnswer("ramp_present") : null,
    disabled_parking: getAnswer("disabled_parking"),
    accessible_restroom_stalls: getAnswer("accessible_restroom_stalls"),
    elevator_required: elevatorRequired,
    elevator_present: elevatorRequired === "yes" ? getAnswer("elevator_present") : null,
    wide_aisles: getAnswer("wide_aisles"),
    rest_areas: getAnswer("rest_areas"),
    automatic_doors: getAnswer("automatic_doors"),
  };
  const isValid = ["ramp_required", "disabled_parking", "accessible_restroom_stalls", "elevator_required", "wide_aisles", "rest_areas", "automatic_doors"]
    .every((field) => assessment[field] !== null)
    && (rampRequired !== "yes" || assessment.ramp_present !== null)
    && (elevatorRequired !== "yes" || assessment.elevator_present !== null);
  if (!isValid) {
    showToast("Please answer each checklist question, or choose Not sure.");
    return;
  }
  const features = parseMobilityAccessFeatures(formData.get("features_text"));
  if (features === null) return;
  const note = formData.get("note");
  const files = getPhotoFiles(formData);
  if (!validatePhotoFiles(files)) return;
  const submitButton = event.target.querySelector("[type='submit']");
  submitButton.disabled = true;
  addRating(state.activePlaceId, assessment, features, String(note || "").trim(), files)
    .catch((error) => {
      console.error("Could not submit accessibility rating.", error);
      showToast("Your accessibility rating could not be saved. Please try again.");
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
  if (!hasSupabaseConfig) showToast("Accessibility ratings are saved only on this device until Supabase is configured.");
});
