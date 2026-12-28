#!/usr/bin/env python3
"""Lấy lịch tin USD đỏ + cam (Forex Factory) + số thực tế kỳ này (Myfxbook RSS) -> econ.json"""
import json, re, sys, html, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

FF = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
FX = 'https://www.myfxbook.com/rss/forex-economic-calendar-events'
OUT = 'econ.json'
VN = timezone(timedelta(hours=7))

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (vuquangit-calendar)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def iso(d):
    return d.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

# ---------- ghép tên tin giữa hai nguồn ----------
PHRASES = [('non farm employment change', 'non farm payrolls'), ('nonfarm', 'non farm'),
           ('unemployment claims', 'initial jobless claims'), ('federal funds rate', 'fed interest rate decision'),
           ('cash rate', 'interest rate decision')]
STOP = {'the', 'of', 's', 'us', 'fed', 'final', 'prelim', 'preliminary', 'advance', 'adv', 'flash', 'second', 'est'}

def words(title):
    t = title.lower().replace('m/m', ' mom ').replace('y/y', ' yoy ').replace('q/q', ' qoq ')
    t = re.sub(r'\([^)]*\)', ' ', t)
    t = ' '.join(re.sub(r'[^a-z0-9]+', ' ', t).split())
    for a, b in PHRASES:
        t = t.replace(a, b)
    return set(t.split()) - STOP

def num(s):
    m = re.search(r'-?\d+(\.\d+)?', (s or '').replace(',', ''))
    return float(m.group()) if m else None

def score(ff, fx):
    """Điểm khớp; None = chắc chắn không phải cùng một tin."""
    a, b = words(ff['title']), words(fx['title'])
    for k in ('mom', 'yoy', 'qoq', 'core'):
        if (k in a) != (k in b):
            return None
    name = len(a & b) / len(a | b) if a | b else 0
    p, q = num(ff.get('previous')), num(fx.get('previous'))
    same_prev = p is not None and q is not None and abs(p - q) <= max(abs(p), abs(q)) * 0.02
    if name >= 0.99:
        return name + same_prev
    if name >= 0.4 and same_prev:
        return name + 1
    return None

def fill_actuals(events, rss):
    for e in events:
        cand = []
        for x in rss:
            if x['time'] == e['time'] and x['actual']:
                s = score(e, x)
                if s is not None:
                    cand.append((s, x['actual']))
        cand.sort(reverse=True)
        # hai ứng viên ngang điểm mà khác số -> bỏ, thà thiếu còn hơn sai
        if cand and (len(cand) == 1 or cand[0][0] > cand[1][0] or cand[0][1] == cand[1][1]):
            e['actual'] = cand[0][1]

def parse_rss(raw):
    out = []
    for it in ET.fromstring(raw).iter('item'):
        if '/united-states/' not in (it.findtext('link') or ''):
            continue
        desc = it.findtext('description') or ''
        for row in re.findall(r'<tr[^>]*>(.*?)</tr>', desc, re.S | re.I):
            cells = [html.unescape(re.sub(r'<[^>]+>', ' ', c)).strip()
                     for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S | re.I)]
            if len(cells) != 5 or cells[2].lower() == 'previous':
                continue  # cột: còn lại, mức độ, kỳ trước, dự báo, thực tế
            out.append({'title': (it.findtext('title') or '').strip(),
                        'time': iso(parsedate_to_datetime(it.findtext('pubDate'))),
                        'previous': cells[2], 'actual': cells[4]})
    return out

def build(ff_raw, rss, old, now):
    rows = json.loads(ff_raw)
    dates = [datetime.fromisoformat(r['date']) for r in rows]
    if not dates:
        raise ValueError('Forex Factory trả về danh sách rỗng')
    first = min(dates).date()
    sunday = first - timedelta(days=(first.weekday() + 1) % 7)
    saturday = sunday + timedelta(days=6)
    new = []
    impact_map = {'High': 'high', 'Medium': 'medium'}
    for r, d in zip(rows, dates):
        imp = impact_map.get(r.get('impact'))
        if r.get('country') == 'USD' and imp:
            new.append({'time': iso(d), 'title': r['title'], 'impact': imp,
                        'forecast': r.get('forecast') or '',
                        'previous': r.get('previous') or '', 'actual': ''})
    before = {(e['time'], e['title']): e for e in old.get('events', [])}
    for e in new:
        prev_e = before.get((e['time'], e['title']), {})
        e['actual'] = prev_e.get('actual', '')
        if not e.get('impact') and prev_e.get('impact'):
            e['impact'] = prev_e['impact']
    start = iso(datetime.combine(sunday, datetime.min.time(), VN) + timedelta(hours=12))
    keep_from = iso(now - timedelta(days=14))
    events = [e for e in old.get('events', []) if keep_from <= e['time'] < start] + new
    events.sort(key=lambda e: (e['time'], e['title']))
    fill_actuals(events, rss)
    return {'from': min(old.get('from') or str(sunday), str(sunday)), 'to': str(saturday), 'events': events}

def main():
    try:
        with open(OUT, encoding='utf-8') as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {}
    now = datetime.now(timezone.utc)
    ff_raw = get(FF)  # lỗi ở đây thì dừng, giữ nguyên dữ liệu cũ
    try:
        rss = parse_rss(get(FX))
        print('Myfxbook: %d tin Mỹ' % len(rss))
    except Exception as ex:
        print('::warning::Không lấy được số thực tế từ Myfxbook: %s' % ex)
        rss = []
    data = build(ff_raw, rss, old, now)
    changed = any(data[k] != old.get(k) for k in ('from', 'to', 'events'))
    last = old.get('updated')
    stale = not last or now - datetime.fromisoformat(last.replace('Z', '+00:00')) > timedelta(hours=3)
    if changed or stale:
        data['updated'] = iso(now)
        with open(OUT, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
    print('%d tin USD (đỏ+cam), có thay đổi: %s' % (len(data['events']), changed))

if __name__ == '__main__':
    sys.exit(main())
