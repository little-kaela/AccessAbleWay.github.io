#!/usr/bin/env python3
"""Import exact, open-license place photos linked from CSV OpenStreetMap IDs."""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import ssl
import time
import urllib.parse
import urllib.request
import urllib.error
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
CSV_PATH = ROOT / "omaha_businesses_glide.csv"
REGISTRY_PATH = ROOT / "place-images.json"
CREDITS_PATH = ROOT / "IMAGE_CREDITS.md"
IMAGE_DIR = ROOT / "assets" / "place-images"
USER_AGENT = "AccessAbleWay verified-image importer/1.0 (https://github.com/little-kaela/AccessAbleWay.github.io)"
OSM_TYPES = {"node", "way", "relation"}
OPEN_LICENSE_MARKERS = ("cc by", "cc0", "public domain", "gfdl")
TAG_RE = re.compile(r"<[^>]+>")
SSL_CONTEXT = ssl.create_default_context(cafile="/etc/ssl/cert.pem")
EXCLUDED_PLACE_IDS = {
    # The linked image depicts a former cinema elsewhere in Westroads Mall, not this store.
    "osm-way-736599741",
    # The linked Wikidata item depicts Dowd Memorial Chapel, not this church listing.
    "osm-relation-12239396",
}


def request_json(url: str, params: dict[str, str] | None = None) -> dict:
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(request, timeout=60, context=SSL_CONTEXT) as response:
        return json.load(response)


def clean_html(value: str | None) -> str:
    return " ".join(TAG_RE.sub(" ", html.unescape(value or "")).split())


def chunks(items: list, size: int):
    for index in range(0, len(items), size):
        yield items[index:index + size]


def load_places() -> list[dict[str, str]]:
    with CSV_PATH.open(encoding="utf-8-sig", newline="") as source:
        return list(csv.DictReader(source))


def parse_osm_id(place_id: str) -> tuple[str, int] | None:
    match = re.fullmatch(r"osm-(node|way|relation)-(\d+)", place_id)
    return (match.group(1), int(match.group(2))) if match else None


def fetch_osm_tags(places: list[dict[str, str]]) -> dict[str, dict[str, str]]:
    grouped: dict[str, list[int]] = {osm_type: [] for osm_type in OSM_TYPES}
    for place in places:
        parsed = parse_osm_id(place["business_id"])
        if parsed:
            grouped[parsed[0]].append(parsed[1])

    tags_by_place: dict[str, dict[str, str]] = {}
    for osm_type in ("node", "way", "relation"):
        unique_ids = sorted(set(grouped[osm_type]))
        for batch_number, batch in enumerate(chunks(unique_ids, 140), start=1):
            plural = f"{osm_type}s"
            data = request_json(
                f"https://api.openstreetmap.org/api/0.6/{plural}.json",
                {plural: ",".join(map(str, batch))},
            )
            for element in data.get("elements", []):
                place_id = f"osm-{osm_type}-{element['id']}"
                tags_by_place[place_id] = element.get("tags", {})
            print(f"Fetched {osm_type} batch {batch_number}")
            time.sleep(0.15)
    return tags_by_place


def commons_filename(value: str | None) -> str | None:
    if not value:
        return None
    decoded = urllib.parse.unquote(value).strip()
    if decoded.lower().startswith("file:"):
        return decoded[5:].replace("_", " ")
    match = re.search(r"(?:commons\.wikimedia\.org/wiki/|upload\.wikimedia\.org/.+/)(?:File:)?([^?#]+)", decoded, re.I)
    if match:
        filename = urllib.parse.unquote(match.group(1)).replace("_", " ")
        return filename.rsplit("/", 1)[-1]
    return None


