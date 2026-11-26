"""ListenAndSay local server with a small, read-only News in Levels bridge."""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from datetime import date as Date
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlencode, urlparse
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parent
SITE = "https://www.newsinlevels.com"
USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) EchoLanguageLearning/1.0"
CACHE: dict[str, tuple[float, str]] = {}
CACHE_SECONDS = 300
ARTICLE_BASE_RE = re.compile(r"^https://www\.newsinlevels\.com/products/[a-z0-9-]+$")


def browser_candidates() -> list[str]:
    paths: list[str] = []
    for command in ("chrome.exe", "msedge.exe", "chrome", "msedge"):
        resolved = shutil.which(command)
        if resolved:
            paths.append(resolved)
    program_roots = [
        os.environ.get("PROGRAMFILES"),
        os.environ.get("PROGRAMFILES(X86)"),
        os.environ.get("LOCALAPPDATA"),
    ]
    relative_paths = [
        r"Google\Chrome\Application\chrome.exe",
        r"Microsoft\Edge\Application\msedge.exe",
    ]
    for root in program_roots:
        if not root:
            continue
        for relative_path in relative_paths:
            candidate = str(Path(root) / relative_path)
            if Path(candidate).exists():
                paths.append(candidate)
    unique_paths: list[str] = []
    seen_families: set[str] = set()
    for path in paths:
        family = "edge" if "edge" in Path(path).name.lower() or "edge" in path.lower() else "chrome"
        if path not in unique_paths and family not in seen_families:
            unique_paths.append(path)
            seen_families.add(family)
    return unique_paths


def fetch_text_with_browser(url: str, previous_error: Exception) -> str:
    browsers = browser_candidates()
    if not browsers:
        raise RuntimeError(
            "News in Levels에 연결하지 못했고, 자동 우회에 사용할 Chrome 또는 Edge 실행 파일도 찾지 못했습니다. "
            f"마지막 오류: {previous_error}"
        )

    last_error = str(previous_error) or previous_error.__class__.__name__
    for browser_path in browsers:
        flag_sets = [
            ["--headless=new", "--disable-gpu", "--disable-gpu-sandbox", "--disable-dev-shm-usage"],
            ["--headless", "--disable-gpu", "--disable-gpu-compositing", "--disable-gpu-sandbox", "--disable-dev-shm-usage"],
        ]
        for flags in flag_sets:
            profile_dir = tempfile.mkdtemp(prefix="echo-browser-fetch-")
            command = [
                browser_path,
                *flags,
                "--disable-extensions",
                "--no-default-browser-check",
                "--no-first-run",
                f"--user-data-dir={profile_dir}",
                "--dump-dom",
                url,
            ]
            try:
                completed = subprocess.run(command, capture_output=True, check=False, timeout=8)
                content = completed.stdout.decode("utf-8", errors="replace")
                stderr = completed.stderr.decode("utf-8", errors="replace").strip()
                lower_content = content.lower()
                browser_error_page = any(
                    marker in lower_content
                    for marker in (
                        "err_connection",
                        "err_timed_out",
                        "err_name_not_resolved",
                        "this site can’t be reached",
                        "this site can't be reached",
                        "사이트에 연결할 수 없음",
                    )
                )
                if "<html" in lower_content and not browser_error_page:
                    return content
                last_error = (stderr or f"{Path(browser_path).name} exit {completed.returncode}")[-600:]
            except Exception as error:
                last_error = (str(error) or error.__class__.__name__)[-600:]
            finally:
                shutil.rmtree(profile_dir, ignore_errors=True)

    raise RuntimeError(
        "News in Levels에 연결하지 못했습니다. Python/curl/PowerShell이 막혀 Chrome·Edge 백그라운드 우회까지 시도했지만 실패했습니다. "
        f"마지막 브라우저 오류: {last_error}"
    )


def fetch_text_with_curl(url: str, original_error: Exception) -> str:
    command = [
        "curl.exe",
        "-L",
        "--silent",
        "--show-error",
        "--compressed",
        "--max-time",
        "20",
        "--user-agent",
        USER_AGENT,
        "-H",
        "Accept: text/html,application/xhtml+xml",
        url,
    ]
    try:
        completed = subprocess.run(command, capture_output=True, check=False, timeout=25)
    except FileNotFoundError as error:
        reason = getattr(original_error, "reason", original_error)
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Windows가 Python의 인터넷 접속을 막고 있고 curl.exe 우회도 사용할 수 없습니다. "
            f"Windows 보안/방화벽에서 Python 인터넷 접근을 허용해 주세요. ({reason})"
        ) from error
    except Exception as error:
        detail = str(error) or error.__class__.__name__
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Python 직접 접속과 curl.exe 우회가 모두 실패했습니다. ({detail})"
        ) from error

    if completed.returncode != 0:
        stderr = completed.stderr.decode("utf-8", errors="replace").strip()
        reason = getattr(original_error, "reason", original_error)
        detail = stderr or f"curl exit {completed.returncode}"
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Windows 보안/방화벽 또는 네트워크 정책이 로컬 서버의 외부 접속을 막고 있을 수 있습니다. "
            f"Python 오류: {reason} / curl 오류: {detail}"
        )

    return completed.stdout.decode("utf-8", errors="replace")


