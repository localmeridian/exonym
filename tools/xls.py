#!/usr/bin/env python3
"""Read an old Excel file (.xls, BIFF8) as tab-separated text, with nothing to install.

    python3 -I tools/xls.py file.xls > file.tsv

Cells only: text, numbers and the stored result of a formula. Each row starts with its sheet's name.
"""
import struct
import sys


def workbook(b):
    """The Workbook stream out of the compound file around it."""
    u16 = lambda o: struct.unpack_from('<H', b, o)[0]
    u32 = lambda o: struct.unpack_from('<I', b, o)[0]
    size, mini = 1 << u16(30), 1 << u16(32)
    at = lambda s: 512 + s * size if size == 512 else (s + 1) * size
    fats = [u32(76 + 4 * i) for i in range(109)]
    more = u32(68)
    while more < 0xFFFFFFFA:
        t = struct.unpack_from(f'<{size // 4}I', b, at(more))
        fats += t[:-1]
        more = t[-1]
    fat = []
    for s in fats:
        if s < 0xFFFFFFFA:
            fat += struct.unpack_from(f'<{size // 4}I', b, at(s))

    def chain(s):
        out, seen = [], 0
        while s < 0xFFFFFFFA:
            out.append(b[at(s):at(s) + size])
            s = fat[s]
            seen += 1
            if seen > len(fat):
                raise ValueError('a loop in the file')
        return b''.join(out)

    d = chain(u32(48))
    for i in range(0, len(d), 128):
        n = struct.unpack_from('<H', d, i + 64)[0]
        name = d[i:i + max(0, n - 2)].decode('utf-16le', 'replace')
        if name in ('Workbook', 'Book'):
            start, length = struct.unpack_from('<II', d, i + 116)
            if length < u32(56):
                raise ValueError('a workbook this small is not handled')
            return chain(start)[:length]
    raise ValueError('no workbook inside')


def strings(parts):
    """The shared strings: one long record cut into pieces, sometimes in the middle of a string."""
    part, pos = 0, 8
    count = struct.unpack_from('<I', parts[0], 4)[0]
    out = []

    def take(n):
        nonlocal part, pos
        got = b''
        while n:
            if pos >= len(parts[part]):
                part, pos = part + 1, 0
            bit = parts[part][pos:pos + n]
            got += bit
            pos += len(bit)
            n -= len(bit)
        return got

    for _ in range(count):
        n, flags = struct.unpack('<HB', take(3))
        runs = struct.unpack('<H', take(2))[0] if flags & 8 else 0
        extra = struct.unpack('<I', take(4))[0] if flags & 4 else 0
        wide, text = flags & 1, ''
        while n:
            if pos >= len(parts[part]):
                # A string that goes on in the next piece starts it by saying again how wide it is.
                part, pos = part + 1, 1
                wide = parts[part][0] & 1
            fit = min(n, (len(parts[part]) - pos) // (2 if wide else 1))
            raw = take(fit * (2 if wide else 1))
            text += raw.decode('utf-16le' if wide else 'latin-1', 'replace')
            n -= fit
        take(4 * runs + extra)
        out.append(text)
    return out


def number(v):
    n = struct.unpack('<d', b'\0\0\0\0' + struct.pack('<I', v & 0xFFFFFFFC))[0] if not v & 2 else struct.unpack('<i', struct.pack('<I', v))[0] >> 2
    return n / 100 if v & 1 else n


def show(v):
    return str(int(v)) if isinstance(v, float) and v == int(v) else str(v)


def main(path):
    w = workbook(open(path, 'rb').read())
    pos, records = 0, []
    while pos + 4 <= len(w):
        kind, n = struct.unpack_from('<HH', w, pos)
        records.append((kind, w[pos + 4:pos + 4 + n], pos))
        pos += 4 + n
    names, shared = {}, []
    for i, (kind, d, _) in enumerate(records):
        if kind == 0x85:
            n, wide = d[6], d[7] & 1
            names[struct.unpack_from('<I', d)[0]] = d[8:8 + n * (1 + wide)].decode('utf-16le' if wide else 'latin-1')
        elif kind == 0xFC:
            parts, j = [d], i + 1
            while records[j][0] == 0x3C:
                parts.append(records[j][1])
                j += 1
            shared = strings(parts)
    sheet, rows = None, {}

    def flush():
        for r in sorted(rows):
            cells = rows[r]
            line = [' '.join(show(cells.get(c, '')).split()) for c in range(max(cells) + 1)]
            print('\t'.join([sheet, *line]))
        rows.clear()

    for kind, d, at in records:
        if kind == 0x809 and at in names:
            flush()
            sheet = names[at]
        if sheet is None or len(d) < 6:
            continue
        r, c = struct.unpack_from('<HH', d)
        if kind == 0xFD:
            rows.setdefault(r, {})[c] = shared[struct.unpack_from('<I', d, 6)[0]]
        elif kind == 0x203:
            rows.setdefault(r, {})[c] = struct.unpack_from('<d', d, 6)[0]
        elif kind == 0x27E:
            rows.setdefault(r, {})[c] = number(struct.unpack_from('<I', d, 6)[0])
        elif kind == 0xBD:
            for k in range((len(d) - 6) // 6):
                rows.setdefault(r, {})[c + k] = number(struct.unpack_from('<I', d, 6 + 6 * k)[0])
        elif kind == 0x06 and d[12:14] != b'\xff\xff':
            rows.setdefault(r, {})[c] = struct.unpack_from('<d', d, 6)[0]
    flush()


if __name__ == '__main__':
    main(sys.argv[1])
