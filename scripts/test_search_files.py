"""Guard for robots.txt, sitemap.xml and the share card: python3 -I scripts/test_search_files.py

Fails if robots.txt blocks crawling or does not name the sitemap, if the sitemap lists an address that
is not a real page of this repository (or is not on the apex https://nomadicalmanac.com), if the page
that index.html declares canonical is missing from the sitemap, if a page marked noindex is listed,
or if the share image is missing, is not 1200x630 or the card tags in index.html do not point at it.
A page is an index.html that Git tracks or does not ignore, so other projects in the same folder are not read.
"""
import os
import re
import struct
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORIGIN = "https://nomadicalmanac.com"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
NOT_PAGES = ("reports", "docs", "lib", "assets", "data", "scripts")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from repo_files import git_env, git_files  # noqa: E402


def read(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
        return fh.read()


def sitemap_urls():
    return [e.text.strip() for e in ET.fromstring(read("sitemap.xml")).findall("s:url/s:loc", NS)]


def file_for(url):
    path = urlparse(url).path
    return os.path.join(ROOT, path.lstrip("/"), "index.html") if path.endswith("/") else os.path.join(ROOT, path.lstrip("/"))


def page_files(root):
    """index.html of root and of each top folder, as far as they belong to this repository."""
    pages = ["index.html"] + [d + "/index.html" for d in sorted(os.listdir(root))
                              if os.path.isdir(os.path.join(root, d)) and not d.startswith(".") and d not in NOT_PAGES]
    listed = git_files(root)
    return [p for p in pages if os.path.isfile(os.path.join(root, p)) and (listed is None or p in listed)]


def tag_content(html, pattern):
    m = re.search(pattern, html)
    return m.group(1) if m else None


class SearchFiles(unittest.TestCase):
    def test_robots_allows_all_and_names_sitemap(self):
        lines = [l.strip() for l in read("robots.txt").splitlines() if l.strip() and not l.startswith("#")]
        self.assertIn("User-agent: *", lines)
        self.assertIn("Sitemap: %s/sitemap.xml" % ORIGIN, lines)
        for l in lines:
            self.assertFalse(re.match(r"(?i)disallow:\s*/\s*$", l), "robots.txt must not block the whole site")

    def test_sitemap_entries_exist_and_are_canonical(self):
        urls = sitemap_urls()
        self.assertTrue(urls, "sitemap.xml lists no address")
        self.assertEqual(len(urls), len(set(urls)), "duplicate address in sitemap.xml")
        for u in urls:
            self.assertTrue(u.startswith(ORIGIN + "/"), "%s is not on the apex %s" % (u, ORIGIN))
            self.assertNotIn("?", u)
            self.assertNotIn("#", u)
            f = file_for(u)
            self.assertTrue(os.path.isfile(f), "sitemap lists %s but %s does not exist" % (u, os.path.relpath(f, ROOT)))
            with open(f, encoding="utf-8", errors="replace") as fh:
                self.assertNotRegex(fh.read(), r'(?i)<meta\s+name="robots"\s+content="[^"]*noindex',
                                    "%s is marked noindex but listed" % u)

    def test_every_canonical_page_is_listed(self):
        urls = set(sitemap_urls())
        pages = page_files(ROOT)
        self.assertIn("index.html", pages)
        for p in pages:
            html = read(p)
            if re.search(r'(?i)<meta\s+name="robots"\s+content="[^"]*noindex', html):
                continue
            canon = tag_content(html, r'<link rel="canonical" href="([^"]+)"')
            self.assertIsNotNone(canon, "%s has no canonical link" % p)
            self.assertIn(canon, urls, "%s is canonical for %s but the sitemap misses it" % (p, canon))

    def test_an_ignored_folder_is_not_a_page_but_a_new_one_is(self):
        with tempfile.TemporaryDirectory() as root:
            with open(os.path.join(root, ".gitignore"), "w", encoding="utf-8") as fh:
                fh.write("/Other/\n")
            for name in ("index.html", "Other/index.html", "New/index.html"):
                os.makedirs(os.path.dirname(os.path.join(root, name)), exist_ok=True)
                open(os.path.join(root, name), "w").close()
            subprocess.run(["git", "-C", root, "init", "-q"], check=True, capture_output=True, env=git_env())
            self.assertEqual(page_files(root), ["index.html", "New/index.html"])

    def test_share_card(self):
        html = read("index.html")
        img = tag_content(html, r'<meta property="og:image" content="([^"]+)"')
        self.assertEqual(img, tag_content(html, r'<meta name="twitter:image" content="([^"]+)"'))
        self.assertTrue(img.startswith(ORIGIN + "/"), img)
        self.assertEqual(tag_content(html, r'<meta name="twitter:card" content="([^"]+)"'), "summary_large_image")
        self.assertEqual(tag_content(html, r'<meta property="og:image:width" content="([^"]+)"'), "1200")
        self.assertEqual(tag_content(html, r'<meta property="og:image:height" content="([^"]+)"'), "630")
        self.assertTrue(tag_content(html, r'<meta property="og:image:alt" content="([^"]+)"'))
        with open(file_for(img), "rb") as fh:
            head = fh.read(24)
        self.assertEqual(head[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", head[16:24]), (1200, 630))
        self.assertLess(os.path.getsize(file_for(img)), 300 * 1024, "share image above 300 KB")


if __name__ == "__main__":
    unittest.main()
