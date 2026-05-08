.run nano scraper.py | #!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os
import re
import sys
import json
import time
import math
import httpx
import sqlite3
import random
import hashlib
import asyncio
import traceback
import urllib.parse
import urllib.robotparser
from datetime import datetime, timezone, timedelta
from typing import Optional, Tuple, Dict, Any, List

try:
    from bs4 import BeautifulSoup
except ImportError:
    BeautifulSoup = None

# OpenAI client (v1)
try:
    from openai import OpenAI
except Exception:
    OpenAI = None

# Playwright optional
PLAYWRIGHT_AVAILABLE = False
try:
    from playwright.async_api import async_playwright
    PLAYWRIGHT_AVAILABLE = True
except Exception:
    PLAYWRIGHT_AVAILABLE = False

USER_AGENTS = [
    # Beberapa UA umum (rotasi ringan)
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36",
]

DEFAULT_HEADERS = {
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9,id;q=0.8",
    "Cache-Control": "no-cache",
    "Pragma": "no-cache",
}

DB_PATH = os.environ.get("SCRAPER_DB", "scraper_state.db")
AI_MODEL = os.environ.get("SCRAPER_AI_MODEL", "gpt-4o-mini")
AI_ENABLED = bool(os.environ.get("OPENAI_API_KEY")) and OpenAI is not None

ROBOTS_CACHE: Dict[str, urllib.robotparser.RobotFileParser] = {}

class ScraperError(Exception):
    pass

def log(msg: str):
    ts = datetime.now(timezone.utc).isoformat()
    print(f"[{ts}] {msg}", file=sys.stderr)