def fetch_text_with_powershell(url: str, original_error: Exception, curl_error: Exception) -> str:
    script = (
        "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; "
        "$ProgressPreference = 'SilentlyContinue'; "
        "$headers = @{ 'User-Agent' = $env:ECHO_FETCH_AGENT; 'Accept' = 'text/html,application/xhtml+xml' }; "
        "(Invoke-WebRequest -Uri $env:ECHO_FETCH_URL -UseBasicParsing -Headers $headers -TimeoutSec 20).Content"
    )
    command = [
        "powershell.exe",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        script,
    ]
    env = os.environ.copy()
    env["ECHO_FETCH_URL"] = url
    env["ECHO_FETCH_AGENT"] = USER_AGENT
    try:
        completed = subprocess.run(command, capture_output=True, check=False, timeout=30, env=env)
    except FileNotFoundError as error:
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Python, curl.exe, PowerShell 우회가 모두 사용할 수 없습니다. "
            f"Windows 보안/방화벽에서 Python 인터넷 접근을 허용해 주세요. ({original_error})"
        ) from error
    except Exception as error:
        detail = str(error) or error.__class__.__name__
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Python/curl/PowerShell 재시도가 모두 실패했습니다. ({detail})"
        ) from error

    if completed.returncode != 0:
        stderr = completed.stderr.decode("utf-8", errors="replace").strip()
        detail = stderr or f"PowerShell exit {completed.returncode}"
        raise RuntimeError(
            f"News in Levels에 연결하지 못했습니다. Windows 보안/방화벽 또는 네트워크 정책이 로컬 서버의 외부 접속을 막고 있습니다. "
            f"Python 오류: {original_error} / curl 오류: {curl_error} / PowerShell 오류: {detail}"
        )

    content = completed.stdout.decode("utf-8", errors="replace")
    if not content.strip():
        raise RuntimeError(
            f"News in Levels 응답이 비어 있습니다. Python 오류: {original_error} / curl 오류: {curl_error}"
        )
    return content


def fetch_text(url: str) -> str:
    cached = CACHE.get(url)
    if cached and time.time() - cached[0] < CACHE_SECONDS:
        return cached[1]
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"})
    try:
        with urlopen(request, timeout=15) as response:
            charset = response.headers.get_content_charset() or "utf-8"
            content = response.read().decode(charset, errors="replace")
    except HTTPError as error:
        raise RuntimeError(f"News in Levels가 HTTP {error.code} 응답을 반환했습니다. 잠시 후 다시 시도해 주세요.") from error
    except URLError as error:
        try:
            content = fetch_text_with_curl(url, error)
        except Exception as curl_error:
            try:
                content = fetch_text_with_powershell(url, error, curl_error)
            except Exception as powershell_error:
                content = fetch_text_with_browser(url, powershell_error)
    except Exception as error:
        try:
            content = fetch_text_with_curl(url, error)
        except Exception as curl_error:
            try:
                content = fetch_text_with_powershell(url, error, curl_error)
            except Exception as powershell_error:
                content = fetch_text_with_browser(url, powershell_error)
    CACHE[url] = (time.time(), content)
    return content


def clean_text(value: str) -> str:
    text = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", value))).strip()
    return re.sub(r"\s+([.,!?;:])", r"\1", text)


class CatalogParser(HTMLParser):
    def __init__(self, level: int):
        super().__init__(convert_charrefs=True)
        self.level = level
        self.current_href: str | None = None
        self.current_text: list[str] = []
        self.items: dict[str, str] = {}

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag != "a":
            return
        href = dict(attrs).get("href") or ""
        if "/products/" in href and re.search(rf"-level-{self.level}/?$", href):
            self.current_href = href
            self.current_text = []

    def handle_data(self, data: str) -> None:
        if self.current_href:
            self.current_text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag != "a" or not self.current_href:
            return
        href = self.current_href
        if href.startswith("/"):
            href = SITE + href
        href = href.rstrip("/")
        base = re.sub(r"-level-\d$", "", href)
        title = clean_text(" ".join(self.current_text))
        title = re.sub(r"\s*[–-]\s*level\s*\d\s*$", "", title, flags=re.I).strip()
        if title and not re.fullmatch(r"Level\s*\d", title, flags=re.I):
            self.items[base] = title
        elif base not in self.items:
            self.items[base] = base.rsplit("/", 1)[-1].replace("-", " ").title()
        self.current_href = None
        self.current_text = []


class ArticleParser(HTMLParser):
    VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack: list[tuple[str, set[str]]] = []
        self.in_article_paragraph = False
        self.paragraph_depth = 0
        self.paragraph_text: list[str] = []
        self.paragraphs: list[str] = []
        self.in_h2 = False
        self.h2_text: list[str] = []
        self.headings: list[str] = []
        self.track_id: str | None = None
        self.media_url: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        classes = set((values.get("class") or "").split())
        if tag not in self.VOID_TAGS:
            self.stack.append((tag, classes))
        if tag == "p" and any("upper-content" in cls for _, cls in self.stack):
            self.in_article_paragraph = True
            self.paragraph_depth = len(self.stack)
            self.paragraph_text = []
        if tag == "h2":
            self.in_h2 = True
            self.h2_text = []
        if tag == "iframe":
            source = unquote(html.unescape(values.get("src") or values.get("data-src") or values.get("data-lazy-src") or ""))
            if source.startswith("//"):
                source = f"https:{source}"
            if source and re.search(r"(w\.soundcloud\.com|api\.soundcloud\.com|youtube(?:-nocookie)?\.com/embed|player\.vimeo\.com)", source, re.I):
                self.media_url = source
            match = re.search(r"api\.soundcloud\.com/tracks/(\d+)", source)
            if match:
                self.track_id = match.group(1)

    def handle_data(self, data: str) -> None:
        if self.in_article_paragraph:
            self.paragraph_text.append(data)
        if self.in_h2:
            self.h2_text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag == "p" and self.in_article_paragraph and len(self.stack) == self.paragraph_depth:
            text = clean_text(" ".join(self.paragraph_text))
            if text:
                self.paragraphs.append(text)
            self.in_article_paragraph = False
            self.paragraph_text = []
        if tag == "h2" and self.in_h2:
            text = clean_text(" ".join(self.h2_text))
            if text:
                self.headings.append(text)
            self.in_h2 = False
            self.h2_text = []
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                del self.stack[index:]
                break


def category_urls(category: str, level: int) -> list[str]:
    if category == "news":
        return [f"{SITE}/category/news/?level=level-{level}"]
    if category == "sport":
        return [f"{SITE}/category/sport/?level=level-{level}"]
    search_terms = {
        "economy": ["economy", "business", "money"],
        "health": ["health", "medicine", "medical", "hospital"],
        "science": ["science", "technology"],
    }
    if category in search_terms:
        return [f"{SITE}/?{urlencode({'s': term})}" for term in search_terms[category]]
    return [f"{SITE}/level/level-{level}/"]


