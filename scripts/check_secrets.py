"""Secret scan for this public repository (NA-P1). Standard library only, no network, no install.

Scans every tracked text file for well-known credential shapes. With --history it also scans every line
ever added in any commit (slow: run it in CI, not in a hurry). Prints file, line and rule name, never the
matched text, so a hit does not spread the secret into a log. Exit 1 on any hit.

A line can carry the marker `secret-scan: allow` when a placeholder must look like a key (document why).
Run: python3 -I scripts/check_secrets.py [--history]
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOW = "secret-scan: allow"
# Placeholders that tests use on purpose (also present in old commits, which cannot be edited).
PLACEHOLDERS = ("not_a_real_key",)

# (name, pattern). Shapes only; each needs enough length to avoid prose matches.
RULES = [
    ("aws-access-key-id", r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b"),
    ("github-token", r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b"),
    ("github-fine-grained-token", r"\bgithub_pat_[A-Za-z0-9_]{50,}\b"),
    ("anthropic-api-key", r"\bsk-ant-[A-Za-z0-9_\-]{20,}"),
    ("openai-style-key", r"\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b"),
    ("google-api-key", r"\bAIza[0-9A-Za-z_\-]{35}\b"),
    ("slack-token", r"\bxox[abprs]-[A-Za-z0-9\-]{10,}"),
    ("stripe-live-key", r"\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b"),
    ("private-key-block", r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY"),
    ("jwt", r"\beyJ[A-Za-z0-9_\-]{10,}\.eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}"),
    ("url-with-password", r"\b[a-z][a-z0-9+.\-]*://[^\s/:@]{1,64}:[^\s/@]{3,64}@[^\s/]+"),
    ("assigned-secret", r"(?i)\b(?:api[_-]?key|secret|password|passwd|token)\b\s*[:=]\s*['\"][A-Za-z0-9/+_\-]{24,}['\"]"),
]
COMPILED = [(n, re.compile(p)) for n, p in RULES]
SKIP_SUFFIX = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".woff", ".woff2", ".pdf", ".zip", ".gz", ".bundle")
MAX_LINE = 20000   # minified data lines are long; a key shape is short, so cap the cost


def scan_line(line):
    if ALLOW in line or any(p in line for p in PLACEHOLDERS):
        return []
    line = line[:MAX_LINE]
    return [n for n, rx in COMPILED if rx.search(line)]


def git(*args):
    return subprocess.run(["git", "-C", ROOT, *args], check=True, stdout=subprocess.PIPE).stdout


def scan_tree():
    hits = []
    for rel in git("ls-files", "-z").decode("utf-8").split("\0"):
        if not rel or rel.lower().endswith(SKIP_SUFFIX):
            continue
        path = os.path.join(ROOT, rel)
        if not os.path.isfile(path):
            continue
        try:
            with open(path, encoding="utf-8", errors="ignore") as fh:
                for no, line in enumerate(fh, 1):
                    for rule in scan_line(line):
                        hits.append((rel, no, rule))
        except OSError:
            continue
    return hits


def scan_history():
    hits = []
    proc = subprocess.Popen(["git", "-C", ROOT, "log", "--all", "-p", "--no-color", "--format=commit %h", "-U0"],
                            stdout=subprocess.PIPE)
    commit, path = "?", "?"
    for raw in proc.stdout:
        line = raw.decode("utf-8", errors="ignore").rstrip("\n")
        if line.startswith("commit "):
            commit = line[7:]
        elif line.startswith("+++ b/"):
            path = line[6:]
        elif line.startswith("+") and not line.startswith("+++"):
            if path.lower().endswith(SKIP_SUFFIX):
                continue
            for rule in scan_line(line[1:]):
                hits.append(("%s@%s" % (path, commit), 0, rule))
    proc.wait()
    return hits


def main(argv):
    hits = scan_tree()
    if "--history" in argv:
        hits += scan_history()
    for where, no, rule in sorted(set(hits)):
        print("secret-scan: %s:%s matches %s (value not shown)" % (where, no or "-", rule))
    if hits:
        print("secret-scan: %d hit(s). Remove the secret and rotate it; history needs the owner." % len(set(hits)))
        return 1
    print("secret-scan: ok (%s)" % ("tree and history" if "--history" in argv else "tree"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