def ensure_db():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS page_snapshots (
        url TEXT PRIMARY KEY,
        last_hash TEXT,
        last_content TEXT,
        last_checked TEXT
    )
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS tracking_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        url TEXT NOT NULL,
        plan_json TEXT NOT NULL,
        frequency_minutes INTEGER DEFAULT 60,
        next_run TEXT,
        created_at TEXT,
        UNIQUE(url)
    )
    """)
    conn.commit()
    conn.close()

def canonicalize_url(url: str) -> str:
    u = urllib.parse.urlsplit(url)
    scheme = u.scheme.lower() or "http"
    netloc = u.netloc.lower()
    path = u.path or "/"
    query = "&".join(sorted(urllib.parse.parse_qsl(u.query)))
    new_url = urllib.parse.urlunsplit((scheme, netloc, path, query, ""))
    return new_url

def get_robots_parser(url: str) -> urllib.robotparser.RobotFileParser:
    base = urllib.parse.urlsplit(url)
    robots_url = f"{base.scheme}://{base.netloc}/robots.txt"
    if robots_url in ROBOTS_CACHE:
        return ROBOTS_CACHE[robots_url]
    rp = urllib.robotparser.RobotFileParser()
    rp.set_url(robots_url)
    try:
        rp.read()
    except Exception:
        pass
    ROBOTS_CACHE[robots_url] = rp
    return rp

def allowed_by_robots(url: str, user_agent: str = "ScraperBot"):
    rp = get_robots_parser(url)
    try:
        return rp.can_fetch(user_agent, url)
    except Exception:
        # Jika robots gagal dibaca, tetap berhati-hati: default True
        return True

def polite_delay():
    time.sleep(random.uniform(1.0, 2.5))

def build_headers():
    headers = dict(DEFAULT_HEADERS)
    headers["User-Agent"] = random.choice(USER_AGENTS)
    return headers

async def fetch_rendered(url: str, timeout: int = 25) -> str:
    if not PLAYWRIGHT_AVAILABLE:
        raise ScraperError("Playwright tidak tersedia. Install: pip install playwright && playwright install chromium")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        try:
            context = await browser.new_context(user_agent=random.choice(USER_AGENTS))
            page = await context.new_page()
            await page.goto(url, timeout=timeout * 1000, wait_until="domcontentloaded")
            # Tunggu jaringan relatif idle
            try:
                await page.wait_for_load_state("networkidle", timeout=timeout * 1000)
            except Exception:
                pass
            html = await page.content()
            await context.close()
        finally:
            await browser.close()
        return html

def fetch_html(url: str, render_js: bool = False, timeout: int = 20) -> str:
    if not allowed_by_robots(url):
        raise ScraperError(f"Akses ditolak oleh robots.txt: {url}")

    polite_delay()
    if render_js:
        # Jalankan event loop asinkron untuk Playwright
        return asyncio.run(fetch_rendered(url))

    with httpx.Client(timeout=timeout, follow_redirects=True, headers=build_headers()) as client:
        r = client.get(url)
        r.raise_for_status()
        ctype = r.headers.get("Content-Type", "")
        if "text/html" not in ctype and "application/xhtml+xml" not in ctype:
            # Tetap kembalikan konten apa adanya, tapi beri peringatan
            log(f"Warning: Content-Type bukan HTML: {ctype}")
        return r.text

def extract_text_and_links(html: str, base_url: str) -> Dict[str, Any]:
    if BeautifulSoup is None:
        raise ScraperError("beautifulsoup4 belum terpasang. pip install beautifulsoup4")
    soup = BeautifulSoup(html, "lxml") if "lxml" in sys.modules else BeautifulSoup(html, "html.parser")

    # Heuristik sederhana untuk main content
    candidates = []
    for sel in ["main", "article", "[role=main]", ".content", ".post", "#content", ".entry-content"]:
        found = soup.select_one(sel)
        if found:
            candidates.append(found)
    main_node = candidates[0] if candidates else soup.body or soup

    # Bersihkan skrip/style/nav/aside/footer
    for tag in main_node.find_all(["script", "style", "noscript", "nav", "aside", "footer"]):
        tag.decompose()

    text = main_node.get_text(separator="\n", strip=True)

    links = []
    for a in soup.find_all("a", href=True):
        href = urllib.parse.urljoin(base_url, a.get("href"))
        anchor = a.get_text(" ", strip=True)
        links.append({"href": href, "text": anchor})

    # Title
    title = (soup.title.get_text(strip=True) if soup.title else "") or ""

    return {
        "title": title,
        "text": text,
        "links": links,
    }

def hash_content(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8", errors="ignore")).hexdigest()

def ai_client() -> Optional[Any]:
    if not AI_ENABLED:
        return None
    return OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))

def ai_plan_from_instruction(url: str, instruction: str) -> Dict[str, Any]:
    """
    Mengubah instruksi natural jadi rencana JSON modular.
    Jika AI tidak tersedia, kembalikan plan default.
    """
    default_plan = {
        "goal": "Ekstraksi konten utama dan ringkas hasil.",
        "content_focus": ["title", "text"],
        "selectors": [],
        "follow_links": {
            "enabled": False,
            "allow_patterns": [],
            "deny_patterns": []
        },
        "deduplicate": True,
        "transform": {
            "summarize": True,
            "style": "ringkas-berpoin"
        },
        "tracking": {
            "enabled": False,
            "frequency_minutes": 60,
            "change_detection": "text",
            "notify_via": "stdout"
        }
    }
    client = ai_client()
    if client is None:
        return default_plan

    sys_prompt = (
        "Kamu pembuat rencana scraping. Output hanya JSON valid dengan kunci berikut:\n"
        "{goal, content_focus[], selectors[], follow_links{enabled,allow_patterns[],deny_patterns[]}, "
        "deduplicate(bool), transform{summarize(bool), style(string)}, "
        "tracking{enabled(bool), frequency_minutes(int), change_detection(oneof:text,dom,regex), notify_via(oneof:stdout,webhook,none)}}.\n"
        "Jangan sertakan komentar. Sesuaikan dengan instruksi dan URL."
    )
    user_prompt = f"URL: {url}\nInstruksi: {instruction}\nBuat rencana JSON."
    try:
        resp = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
        )
        content = resp.choices[0].message.content.strip()
        # Bersihkan backticks bila ada
        content = re.sub(r"^```(?:json)?|```$", "", content, flags=re.MULTILINE).strip()
        plan = json.loads(content)
        # Validasi minimal
        for k in ["goal", "content_focus", "follow_links", "transform", "tracking"]:
            if k not in plan:
                plan[k] = default_plan.get(k)
        return plan
    except Exception as e:
        log(f"AI plan gagal, pakai default. Err: {e}")
        return default_plan

def ai_transform_output(extracted: Dict[str, Any], plan: Dict[str, Any], instruction: str) -> Dict[str, Any]:
    """
    Gunakan AI untuk merangkum/mentransformasi sesuai plan.
    """
    client = ai_client()
    if client is None or not plan.get("transform", {}).get("summarize", False):
        # Tanpa AI, kembalikan hasil mentah
        return {
            "title": extracted.get("title"),
            "summary": None,
            "text": extracted.get("text"),
            "links": extracted.get("links", []),
        }

    max_text = extracted.get("text", "")[:20000]  # batasi panjang
    sys_prompt = (
        "Kamu asisten data. Ringkas/transformasi konten sesuai style pengguna. "
        "Jawab ringkas, gunakan bullet bila sesuai. "
        "Output JSON dengan kunci {title, summary, kept_fields}."
    )
    user_prompt = (
        f"Instruksi pengguna: {instruction}\n"
        f"Gaya/Style: {plan.get('transform', {}).get('style','ringkas')}\n\n"
        f"Judul:\n{extracted.get('title','')}\n\n"
        f"Teks:\n{max_text}\n"
    )
    try:
        resp = client.chat.completions.create(
            model=AI_MODEL,
            messages=[
                {"role": "system", "content": sys_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.2,
        )
        content = resp.choices[0].message.content.strip()
        content = re.sub(r"^```(?:json)?|```$", "", content, flags=re.MULTILINE).strip()
        out = json.loads(content)
        # Lengkapi bila perlu
        out.setdefault("title", extracted.get("title"))
        out.setdefault("summary", "")
        out.setdefault("kept_fields", ["title", "summary"])
        return {
            "title": out.get("title"),
            "summary": out.get("summary"),
            "text": extracted.get("text"),
            "links": extracted.get("links", []),
        }
    except Exception as e:
        log(f"AI transform gagal, kembalikan mentah. Err: {e}")
        return {
            "title": extracted.get("title"),
            "summary": None,
            "text": extracted.get("text"),
            "links": extracted.get("links", []),
        }

def deduplicate_links(links: List[Dict[str, str]]) -> List[Dict[str, str]]:
    seen = set()
    out = []
    for l in links:
        u = canonicalize_url(l["href"])
        if u in seen:
            continue
        seen.add(u)
        out.append({"href": u, "text": l.get("text", "")})
    return out

def should_follow(url: str, plan: Dict[str, Any]) -> bool:
    fl = plan.get("follow_links", {})
    if not fl.get("enabled", False):
        return False
    allow = fl.get("allow_patterns", [])
    deny = fl.get("deny_patterns", [])
    u = url.lower()
    if any(re.search(p, u) for p in deny):
        return False
    if allow and any(re.search(p, u) for p in allow):
        return True
    # jika tidak ada allow list, default jangan ikuti
    return False

def crawl_follow_links(base_url: str, links: List[Dict[str, str]], limit: int = 5) -> List[Dict[str, Any]]:
    results = []
    count = 0
    for l in links:
        if count >= limit:
            break
        u = l["href"]
        try:
            if not allowed_by_robots(u):
                continue
            html = fetch_html(u, render_js=False)
            data = extract_text_and_links(html, u)
            results.append({"url": u, "title": data.get("title"), "text": data.get("text")[:2000]})
            count += 1
        except Exception as e:
            log(f"Gagal follow link {u}: {e}")
            continue
    return results

def parse_scraper_command(raw: str) -> Tuple[str, str]:
    """
    Format: .scraper <url> | <instruksi bebas>
    """
    s = raw.strip()
    if not s.startswith(".scraper"):
        raise ScraperError("Perintah harus diawali '.scraper'")
    s = s[len(".scraper"):].strip()
    if "|" in s:
        url_part, instr_part = s.split("|", 1)
        url = url_part.strip()
        instr = instr_part.strip()
    else:
        # tanpa instruksi
        parts = s.split()
        url = parts[0]
        instr = ""
    if not re.match(r"^https?://", url):
        raise ScraperError("URL harus diawali http(s)://")
    return url, instr

def schedule_tracking(url: str, plan: Dict[str, Any]):
    if not plan.get("tracking", {}).get("enabled", False):
        return
    freq = int(plan["tracking"].get("frequency_minutes", 60) or 60)
    now = datetime.now(timezone.utc)
    next_run = now + timedelta(minutes=freq)
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("""
    INSERT INTO tracking_jobs(url, plan_json, frequency_minutes, next_run, created_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(url) DO UPDATE SET
        plan_json=excluded.plan_json,
        frequency_minutes=excluded.frequency_minutes,
        next_run=excluded.next_run
    """, (url, json.dumps(plan), freq, next_run.isoformat(), now.isoformat()))
    conn.commit()
    conn.close()
    log(f"Tracking dijadwalkan setiap {freq} menit untuk: {url}")

def run_tracking_loop(cycle_seconds: int = 30):
    ensure_db()
    log("Memulai tracking loop. Tekan Ctrl+C untuk berhenti.")
    while True:
        try:
            now = datetime.now(timezone.utc)
            conn = sqlite3.connect(DB_PATH)
            cur = conn.cursor()
            cur.execute("SELECT id, url, plan_json, frequency_minutes, next_run FROM tracking_jobs")
            jobs = cur.fetchall()
            for job in jobs:
                jid, url, plan_json, freq, next_run = job
                plan = json.loads(plan_json)
                if not next_run:
                    due = True
                else:
                    due = datetime.fromisoformat(next_run) <= now
                if not due:
                    continue
                # Eksekusi tracking
                try:
                    html = fetch_html(url, render_js=False)
                    data = extract_text_and_links(html, url)
                    text = data.get("text", "")
                    content_hash = hash_content(text)
                    # load snapshot
                    cur2 = conn.cursor()
                    cur2.execute("SELECT last_hash, last_content FROM page_snapshots WHERE url=?", (url,))
                    row = cur2.fetchone()
                    changed = False
                    if not row:
                        changed = True
                        cur2.execute("INSERT INTO page_snapshots(url, last_hash, last_content, last_checked) VALUES (?,?,?,?)",
                                     (url, content_hash, text, now.isoformat()))
                    else:
                        last_hash, last_content = row
                        if last_hash != content_hash:
                            changed = True
                            cur2.execute("UPDATE page_snapshots SET last_hash=?, last_content=?, last_checked=? WHERE url=?",
                                         (content_hash, text, now.isoformat(), url))
                        else:
                            cur2.execute("UPDATE page_snapshots SET last_checked=? WHERE url=?",
                                         (now.isoformat(), url))
                    # Notifikasi
                    if changed and plan.get("tracking", {}).get("notify_via", "stdout") == "stdout":
                        print(f"[TRACK-CHANGE] {url} berubah pada {now.isoformat()}")
                    # jadwalkan next run
                    new_next = now + timedelta(minutes=int(freq or 60))
                    cur2.execute("UPDATE tracking_jobs SET next_run=? WHERE id=?", (new_next.isoformat(), jid))
                    conn.commit()
                except Exception as e:
                    log(f"Tracking gagal untuk {url}: {e}")
                    traceback.print_exc()
            conn.close()
        except KeyboardInterrupt:
            log("Tracking dihentikan oleh pengguna.")
            break
        except Exception as e:
            log(f"Loop error: {e}")
        time.sleep(cycle_seconds)

def run_once_from_command(raw: str) -> Dict[str, Any]:
    """
    Jalankan sekali berdasarkan input .scraper <url> | <instruksi>.
    """
    ensure_db()
    url, instruction = parse_scraper_command(raw)
    plan = ai_plan_from_instruction(url, instruction or "Ringkas isi halaman ini.")
    html = fetch_html(url, render_js=False)
    extracted = extract_text_and_links(html, url)

    if plan.get("deduplicate", True):
        extracted["links"] = deduplicate_links(extracted.get("links", []))

    # Follow links (terbatas)
    followed = []
    if plan.get("follow_links", {}).get("enabled", False):
        allowed_links = [l for l in extracted["links"] if should_follow(l["href"], plan)]
        followed = crawl_follow_links(url, allowed_links, limit=5)

    transformed = ai_transform_output(extracted, plan, instruction)

    # Jadwalkan tracking jika diminta
    schedule_tracking(url, plan)

    result = {
        "url": url,
        "plan": plan,
        "extracted": {
            "title": extracted.get("title"),
            "text_sample": extracted.get("text", "")[:1000],
            "links_count": len(extracted.get("links", [])),
        },
        "followed_samples": followed,
        "output": transformed,
    }
    return result

def main():
    """
    Mode CLI:
    1) Jalankan sekali dengan input bergaya plugin:
       python plugin_scraper.py ".scraper https://example.com/ | buatkan fitur tracking web ini ..."

    2) Jalankan tracker loop:
       python plugin_scraper.py --run-tracker
    """
    if len(sys.argv) >= 2 and sys.argv[1] == "--run-tracker":
        run_tracking_loop()
        return
    if len(sys.argv) < 2:
        print("Usage:\n  plugin_scraper.py \".scraper <url> | <instruksi>\"\n  plugin_scraper.py --run-tracker")
        sys.exit(1)
    raw = sys.argv[1]
    try:
        result = run_once_from_command(raw)
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except Exception as e:
        log(f"Error: {e}")
        sys.exit(2)

if __name__ == "__main__":
    main()