def get_catalog(category: str, level: int) -> list[dict[str, str]]:
    parser = CatalogParser(level)
    for url in category_urls(category, level):
        parser.feed(fetch_text(url))
    return [{"base": base, "title": title} for base, title in list(parser.items.items())[:40]]


def split_sentences(paragraphs: list[str]) -> list[str]:
    sentences: list[str] = []
    for paragraph in paragraphs:
        parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9\"“'])", paragraph)
        sentences.extend(part.strip() for part in parts if len(part.strip().split()) >= 2)
    return sentences


def get_article(base: str, level: int) -> dict[str, object]:
    base = base.rstrip("/")
    if not ARTICLE_BASE_RE.fullmatch(base):
        raise ValueError("허용되지 않은 기사 주소입니다.")
    source_url = f"{base}-level-{level}/"
    markup = fetch_text(source_url)
    parser = ArticleParser()
    parser.feed(markup)
    if not parser.track_id:
        decoded_markup = unquote(html.unescape(markup))
        media_match = re.search(
            r"<iframe[^>]+(?:src|data-src|data-lazy-src)=['\"]([^'\"]*(?:w\.soundcloud\.com|api\.soundcloud\.com|youtube(?:-nocookie)?\.com/embed|player\.vimeo\.com)[^'\"]*)['\"]",
            decoded_markup,
            re.I,
        )
        if media_match:
            parser.media_url = media_match.group(1)
            if parser.media_url.startswith("//"):
                parser.media_url = f"https:{parser.media_url}"
        track_match = re.search(r"api\.soundcloud\.com/(?:tracks|playlists)/(\d+)", decoded_markup)
        if track_match:
            parser.track_id = track_match.group(1)
            if not parser.media_url:
                parser.media_url = f"https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/tracks/{parser.track_id}&color=%2327413b&auto_play=false&hide_related=true&show_comments=false&show_user=false&show_reposts=false&show_teaser=false"
    paragraphs = [
        paragraph for paragraph in parser.paragraphs
        if not paragraph.lower().startswith(("difficult words:", "you can watch", "news in levels"))
        and not re.fullmatch(r"\d{2}-\d{2}-\d{4}.*", paragraph)
    ]
    sentences = split_sentences(paragraphs)
    if not sentences:
        raise ValueError("기사 문장을 찾지 못했습니다.")
    raw_title = parser.headings[0] if parser.headings else base.rsplit("/", 1)[-1].replace("-", " ").title()
    title = re.sub(r"\s*[–-]\s*level\s*\d\s*$", "", raw_title, flags=re.I).strip()
    return {
        "base": base,
        "level": level,
        "title": title,
        "sourceUrl": source_url,
        "trackId": parser.track_id,
        "mediaUrl": parser.media_url,
        "paragraphs": paragraphs,
        "sentences": sentences,
        "sentenceCount": len(sentences),
    }


