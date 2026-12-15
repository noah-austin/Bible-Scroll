import re, json, sys, collections
src = sys.argv[1]; out = sys.argv[2]
hdr = re.compile(r'^\s*(.+?)\s+(\d+)\s+New American Standard Bible\s*$')
books = collections.OrderedDict()
cur = None; started = False; last = None; warn = []
for line in open(src, encoding='utf-8'):
    line = line.replace('\f', '').rstrip('\n')
    m = hdr.match(line)
    if m:
        b, c = m.group(1), int(m.group(2))
        started = True
        if cur != (b, c):
            cur = (b, c); last = 0
            books.setdefault(b, collections.OrderedDict()).setdefault(c, collections.OrderedDict())
        continue
    if not started or not line.strip(): continue
    if re.search(r'Click Here|Return to Home', line): continue
    ch = books[cur[0]][cur[1]]
    m = re.match(r'^\s*(\d+)\s+(.*)$', line)
    if m and int(m.group(1)) == last + 1:
        last += 1; ch[last] = m.group(2).strip(); continue
    m2 = re.match(r'^\s*(\d+)$', line)
    if m2 and int(m2.group(1)) == last + 1:
        last += 1; ch[last] = ''; continue
    if last == 0: warn.append((cur, line)); continue
    ch[last] = (ch[last] + ' ' + line.strip()).strip()
for b in books:
    for c in books[b]:
        for v in books[b][c]:
            books[b][c][v] = re.sub(r'\s+', ' ', books[b][c][v]).strip()
json.dump(books, open(out, 'w'), ensure_ascii=False)
tot = sum(len(c) for b in books.values() for c in b.values())
print(len(books), 'books', sum(len(b) for b in books.values()), 'chapters', tot, 'verses')
print(list(books.keys()))
print('warn', len(warn), warn[:10])
empty = [(b,c,v) for b in books for c in books[b] for v in books[b][c] if not books[b][c][v]]
print('empty', len(empty), empty[:10])
# the source PDF drops the '22' marker in Proverbs 30
books['Proverbs'][30][21] = books['Proverbs'][30][21].replace('bear up: Under a slave', 'bear up: ]22 Under a slave')
# repair: verse numbers that appear mid-line in the PDF
fixed = 0
for b in books:
    for c in books[b]:
        ch = books[b][c]
        while True:
            n = len(ch); t = ch[n]
            m = re.search(r'(?:(?<!\d) |(?<=[\]\"\.\?\!]))%d (?=\S)' % (n + 1), t)
            if not m: break
            ch[n] = re.sub(r'\s+\]$', '', t[:m.start()].strip()); ch[n + 1] = t[m.end():].strip(); fixed += 1
json.dump(books, open(out, 'w'), ensure_ascii=False)
print('repaired splits', fixed, 'total', sum(len(c) for b in books.values() for c in b.values()))
