#!/usr/bin/env python3
"""CCN Project Management · read and write the one cell of an ff_ release notebook.
© Computational Classnotes · CC BY-NC-SA 4.0

The release notebook (kernel/ff_ccnpmkernel.nb) is the only home of the kernel's code: there is no .wl copy.
  python3 tools/nbcell.py extract kernel/ff_ccnpmkernel.nb /tmp/kernel.code   # the cell's code, as text
  python3 tools/nbcell.py write   /tmp/kernel.code kernel/ff_ccnpmkernel.nb   # back into the notebook
The cell is written as one Input cell holding the code as text; the front end shows it as typed input.
Non-ASCII characters are written as \\:hhhh escapes, so the file reads the same in every system.
"""
import re
import sys


def wl_string(code: str) -> str:
    out = []
    for ch in code:
        if ch == '\\':
            out.append('\\\\')
        elif ch == '"':
            out.append('\\"')
        elif ch == '\n':
            out.append('\\n')
        elif ord(ch) < 128:
            out.append(ch)
        elif ord(ch) <= 0xFFFF:
            out.append('\\:%04x' % ord(ch))
        else:
            out.append('\\|%06x' % ord(ch))
    return '"' + ''.join(out) + '"'


def unwl_string(s: str) -> str:
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == '\\':
            n = s[i + 1]
            if n == 'n':
                out.append('\n'); i += 2
            elif n == ':':
                out.append(chr(int(s[i + 2:i + 6], 16))); i += 6
            elif n == '|':
                out.append(chr(int(s[i + 2:i + 8], 16))); i += 8
            else:
                out.append(n); i += 2
        else:
            out.append(c); i += 1
    return ''.join(out)


def write(code: str, path: str) -> None:
    nb = ('(* Content-type: application/vnd.wolfram.mathematica *)\n\n'
          'Notebook[{\nCell[' + wl_string(code) + ', "Input"]\n},\n'
          'WindowTitle->"' + path.rsplit('/', 1)[-1] + '",\nStyleDefinitions->"Default.nb"\n]\n')
    with open(path, 'w', encoding='ascii') as f:
        f.write(nb)


def extract(path: str) -> str:
    text = open(path, encoding='ascii').read()
    m = re.search(r'Cell\[("(?:[^"\\]|\\.)*"), "Input"\]', text, re.S)
    if not m:
        raise SystemExit('no Input cell found')
    return unwl_string(m.group(1)[1:-1])


if __name__ == '__main__':
    cmd, a, b = sys.argv[1:4]
    if cmd == 'write':
        write(open(a, encoding='utf-8').read(), b)
    elif cmd == 'extract':
        open(b, 'w', encoding='utf-8').write(extract(a))
    else:
        raise SystemExit('extract or write')