DAILY_CONVERSATION_BANK: dict[str, dict[int, list[list[str]]]] = {
    "routine": {
        1: [
            ["I need a minute.", "잠깐 시간이 필요해.", "need a minute", "잠깐 시간이 필요하다", "need a를 /니더/처럼 붙이고 MINUTE에 힘을 주세요.", "need", "시간 요청", "쉬움"],
            ["I'll be right back.", "금방 돌아올게.", "be right back", "곧 돌아오다", "right back을 한 덩어리로 말하고 BACK을 짧게 닫아요.", "be", "자리 비움", "쉬움"],
            ["That sounds nice.", "그거 괜찮다.", "sounds nice", "좋게 들리다", "sounds의 /z/를 살리고 NICE를 또렷하게 말해요.", "sound", "반응 표현", "쉬움"],
            ["Let me think.", "생각 좀 해볼게.", "let me think", "생각해보게 해줘", "let me는 /레미/처럼 줄이고 THINK에 힘을 주세요.", "let", "생각 시간", "쉬움"],
            ["I'm on my way.", "가는 중이야.", "on my way", "가는 중이다", "on my를 붙이고 WAY를 길게 가져가요.", "be", "이동 표현", "쉬움"],
            ["Can I join you?", "나도 같이 해도 돼?", "join you", "함께하다", "join you를 /조이뉴/처럼 자연스럽게 붙여요.", "join", "참여 표현", "쉬움"],
        ],
        2: [
            ["I'm running a little late.", "나 조금 늦고 있어.", "running a little late", "조금 늦다", "running a를 붙이고 LITTLE은 가볍게 줄여요.", "run", "지각 표현", "적당함"],
            ["Can we move this to tomorrow?", "이거 내일로 옮길 수 있을까?", "move this to tomorrow", "일정을 내일로 옮기다", "move this to를 한 호흡으로 연결해요.", "move", "일정 변경", "적당함"],
            ["I didn't mean it that way.", "그런 뜻은 아니었어.", "mean it that way", "그런 식으로 의미하다", "mean it은 /미닛/처럼 붙이고 WAY를 살려요.", "mean", "오해 풀기", "적당함"],
            ["Thanks for letting me know.", "알려줘서 고마워.", "letting me know", "알려주다", "letting me는 /레링미/처럼 흐르고 KNOW를 길게 말해요.", "let", "감사 표현", "적당함"],
            ["I have a lot on my plate.", "나 할 일이 많아.", "on my plate", "처리할 일이 많다", "a lot on을 붙이고 PLATE를 눌러 말해요.", "have", "바쁨 표현", "적당함"],
            ["Could you walk me through it?", "그거 차근차근 설명해줄래?", "walk me through it", "차근차근 설명하다", "walk me through를 덩어리로 잡고 THROUGH를 길게 말해요.", "walk", "설명 요청", "적당함"],
        ],
        3: [
            ["I see where you're coming from.", "네가 왜 그렇게 말하는지 이해해.", "where you're coming from", "상대 관점을 이해하다", "where you're를 부드럽게 줄이고 COMING FROM을 묶어요.", "see", "공감 표현", "어려움"],
            ["Let's not overthink this.", "이거 너무 복잡하게 생각하지 말자.", "overthink this", "과하게 생각하다", "overthink를 길게 가져가고 THIS를 짧게 닫아요.", "let", "결정 표현", "어려움"],
            ["I could use a second opinion.", "다른 의견이 있으면 좋겠어.", "use a second opinion", "다른 의견이 필요하다", "could use a를 빠르게 붙이고 OPINION에 힘을 주세요.", "use", "의견 요청", "어려움"],
            ["That came out wrong.", "말이 이상하게 나왔어.", "came out wrong", "말이 잘못 나오다", "came out을 /케이마웃/처럼 붙이고 WRONG을 눌러요.", "come", "정정 표현", "어려움"],
            ["Let's circle back to this later.", "이건 나중에 다시 얘기하자.", "circle back to this", "나중에 다시 다루다", "circle back을 덩어리로 말하고 LATER를 낮게 마무리해요.", "circle", "회의 표현", "어려움"],
            ["I don't want to make it awkward.", "어색하게 만들고 싶진 않아.", "make it awkward", "어색하게 만들다", "make it은 붙이고 AWKWARD를 또렷하게 나눠요.", "make", "관계 표현", "어려움"],
        ],
    },
    "coreverbs": {
        1: [
            ["Get some rest tonight.", "오늘 밤 좀 쉬어.", "get some rest", "휴식을 취하다", "get some을 붙이고 REST를 짧게 닫아요.", "get", "기본동사 get", "쉬움"],
            ["Take your time.", "천천히 해.", "take your time", "시간을 갖다", "take your를 /테이켜/처럼 붙이고 TIME을 길게 말해요.", "take", "기본동사 take", "쉬움"],
            ["Make a quick note.", "짧게 메모해.", "make a quick note", "간단히 메모하다", "make a는 /메이커/처럼 붙이고 NOTE를 살려요.", "make", "기본동사 make", "쉬움"],
            ["Have a good day.", "좋은 하루 보내.", "have a good day", "좋은 하루 보내다", "have a는 약하게, GOOD DAY를 한 덩어리로 말해요.", "have", "기본동사 have", "쉬움"],
            ["Give it a try.", "한번 해봐.", "give it a try", "시도해보다", "give it a를 빠르게 붙이고 TRY를 올려요.", "give", "기본동사 give", "쉬움"],
            ["Keep it simple.", "간단하게 해.", "keep it simple", "간단하게 유지하다", "keep it을 붙이고 SIMPLE을 두 박자로 말해요.", "keep", "기본동사 keep", "쉬움"],
        ],
        2: [
            ["Get back to me when you can.", "가능할 때 답 줘.", "get back to me", "답을 주다", "get back to me를 하나의 표현처럼 붙여요.", "get", "응답 표현", "적당함"],
            ["Take a look at this.", "이거 한번 봐.", "take a look at this", "한번 보다", "take a look at을 빠르게 연결하고 THIS를 닫아요.", "take", "확인 표현", "적당함"],
            ["Make sure you save it.", "꼭 저장해.", "make sure", "반드시 확인하다", "make sure를 덩어리로 말하고 SAVE에 힘을 주세요.", "make", "확인 표현", "적당함"],
            ["Have you heard about it?", "그 얘기 들어봤어?", "heard about it", "~에 대해 듣다", "heard about을 연결하고 ABOUT을 약하게 말해요.", "have", "경험 질문", "적당함"],
            ["Give me a heads-up next time.", "다음엔 미리 알려줘.", "give me a heads-up", "미리 알려주다", "give me a는 빠르게, HEADS-UP을 또렷하게 말해요.", "give", "알림 표현", "적당함"],
            ["Keep an eye on the time.", "시간 좀 봐줘.", "keep an eye on", "주의해서 보다", "keep an eye on을 한 덩어리로 붙여요.", "keep", "주의 표현", "적당함"],
        ],
        3: [
            ["Get your point across clearly.", "네 요점을 분명히 전달해.", "get your point across", "요점을 전달하다", "get your point across를 한 호흡으로 연결해요.", "get", "전달 표현", "어려움"],
            ["Take it one step at a time.", "한 번에 한 단계씩 해.", "one step at a time", "한 번에 한 단계씩", "one step at a time을 리듬 있게 나눠 말해요.", "take", "진행 표현", "어려움"],
            ["Make the most of your practice.", "연습 시간을 최대한 활용해.", "make the most of", "최대한 활용하다", "make the most of를 끊지 말고 붙여요.", "make", "활용 표현", "어려움"],
            ["Have someone check your wording.", "누군가에게 표현을 확인받아.", "check your wording", "표현을 확인하다", "check your를 붙이고 WORDING에 힘을 주세요.", "have", "요청 표현", "어려움"],
            ["Give yourself room to improve.", "나아질 여유를 줘.", "give yourself room", "여유를 주다", "give yourself를 부드럽게 연결하고 ROOM을 길게 말해요.", "give", "성장 표현", "어려움"],
            ["Keep the conversation moving.", "대화가 계속 이어지게 해.", "keep the conversation moving", "대화를 이어가다", "keep the conversation을 덩어리로 잡아요.", "keep", "대화 유지", "어려움"],
        ],
    },
    "speed": {
        1: [
            ["Listen without reading first.", "먼저 읽지 말고 들어.", "without reading first", "먼저 읽지 않고", "without reading을 붙이고 FIRST를 짧게 닫아요.", "listen", "입력 순서", "쉬움"],
            ["Pause after each sentence.", "각 문장 뒤에 멈춰.", "after each sentence", "각 문장 뒤에", "after each를 붙이고 SENTENCE를 두 박자로 말해요.", "pause", "쉐도잉 규칙", "쉬움"],
            ["Repeat the short part.", "짧은 부분을 반복해.", "repeat the short part", "짧은 부분을 반복하다", "repeat the를 붙이고 SHORT PART에 박자를 줘요.", "repeat", "반복 훈련", "쉬움"],
            ["Say it with the rhythm.", "리듬에 맞춰 말해.", "with the rhythm", "리듬에 맞춰", "with the는 약하게, RHYTHM을 길게 가져가요.", "say", "리듬 훈련", "쉬움"],
            ["Check only one word.", "단어 하나만 확인해.", "only one word", "단어 하나만", "only one을 붙이고 WORD를 또렷하게 말해요.", "check", "집중 훈련", "쉬움"],
            ["Try again right away.", "바로 다시 해봐.", "right away", "바로", "right away를 끊지 말고 /라이러웨이/처럼 붙여요.", "try", "반복 훈련", "쉬움"],
        ],
        2: [
            ["Don't stop at every unknown word.", "모르는 단어마다 멈추지 마.", "unknown word", "모르는 단어", "unknown은 뒤를 길게, WORD는 짧게 닫아요.", "stop", "듣기 습관", "적당함"],
            ["Focus on the words you can catch.", "잡히는 단어에 집중해.", "words you can catch", "잡을 수 있는 단어", "words you can을 빠르게 붙이고 CATCH를 눌러요.", "focus", "듣기 전략", "적당함"],
            ["Let the sentence flow first.", "문장이 먼저 흐르게 둬.", "sentence flow first", "문장 흐름을 먼저 듣다", "sentence flow를 붙이고 FIRST를 낮게 마무리해요.", "let", "듣기 전략", "적당함"],
            ["Shadow the ending more carefully.", "끝부분을 더 조심히 따라 해.", "ending more carefully", "끝부분을 더 신중하게", "ending more를 붙이고 CAREFULLY를 세 박자로 말해요.", "shadow", "쉐도잉 전략", "적당함"],
            ["Match the speaker's pause.", "화자의 멈춤을 맞춰.", "speaker's pause", "화자의 멈춤", "speaker's를 줄이고 PAUSE를 길게 말해요.", "match", "리듬 전략", "적당함"],
            ["Read it once at natural speed.", "자연 속도로 한 번 읽어.", "natural speed", "자연스러운 속도", "natural은 부드럽게, SPEED에 힘을 주세요.", "read", "속도 훈련", "적당함"],
        ],
        3: [
            ["Train your ears before your eyes.", "눈보다 귀를 먼저 훈련해.", "before your eyes", "눈보다 먼저", "before your를 붙이고 EYES를 길게 말해요.", "train", "입력 우선", "어려움"],
            ["Your brain needs time to predict sounds.", "뇌는 소리를 예측할 시간이 필요해.", "predict sounds", "소리를 예측하다", "predict에 힘을 주고 SOUNDS의 /z/를 살려요.", "need", "듣기 원리", "어려움"],
            ["Reduce the gap between hearing and speaking.", "듣기와 말하기 사이의 간격을 줄여.", "gap between hearing and speaking", "듣기와 말하기 사이의 간격", "gap between을 붙이고 HEARING과 SPEAKING을 대비해요.", "reduce", "쉐도잉 원리", "어려움"],
            ["Don't chase every sound at once.", "모든 소리를 한 번에 쫓지 마.", "every sound at once", "모든 소리를 한 번에", "every sound를 묶고 AT ONCE를 짧게 말해요.", "chase", "듣기 전략", "어려움"],
            ["Copy the stress before the meaning.", "의미보다 강세를 먼저 복사해.", "stress before the meaning", "의미보다 강세 먼저", "stress에 힘을 주고 before the를 약하게 흘려요.", "copy", "강세 훈련", "어려움"],
            ["Build speed after accuracy feels stable.", "정확도가 안정된 뒤 속도를 올려.", "after accuracy feels stable", "정확도가 안정된 뒤", "accuracy와 stable의 강세를 분명히 주세요.", "build", "속도 훈련", "어려움"],
        ],
    },
}