def fetch_wikidata_images(qids: list[str]) -> dict[str, str]:
    images: dict[str, str] = {}
    for batch_number, batch in enumerate(chunks(sorted(set(qids)), 40), start=1):
        data = request_json("https://www.wikidata.org/w/api.php", {
            "action": "wbgetentities",
            "format": "json",
            "props": "claims",
            "ids": "|".join(batch),
        })
        for qid, entity in data.get("entities", {}).items():
            claims = entity.get("claims", {}).get("P18", [])
            if not claims:
                continue
            value = claims[0].get("mainsnak", {}).get("datavalue", {}).get("value")
            if isinstance(value, str) and value:
                images[qid] = value
        print(f"Fetched Wikidata batch {batch_number}")
        time.sleep(0.15)
    return images


def candidate_files(tags_by_place: dict[str, dict[str, str]]) -> dict[str, tuple[str, str]]:
    candidates: dict[str, tuple[str, str]] = {}
    qids: list[str] = []
    for place_id, tags in tags_by_place.items():
        direct = commons_filename(tags.get("wikimedia_commons"))
        if direct:
            candidates[place_id] = (direct, "OpenStreetMap wikimedia_commons tag")
            continue
        image = commons_filename(tags.get("image"))
        if image:
            candidates[place_id] = (image, "OpenStreetMap image tag")
            continue
        qid = tags.get("wikidata", "")
        if re.fullmatch(r"Q\d+", qid):
            qids.append(qid)

    wikidata_images = fetch_wikidata_images(qids)
    for place_id, tags in tags_by_place.items():
        if place_id in candidates:
            continue
        qid = tags.get("wikidata", "")
        if qid in wikidata_images:
            candidates[place_id] = (wikidata_images[qid], f"Wikidata {qid} image (P18)")
    return candidates


def fetch_commons_metadata(filenames: list[str]) -> dict[str, dict]:
    metadata: dict[str, dict] = {}
    for batch_number, batch in enumerate(chunks(sorted(set(filenames)), 20), start=1):
        data = request_json("https://commons.wikimedia.org/w/api.php", {
            "action": "query",
            "format": "json",
            "prop": "imageinfo",
            "iiprop": "url|mime|extmetadata",
            "iiurlwidth": "1280",
            "titles": "|".join(f"File:{filename}" for filename in batch),
        })
        for page in data.get("query", {}).get("pages", {}).values():
            info_list = page.get("imageinfo", [])
            if not info_list:
                continue
            info = info_list[0]
            filename = page["title"].removeprefix("File:")
            ext = info.get("extmetadata", {})
            license_name = clean_html(ext.get("LicenseShortName", {}).get("value"))
            if not any(marker in license_name.lower() for marker in OPEN_LICENSE_MARKERS):
                continue
            license_url = clean_html(ext.get("LicenseUrl", {}).get("value"))
            if not license_url and "public domain" in license_name.lower():
                license_url = "https://creativecommons.org/publicdomain/mark/1.0/"
            if not license_url and "gfdl" in license_name.lower():
                license_url = "https://www.gnu.org/licenses/fdl-1.3.html"
            metadata[filename] = {
                "thumburl": info.get("thumburl") or info.get("url"),
                "mime": info.get("thumbmime") or info.get("mime") or "image/jpeg",
                "sourceUrl": info.get("descriptionurl"),
                "creator": clean_html(ext.get("Artist", {}).get("value")) or "Wikimedia Commons contributor",
                "license": license_name,
                "licenseUrl": license_url,
                "description": clean_html(ext.get("ImageDescription", {}).get("value")),
            }
        print(f"Fetched Commons metadata batch {batch_number}")
        time.sleep(0.15)
    return metadata


def extension_for(mime: str, url: str) -> str:
    if "png" in mime.lower():
        return "png"
    if "webp" in mime.lower():
        return "webp"
    if "gif" in mime.lower():
        return "gif"
    suffix = Path(urllib.parse.urlparse(url).path).suffix.lower().lstrip(".")
    return suffix if suffix in {"jpg", "jpeg", "png", "webp", "gif"} else "jpg"


