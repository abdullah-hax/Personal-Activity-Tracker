#!/usr/bin/env python3
"""Export selected Notion pages to Markdown files in docs."""
import os
import sys
import time
from pathlib import Path
import requests

NOTION_TOKEN = os.environ.get("NOTION_TOKEN")
NOTION_VERSION = "2026-12-01"
API_BASE = "https://api.notion.com/v1"
TICK = chr(96)
FENCE = TICK * 3

PAGES = [
     ("43f664f05e7481a3a7fceed02ac51fb6", "docs/PRD-SRS.md"),
     ("445664f05e748157836dea2958461488", "docs/Technical-design.md"),
     ("445664f05e74817db7d1c0d6dab8285e", "docs/Test-plan.md"),
     ("445664f05e74811f9875cd06f7d634f9", "docs/Decision-log.md"),
]
if not NOTION_TOKEN:
    sys.exit("ERROR: NOTION_TOKEN secret is missing.")

session = requests.Session()
session.headers.update({
    "Authorization": f"Bearer {NOTION_TOKEN}",
    "Notion-Version": NOTION_VERSION,
    "Content-Type": "application/json",
})

def api_get(path, params=None):
    for attempt in range(5):
        response = session.get(f"{API_BASE}{path}", params=params, timeout=30)
        if response.status_code == 429:
            time.sleep(int(response.headers.get("Retry-After", "2")))
            continue
        if response.status_code >= 500:
            time.sleep(2 ** attempt)
            continue
        response.raise_for_status()
        return response.json()
    response.raise_for_status()

def rich_text(items):
    output = []
    for item in items or []:
        text = item.get("plain_text", "")
        href = item.get("href")
        annotations = item.get("annotations", {})
        if item.get("type") == "equation":
            text = "$" + item.get("equation", {}).get("expression", "") + "$"
        if href:
            text = f"[{text}]({href})"
        if annotations.get("code"):
            text = TICK + text + TICK
        if annotations.get("bold"):
            text = f"**{text}**"
        if annotations.get("italic"):
            text = f"*{text}*"
        if annotations.get("strikethrough"):
            text = f"~~{text}~~"
        if annotations.get("underline"):
            text = f"<u>{text}</u>"
        output.append(text)
    return "".join(output)

def block_text(block):
    kind = block.get("type", "")
    data = block.get(kind, {})
    if kind in ("paragraph", "heading_1", "heading_2", "heading_3",
                "bulleted_list_item", "numbered_list_item", "quote",
                "callout", "toggle"):
        return rich_text(data.get("rich_text", []))
    if kind == "to_do":
        mark = "x" if data.get("checked") else " "
        return f"- [{mark}] {rich_text(data.get('rich_text', []))}"
    if kind == "code":
        language = data.get("language", "")
        return FENCE + language + "\n" + rich_text(data.get("rich_text", [])) + "\n" + FENCE
    if kind == "child_page":
        return f"**{data.get('title', 'Untitled page')}**"
    if kind == "bookmark":
        url = data.get("url", "")
        caption = rich_text(data.get("caption", [])) or url
        return f"[{caption}]({url})" if url else caption
    if kind in ("image", "file", "pdf", "video", "audio"):
        source = data.get("external", {}).get("url") or data.get("file", {}).get("url", "")
        caption = rich_text(data.get("caption", [])) or kind.capitalize()
        return f"[{caption}]({source})" if source else f"*{caption}*"
    if kind == "embed":
        url = data.get("url", "")
        return f"[{url}]({url})" if url else ""
    if kind == "divider":
        return "---"
    if kind == "table_row":
        cells = data.get("cells", [])
        return "| " + " | ".join(rich_text(cell) for cell in cells) + " |"
    return ""

def get_children(block_id):
    results, cursor = [], None
    while True:
        params = {"page_size": 100}
        if cursor:
            params["start_cursor"] = cursor
        data = api_get(f"/blocks/{block_id}/children", params)
        results.extend(data.get("results", []))
        if not data.get("has_more"):
            break
        cursor = data.get("next_cursor")
    return results

def render_blocks(blocks, depth=0):
    lines = []
    list_number = 0
    for block in blocks:
        kind = block.get("type", "")
        content = block_text(block)
        prefix = "  " * depth
        if kind == "heading_1":
            lines.append(f"# {content}")
        elif kind == "heading_2":
            lines.append(f"## {content}")
        elif kind == "heading_3":
            lines.append(f"### {content}")
        elif kind == "bulleted_list_item":
            lines.append(f"{prefix}- {content}")
        elif kind == "numbered_list_item":
            list_number += 1
            lines.append(f"{prefix}{list_number}. {content}")
        elif kind == "table":
            rows = get_children(block["id"])
            rendered = [block_text(row) for row in rows if row.get("type") == "table_row"]
            if rendered:
                lines.append(rendered[0])
                count = max(1, len(rows[0].get("table_row", {}).get("cells", [])))
                lines.append("| " + " | ".join(["---"] * count) + " |")
                lines.extend(rendered[1:])
        elif content:
            lines.append(content)
        if block.get("has_children") and kind != "table":
            nested = render_blocks(get_children(block["id"]), depth + 1)
            if nested:
                lines.append(nested)
        if content or block.get("has_children"):
            lines.append("")
    return "\n".join(lines).strip()

def main():
    for page_id, destination in PAGES:
        print(f"Exporting {destination} ...")
        markdown = render_blocks(get_children(page_id)).strip() + "\n"
        path = Path(destination)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(markdown, encoding="utf-8")
        print(f"  Wrote {len(markdown)} characters")
    print("Notion export completed.")

if __name__ == "__main__":
    main()