DAILY_BACKDATA_POOLS: dict[str, list[list[str]]] = {
    "routine": [
        ["Could you give me a second?", "잠깐만 시간 줄래?", "give me a second", "잠깐 시간을 주다", "give me a를 빠르게 붙이고 SECOND에 힘을 주세요.", "give", "시간 요청"],
        ["I'll check and get back to you.", "확인하고 다시 알려줄게.", "get back to you", "다시 연락하다", "check and를 가볍게 붙이고 BACK에 힘을 주세요.", "get", "후속 연락"],
        ["That works for me.", "나는 그거 괜찮아.", "works for me", "나에게 맞다", "works for me를 한 덩어리로 말하고 WORKS를 살짝 눌러요.", "work", "일정 동의"],
        ["I might be a few minutes late.", "나 몇 분 늦을 수도 있어.", "might be a few", "몇 분 정도일 수 있다", "might be a를 부드럽게 이어 말하세요.", "be", "지각 알림"],
        ["Do you want to grab coffee?", "커피 한잔할래?", "grab coffee", "커피를 마시다", "want to를 /워너/처럼 줄이고 GRAB을 짧게 말해요.", "want", "가벼운 제안"],
        ["I'm trying to cut back on sugar.", "설탕을 좀 줄이려고 해.", "cut back on", "줄이다", "cut back on을 끊지 말고 한 번에 이어요.", "try", "습관 말하기"],
        ["Can we talk after lunch?", "점심 먹고 이야기할 수 있을까?", "after lunch", "점심 후에", "talk after를 자연스럽게 연결하세요.", "talk", "시간 제안"],
        ["I left my keys at home.", "열쇠를 집에 두고 왔어.", "left my keys", "열쇠를 두고 오다", "left my를 붙이고 KEYS를 길게 말해요.", "leave", "상황 설명"],
        ["Let me know when you're free.", "시간 될 때 알려줘.", "let me know", "알려주다", "let me를 /레미/처럼 줄여 말하세요.", "let", "연락 요청"],
        ["I need to run a quick errand.", "잠깐 볼일 보러 가야 해.", "run a quick errand", "잠깐 볼일을 보다", "run a를 붙이고 QUICK ERRAND를 리듬 있게 말해요.", "run", "일상 일정"],
        ["I didn't sleep well last night.", "어젯밤에 잠을 잘 못 잤어.", "sleep well", "잘 자다", "didn't을 짧게 닫고 SLEEP WELL을 부드럽게 이어요.", "sleep", "컨디션 설명"],
        ["Let's keep it simple today.", "오늘은 간단하게 하자.", "keep it simple", "간단하게 유지하다", "keep it을 붙이고 SIMPLE을 또렷하게 말하세요.", "keep", "진행 방식"],
        ["I'm heading out in ten minutes.", "10분 뒤에 나갈 거야.", "heading out", "나가다", "heading out을 한 덩어리로 말하고 OUT을 살려요.", "head", "이동 알림"],
        ["Could you save me a seat?", "자리 하나 맡아줄래?", "save me a seat", "자리를 맡아주다", "save me a를 빠르게 붙이고 SEAT를 길게 말해요.", "save", "부탁"],
        ["I'm not sure yet.", "아직 잘 모르겠어.", "not sure yet", "아직 확실하지 않다", "sure yet을 너무 끊지 말고 이어 말하세요.", "be", "불확실함"],
        ["That makes sense.", "그 말이 맞네.", "makes sense", "말이 되다", "makes의 /s/를 살리고 SENSE를 짧게 닫아요.", "make", "이해 반응"],
        ["I'm stuck in traffic.", "차가 막혀서 꼼짝 못 해.", "stuck in traffic", "교통 체증에 갇히다", "stuck in을 붙이고 TRAFFIC에 힘을 주세요.", "be", "이동 상황"],
        ["Let's do it another time.", "그건 다음에 하자.", "another time", "다른 때", "do it another를 이어 말하고 TIME을 또렷하게 닫아요.", "do", "일정 변경"],
        ["Can you send me the address?", "주소 보내줄 수 있어?", "send me the address", "주소를 보내주다", "send me the를 빠르게 붙이고 ADDRESS에 힘을 주세요.", "send", "정보 요청"],
        ["I'll take care of it.", "내가 처리할게.", "take care of it", "처리하다", "take care of it을 하나의 표현처럼 이어 말하세요.", "take", "책임 수락"],
        ["I forgot to charge my phone.", "휴대폰 충전하는 걸 깜빡했어.", "forgot to charge", "충전하는 것을 잊다", "forgot to를 부드럽게 줄이고 CHARGE를 길게 말해요.", "forget", "실수 설명"],
        ["Can I call you later?", "나중에 전화해도 돼?", "call you later", "나중에 전화하다", "call you를 /콜유/처럼 붙이고 LATER를 부드럽게 내려요.", "call", "연락 조정"],
        ["I'm almost done.", "거의 다 끝났어.", "almost done", "거의 끝난", "almost의 첫 음절을 짧게 하고 DONE을 닫아주세요.", "be", "진행 상황"],
        ["Let's meet by the entrance.", "입구 쪽에서 만나자.", "by the entrance", "입구 근처에서", "by the를 짧게 붙이고 ENTRANCE를 또렷하게 말해요.", "meet", "장소 약속"],
    ],
    "coreverbs": [
        ["Get back to me when you can.", "가능할 때 답장해줘.", "get back to me", "답을 주다", "get back to me를 한 덩어리처럼 붙여 말하세요.", "get", "기본동사 get"],
        ["Take a look at this.", "이거 한번 봐줘.", "take a look", "한번 보다", "take a look at을 빠르게 연결하세요.", "take", "기본동사 take"],
        ["Make sure you save it.", "꼭 저장해.", "make sure", "반드시 확인하다", "make sure를 붙이고 SAVE에 힘을 주세요.", "make", "기본동사 make"],
        ["Have you heard about it?", "그 얘기 들어봤어?", "heard about it", "~에 대해 듣다", "heard about을 이어 말하고 ABOUT을 가볍게 해요.", "have", "기본동사 have"],
        ["Give me a heads-up next time.", "다음엔 미리 알려줘.", "give me a heads-up", "미리 알려주다", "give me a를 빠르게 붙이고 HEADS-UP을 또렷하게 말해요.", "give", "기본동사 give"],
        ["Keep an eye on the time.", "시간 좀 봐줘.", "keep an eye on", "주의해서 보다", "keep an eye on을 끊지 말고 이어요.", "keep", "기본동사 keep"],
        ["Bring it up in the meeting.", "회의에서 그 얘기 꺼내줘.", "bring it up", "화제로 꺼내다", "bring it up을 붙이고 MEETING은 가볍게 내려요.", "bring", "구동사"],
        ["Put it on the calendar.", "그거 캘린더에 넣어줘.", "put it on", "올려두다/넣다", "put it on을 짧게 붙여 말하세요.", "put", "기본동사 put"],
        ["Pick it up on your way home.", "집에 가는 길에 그거 가져와.", "pick it up", "집어 오다", "pick it up on your를 자연스럽게 연결해요.", "pick", "구동사"],
        ["Set it aside for later.", "그건 나중을 위해 따로 둬.", "set it aside", "따로 두다", "set it aside를 한 덩어리로 말하세요.", "set", "기본동사 set"],
        ["Run it by me first.", "먼저 나한테 확인받아.", "run it by me", "의견을 묻다", "run it by me를 빠르게 이어 말해요.", "run", "구어체 동사"],
        ["Turn it down a little.", "그거 조금 줄여줘.", "turn it down", "줄이다", "turn it down을 붙이고 LITTLE을 짧게 말하세요.", "turn", "구동사"],
        ["Figure it out together.", "같이 해결해보자.", "figure it out", "해결하다", "figure it out을 리듬 있게 붙여요.", "figure", "구동사"],
        ["Hold on a second.", "잠깐만 기다려.", "hold on a second", "잠깐 기다리다", "hold on a를 부드럽게 붙이고 SECOND를 살려요.", "hold", "대화 조절"],
        ["Come up with another idea.", "다른 아이디어를 생각해봐.", "come up with", "생각해내다", "come up with를 하나처럼 이어 말하세요.", "come", "구동사"],
        ["Look it over tonight.", "오늘 밤에 검토해줘.", "look it over", "검토하다", "look it over를 끊지 말고 OVER를 살려요.", "look", "구동사"],
        ["Work it into your schedule.", "네 일정에 맞춰 넣어봐.", "work it into", "끼워 넣다", "work it into를 빠르게 붙여 말해요.", "work", "일정 조정"],
        ["Pass it along to the team.", "팀에 전달해줘.", "pass it along", "전달하다", "pass it along을 부드럽게 연결하세요.", "pass", "구동사"],
        ["Write it down before you forget.", "잊기 전에 적어둬.", "write it down", "적어두다", "write it down before를 이어 말하세요.", "write", "기본동사 write"],
        ["Follow up with her tomorrow.", "내일 그녀에게 후속 연락해.", "follow up with", "후속 연락하다", "follow up with를 한 덩어리처럼 말해요.", "follow", "업무 표현"],
        ["Call it off if it rains.", "비 오면 취소해.", "call it off", "취소하다", "call it off를 자연스럽게 이어 말하세요.", "call", "구동사"],
        ["Point it out if you notice it.", "눈치채면 짚어줘.", "point it out", "지적하다", "point it out if를 끊지 말고 이어요.", "point", "구동사"],
        ["Drop by when you're nearby.", "근처에 있으면 들러.", "drop by", "잠깐 들르다", "drop by를 짧게 말하고 NEARBY를 내려요.", "drop", "구동사"],
        ["Clear it up before Friday.", "금요일 전에 정리해.", "clear it up", "분명히 정리하다", "clear it up before를 한 호흡으로 말해요.", "clear", "구동사"],
    ],
    "speed": [
        ["Listen without reading first.", "먼저 읽지 말고 들어.", "without reading first", "먼저 읽지 않고", "without reading을 붙이고 FIRST를 짧게 닫아요.", "listen", "듣기 순서"],
        ["Pause after each sentence.", "각 문장 뒤에 멈춰.", "after each sentence", "각 문장 뒤에", "after each를 붙이고 SENTENCE를 또렷하게 말해요.", "pause", "쉐도잉 규칙"],
        ["Repeat the last three words.", "마지막 세 단어를 반복해.", "last three words", "마지막 세 단어", "last three를 자연스럽게 붙이고 WORDS의 /z/를 살려요.", "repeat", "반복 훈련"],
        ["Say it at half speed.", "절반 속도로 말해.", "half speed", "절반 속도", "half의 /f/를 살리고 SPEED를 길게 말하세요.", "say", "속도 조절"],
        ["Copy the speaker's stress.", "화자의 강세를 따라 해.", "speaker's stress", "화자의 강세", "speaker's를 부드럽게 말하고 STRESS를 눌러요.", "copy", "강세 훈련"],
        ["Skip the translation first.", "처음엔 번역을 건너뛰어.", "skip the translation", "번역을 건너뛰다", "skip the를 붙이고 TRANSLATION은 길게 가요.", "skip", "듣기 전략"],
        ["Catch the main verb.", "주요 동사를 잡아내.", "main verb", "주요 동사", "main을 살리고 VERB를 짧게 닫아요.", "catch", "핵심 파악"],
        ["Notice the ending sound.", "끝소리를 알아차려.", "ending sound", "끝소리", "ending sound를 이어 말하고 SOUND를 닫아요.", "notice", "소리 포인트"],
        ["Read it once out loud.", "한 번 소리 내서 읽어.", "out loud", "소리 내서", "read it once를 붙이고 OUT LOUD를 또렷하게 말해요.", "read", "소리 읽기"],
        ["Shadow the sentence twice.", "문장을 두 번 쉐도잉해.", "sentence twice", "문장을 두 번", "sentence twice를 끊지 말고 이어요.", "shadow", "쉐도잉 반복"],
        ["Mark the words that connect.", "연결되는 단어를 표시해.", "words that connect", "연결되는 단어", "words that을 빠르게 붙이고 CONNECT에 힘을 주세요.", "mark", "연결음"],
        ["Keep your eyes off the text.", "글에서 눈을 떼.", "eyes off the text", "글에서 눈을 떼다", "eyes off를 이어 말하고 TEXT를 짧게 닫아요.", "keep", "듣기 집중"],
        ["Let the sound come first.", "소리가 먼저 오게 해.", "sound come first", "소리가 먼저 오다", "sound come을 붙이고 FIRST를 내려요.", "let", "소리 우선"],
        ["Match the pause and rhythm.", "멈춤과 리듬을 맞춰.", "pause and rhythm", "멈춤과 리듬", "pause and를 붙이고 RHYTHM을 길게 말해요.", "match", "리듬 맞추기"],
        ["Check the phrase after listening.", "들은 뒤 표현을 확인해.", "after listening", "들은 뒤에", "after listening을 한 덩어리로 말하세요.", "check", "확인 순서"],
        ["Try again without stopping.", "멈추지 말고 다시 해봐.", "without stopping", "멈추지 않고", "without stopping을 부드럽게 이어요.", "try", "연속 훈련"],
        ["Slow down the hard part.", "어려운 부분을 천천히 해.", "hard part", "어려운 부분", "slow down the를 붙이고 HARD PART를 눌러요.", "slow", "속도 조절"],
        ["Speed up only after it feels easy.", "쉽게 느껴진 뒤에만 속도를 올려.", "after it feels easy", "쉽게 느껴진 뒤에", "after it feels를 부드럽게 연결하세요.", "speed", "단계 훈련"],
        ["Focus on the stressed word.", "강세가 있는 단어에 집중해.", "stressed word", "강세 단어", "focus on을 붙이고 STRESSED WORD를 또렷하게 말해요.", "focus", "강세 듣기"],
        ["Record one clean version.", "깔끔한 버전 하나를 녹음해.", "clean version", "깔끔한 버전", "record one을 붙이고 CLEAN VERSION을 살려요.", "record", "녹음 훈련"],
        ["Listen for the small words.", "작은 기능어를 들어봐.", "small words", "작은 단어", "listen for를 붙이고 SMALL WORDS를 부드럽게 말해요.", "listen", "기능어 듣기"],
        ["Blend the words together.", "단어들을 이어 말해.", "blend the words", "단어를 연결하다", "blend the를 붙이고 WORDS TOGETHER를 자연스럽게 이어요.", "blend", "연결음"],
        ["Check the sentence after you try.", "시도한 뒤 문장을 확인해.", "after you try", "시도한 뒤에", "after you를 빠르게 붙이고 TRY를 살려요.", "check", "학습 순서"],
        ["Copy the melody, not just the words.", "단어뿐 아니라 억양도 따라 해.", "copy the melody", "억양을 따라 하다", "copy the melody를 리듬 있게 말하세요.", "copy", "억양 훈련"],
    ],
}


