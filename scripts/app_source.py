"""The application script is ONE program held in app.js plus the numbered app-NN-*.js files (the file-size
rule keeps each under 1,500 lines). Guards that inspect it read all of them in load order through here.
Standard library only."""
import glob
import os


def app_files(root):
    rest = sorted(glob.glob(os.path.join(root, "app-[0-9][0-9]-*.js")))
    return [os.path.join(root, "app.js")] + rest


def read_app(root):
    parts = []
    for path in app_files(root):
        with open(path, "rb") as fh:
            parts.append(fh.read().decode("utf-8"))
    return "".join(parts)