def download(url: str, destination: Path) -> None:
    for attempt, delay in enumerate((2, 5, 10), start=1):
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(request, timeout=90, context=SSL_CONTEXT) as response:
                destination.write_bytes(response.read())
            return
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == 3:
                raise
            time.sleep(delay)


def credit_markdown(registry: dict[str, dict]) -> str:
    rows = []
    for image in sorted(registry.values(), key=lambda item: item["placeName"].casefold()):
        rows.append(
            f"| {image['placeName'].replace('|', '&#124;')} | "
            f"{image['creator'].replace('|', '&#124;')} | "
            f"[Wikimedia Commons]({image['sourceUrl']}) | "
            f"[{image['license']}]({image['licenseUrl']}) | "
            f"{image['verifiedLocation'].replace('|', '&#124;')} |"
        )
    return "\n".join([
        "# Image credits and verification policy",
        "",
        "Place photos are shown only when they are linked to the exact directory listing through a verified OpenStreetMap feature or have been manually matched by name and location. Nearby and category-only photographs are never presented as photographs of a specific place.",
        "",
        "The machine-readable registry is [`place-images.json`](place-images.json). Each place detail view displays the creator, source, license, and verification evidence.",
        "",
        "| Place | Creator | Source | License | Verification |",
        "| --- | --- | --- | --- | --- |",
        *rows,
        "",
        "Wikimedia's 1,280-pixel derivatives are stored locally. The browser crops them to fit card and gallery frames; no other visual edits are made.",
        "",
        "## Places without verified photos",
        "",
        "When no verified open-license photo exists, the site shows a colored category placeholder. Its symbol and category label represent the listing type without claiming to depict the business.",
        "",
        "## Other images",
        "",
        "`accessablewaylogo.svg` is the project's existing brand asset. Visitor uploads are user-submitted content and are not covered by the licenses above.",
        "",
    ])


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", help="Discover candidates without writing files")
    args = parser.parse_args()

    places = load_places()
    places_by_id = {place["business_id"]: place for place in places}
    registry = json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))
    tags_by_place = fetch_osm_tags(places)
    candidates = candidate_files(tags_by_place)
    candidates = {pid: value for pid, value in candidates.items() if pid in places_by_id and pid not in registry}
    print(f"Found {len(candidates)} new exact media candidates")
    metadata = fetch_commons_metadata([filename for filename, _ in candidates.values()])
    verified = [
        (pid, filename, evidence, metadata[filename])
        for pid, (filename, evidence) in candidates.items()
        if filename in metadata
        and pid not in EXCLUDED_PLACE_IDS
        and "logo" not in filename.casefold()
        and " logo" not in metadata[filename]["description"].casefold()
    ]
    print(f"Verified {len(verified)} candidates with open Commons licenses")
    if args.dry_run:
        for place_id, filename, evidence, info in verified:
            print(place_id, places_by_id[place_id]["name"], filename, info["license"], evidence, sep=" | ")
        return

    IMAGE_DIR.mkdir(parents=True, exist_ok=True)
    for index, (place_id, filename, evidence, info) in enumerate(verified, start=1):
        place = places_by_id[place_id]
        extension = extension_for(info["mime"], info["thumburl"])
        local_name = f"{place_id}.{extension}"
        destination = IMAGE_DIR / local_name
        download(info["thumburl"], destination)
        registry[place_id] = {
            "placeName": place["name"],
            "src": f"./assets/place-images/{local_name}",
            "alt": f"Openly licensed photograph of {place['name']}",
            "creator": info["creator"],
            "sourceUrl": info["sourceUrl"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
            "verifiedLocation": f"Exact {place_id} link via {evidence}",
        }
        print(f"Downloaded {index}/{len(verified)}: {place['name']}")
        time.sleep(0.35)

    REGISTRY_PATH.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    CREDITS_PATH.write_text(credit_markdown(registry), encoding="utf-8")
    print(f"Registry now contains {len(registry)} verified place photos")


if __name__ == "__main__":
    main()