def expanded_daily_rows(pack_id: str, level: int, originals: list[list[str]]) -> list[list[str]]:
    difficulty = "쉬움" if level == 1 else "적당함" if level == 2 else "어려움"
    expanded = [row + [difficulty] for row in DAILY_BACKDATA_POOLS.get(pack_id, [])]
    return expanded + originals if expanded else originals


def daily_seed(date_key: str, pack_id: str, level: int) -> int:
    text = f"{date_key}:{pack_id}:{level}"
    return sum((index + 1) * ord(char) for index, char in enumerate(text))


def daily_ordinal(date_key: str) -> int:
    year, month, day = (int(part) for part in date_key.split("-"))
    return Date(year, month, day).toordinal()


def permutation_count(length: int, count: int) -> int:
    total = 1
    for size in range(length, length - count, -1):
        total *= size
    return total


def rotate_rows(rows: list[list[str]], date_key: str, pack_id: str, level: int, count: int = 4) -> list[list[str]]:
    if not rows:
        return []
    take = min(count, len(rows))
    available = list(rows)
    seed = (daily_seed(date_key, pack_id, level) + daily_ordinal(date_key) * 2654435761) & 0xFFFFFFFF
    for index in range(len(available) - 1, 0, -1):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        swap_index = seed % (index + 1)
        available[index], available[swap_index] = available[swap_index], available[index]
    return available[:take]


