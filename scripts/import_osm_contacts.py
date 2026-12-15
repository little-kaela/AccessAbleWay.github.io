#!/usr/bin/env python3
"""Fill missing CSV contact fields from each listing's exact OpenStreetMap object."""

from __future__ import annotations

import json
import re
import urllib.parse
from pathlib import Path

from import_verified_place_images import fetch_osm_tags, load_places


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PATH = ROOT / "place-contacts.json"
INVALID_VALUES = {"", "no", "none", "unknown", "fixme", "n/a"}


def first_value(value: str | None) -> str:
    if not value:
        return ""
    for part in value.split(";"):
        candidate = part.strip()
        if candidate.casefold() not in INVALID_VALUES:
            return candidate
    return ""


def normalize_phone(value: str | None) -> str:
    candidate = first_value(value)
    return candidate if sum(character.isdigit() for character in candidate) >= 7 else ""


def normalize_website(value: str | None) -> str:
    candidate = first_value(value)
    if not candidate:
        return ""
    if not re.match(r"^https?://", candidate, re.I):
        candidate = f"https://{candidate}"
    parsed = urllib.parse.urlparse(candidate)
    return candidate if parsed.scheme in {"http", "https"} and parsed.netloc else ""


def main() -> None:
    places = load_places()
    tags_by_place = fetch_osm_tags(places)
    contacts: dict[str, dict[str, str]] = {}
    recovered_phone = 0
    recovered_website = 0

    for place in places:
        place_id = place["business_id"]
        tags = tags_by_place.get(place_id, {})
        contact: dict[str, str] = {}
        if not place["phone"].strip():
            phone = normalize_phone(tags.get("contact:phone") or tags.get("phone"))
            if phone:
                contact["phone"] = phone
                recovered_phone += 1
        if not place["website"].strip():
            website = normalize_website(tags.get("contact:website") or tags.get("website") or tags.get("url"))
            if website:
                contact["website"] = website
                recovered_website += 1
        if contact:
            contact["source"] = f"Exact OpenStreetMap feature {place_id}"
            contacts[place_id] = contact

    OUTPUT_PATH.write_text(json.dumps(contacts, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Recovered {recovered_phone} missing phone numbers")
    print(f"Recovered {recovered_website} missing websites")
    print(f"Wrote contact supplements for {len(contacts)} places")


if __name__ == "__main__":
    main()
