#!/usr/bin/env python3
"""CCN Project Management · stamps the build number (the UTC time of the commit, YYYY.MM.DD-HHMM) before a commit.
© Computational Classnotes · CC BY-NC-SA 4.0
  python3 tools/stamp_build.py
Writes APP_BUILD and UPDATED in js/config.js and BUILD in sw.js (which renews the offline cache)."""
import datetime, re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
now = datetime.datetime.now(datetime.timezone.utc)
build = now.strftime('%Y.%m.%d-%H%M')
updated = f"{now.day} {now.strftime('%B %Y, %H:%M')} UTC"
c = root / 'js/config.js'
s = re.sub(r"APP_BUILD = '[^']*'", f"APP_BUILD = '{build}'", c.read_text())
s = re.sub(r"UPDATED = '[^']*'", f"UPDATED = '{updated}'", s)
c.write_text(s)
w = root / 'sw.js'
w.write_text(re.sub(r"BUILD = '[^']*'", f"BUILD = '{build}'", w.read_text()))
print(build, '·', updated)
