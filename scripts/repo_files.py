"""Which files under a folder belong to this repository, for guards that would otherwise read the whole folder.

The repository root is also the owner's workspace, so other projects sit next to the site files. The root
.gitignore is an allowlist, so Git can say which files are part of the site.
"""
import os
import subprocess

# A Git hook sets these, and they would make Git answer for a different checkout than the one asked about.
REDIRECTS = ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR")


def git_env():
    return {k: v for k, v in os.environ.items() if k not in REDIRECTS}


def git_files(root):
    """Paths relative to root, "/" separated: tracked files plus new files that Git does not ignore.

    None when root is not the top of a Git checkout or Git cannot answer. The caller then reads the whole
    folder, which checks more, never less.
    """
    if not os.path.exists(os.path.join(root, ".git")):  # a file in a worktree, a folder otherwise
        return None
    try:
        r = subprocess.run(["git", "-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
                           capture_output=True, timeout=60, env=git_env())
    except (OSError, subprocess.TimeoutExpired):
        return None
    if r.returncode != 0:
        return None
    return {os.fsdecode(p) for p in r.stdout.split(b"\0") if p}