def get_daily_conversation(date_key: str) -> dict[str, object]:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date_key):
        date_key = time.strftime("%Y-%m-%d")
    titles = {
        "routine": "Daily conversation refresh",
        "coreverbs": "Daily core verb refresh",
        "speed": "Daily listening speed refresh",
    }
    descriptions = {
        "routine": "오늘 날짜 기준으로 바뀌는 일상 회화 구어체 쉐도잉 팩입니다.",
        "coreverbs": "오늘의 기본동사와 자주 쓰는 덩어리를 바꿔 반복합니다.",
        "speed": "오늘의 듣기 속도와 쉐도잉 리듬을 다르게 훈련합니다.",
    }
    source_keys = {"routine": "wikibooks", "coreverbs": "commonvoice", "speed": "openesl"}
    urls = {
        "routine": "https://en.wikibooks.org/wiki/English_in_Use/Conversation_Pieces",
        "coreverbs": "https://commonvoice.mozilla.org/",
        "speed": "https://www.open-esl.org/TermsOfUse.php",
    }
    packs: dict[str, object] = {}
    for pack_id, levels in DAILY_CONVERSATION_BANK.items():
        packs[pack_id] = {
            "category": "daily" if pack_id == "routine" else "verbs" if pack_id == "coreverbs" else "listening",
            "title": f"{titles[pack_id]} · {date_key}",
            "sourceKey": source_keys[pack_id],
            "description": descriptions[pack_id],
            "url": urls[pack_id],
            "dailyDate": date_key,
            "levels": {
                str(level): rotate_rows(expanded_daily_rows(pack_id, level, rows), date_key, pack_id, level)
                for level, rows in levels.items()
            },
        }
    return {
        "date": date_key,
        "refresh": "daily",
        "packs": packs,
    }


class ListenAndSayHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def send_json(self, status: int, payload: object) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if not parsed.path.startswith("/api/"):
            return super().do_GET()
        query = parse_qs(parsed.query)
        try:
            if parsed.path == "/api/health":
                return self.send_json(200, {"ok": True, "service": "echo", "time": int(time.time())})
            if parsed.path == "/api/daily-conversation":
                date_key = query.get("date", [time.strftime("%Y-%m-%d")])[0]
                return self.send_json(200, get_daily_conversation(date_key))
            level = int(query.get("level", ["1"])[0])
            if level not in {1, 2, 3}:
                raise ValueError("레벨은 1, 2, 3만 지원합니다.")
            if parsed.path == "/api/articles":
                category = query.get("category", ["all"])[0]
                return self.send_json(200, {"category": category, "level": level, "articles": get_catalog(category, level)})
            if parsed.path == "/api/article":
                base = query.get("base", [""])[0]
                return self.send_json(200, get_article(base, level))
            self.send_json(404, {"error": "API를 찾지 못했습니다."})
        except Exception as exc:
            message = str(exc) or exc.__class__.__name__
            self.send_json(502, {"error": message})


def main() -> None:
    default_port = 8766
    env_port = os.environ.get("PORT")
    if env_port:
        try:
            default_port = int(env_port)
        except ValueError:
            default_port = 8766
    argument_parser = argparse.ArgumentParser()
    argument_parser.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    argument_parser.add_argument("--port", type=int, default=default_port)
    args = argument_parser.parse_args()
    server = ThreadingHTTPServer((args.host, args.port), ListenAndSayHandler)
    display_host = "127.0.0.1" if args.host in {"0.0.0.0", ""} else args.host
    print(f"ListenAndSay is running at http://{display_host}:{args.port}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
