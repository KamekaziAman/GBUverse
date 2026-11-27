import html as html_lib
import re
import ssl
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

BASE_PORTAL_URL = 'https://mygbu.in/schd/'
FACULTY_LOAD_URL = 'https://mygbu.in/schd/load.php'
REQUEST_TIMEOUT_SECONDS = 12


def fetch_portal_html(url, timeout=REQUEST_TIMEOUT_SECONDS):
    """Fetch HTML from the official mygbu.in/schd/ portal with strict timeout."""
    req = urllib.request.Request(
        url,
        headers={
            'User-Agent': 'GBUverse-Timetable-Sync/1.0 (+https://gbu.ac.in)',
            'Accept': 'text/html,application/xhtml+xml',
        },
    )
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        raw = resp.read()
        charset = resp.headers.get_content_charset() or 'utf-8'
        return raw.decode(charset, errors='replace')


def _clean_ws(text):
    return re.sub(r'\s+', ' ', (text or '')).strip()


def _parse_24h_time_range(raw_range):
    """
    Convert portal slot labels like '(8:30-9:30)' or '(1:30-2:30)' into
    24-hour ('HH:MM', 'HH:MM') strings matching the 8:30 AM - 7:30 PM campus day.
    """
    m = re.search(r'(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})', raw_range or '')
    if not m:
        return '', ''
    sh, sm, eh, em = int(m.group(1)), int(m.group(2)), int(m.group(3)), int(m.group(4))
    if 1 <= sh <= 7:
        sh += 12
    if 1 <= eh <= 7:
        eh += 12
    return f"{sh:02d}:{sm:02d}", f"{eh:02d}:{em:02d}"


def _format_12h(hhmm):
    if not hhmm or ':' not in hhmm:
        return hhmm
    h, m = map(int, hhmm.split(':'))
    ampm = 'PM' if h >= 12 else 'AM'
    h12 = h % 12 or 12
    return f"{h12}:{m:02d} {ampm}"


def extract_semester_and_group(section_code):
    """Extract Roman semester token and section group (e.g., BCS-III-A -> ('III', 'A'))."""
    tokens = [t for t in re.split(r'[-\s]+', (section_code or '').strip()) if t]
    romans = {'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'}
    semester = ''
    group = ''
    for idx, tok in enumerate(tokens):
        upper = tok.upper()
        if upper in romans:
            semester = upper
            if idx + 1 < len(tokens):
                group = tokens[idx + 1].upper()
            break
    return semester, group


class _NavAndScheduleParser(HTMLParser):
    """Single-pass structural HTML parser for mygbu.in/schd/ pages."""

    def __init__(self):
        # Keep convert_charrefs=False so '&section=' in href attributes is not mangled to '§ion='
        super().__init__(convert_charrefs=False)
        self.schools = []
        self.branches = []
        self.programmes = []
        self.term_label = ''
        self.schedule_title = ''
        self.print_url = ''
        self.tables = []

        self._in_school_menu = False
        self._in_nav_underline = False
        self._in_prog_li = False
        self._current_prog = None
        self._in_prog_menu = False
        self._current_a = None
        self._capture_title = False
        self._capture_term = False

        # Table capture
        self._table_depth = 0
        self._current_table = None
        self._current_row = None
        self._current_cell = None
        self._cell_tokens = []
        self._active_link = None
        self._training_class = ''

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        cls = attr_map.get('class', '') or ''
        cls_tokens = set(cls.split())
        href = re.sub(r'§([a-zA-Z]+=)', r'&sect\1', attr_map.get('href', '') or '')

        # 1. School dropdown menu
        if tag == 'div' and 'dropdown-menu' in cls_tokens and attr_map.get('aria-labelledby') == 'dropdown01':
            self._in_school_menu = True

        if tag == 'nav' and 'nav-underline' in cls_tokens:
            self._in_nav_underline = True

        if self._in_nav_underline and tag == 'a' and 'active' in cls_tokens and href == '#':
            self._capture_term = True
            self._term_buf = []

        if self._in_nav_underline and tag == 'li' and 'dropdown' in cls_tokens:
            self._in_prog_li = True
            self._current_prog = {'code': '', 'sections': []}

        if self._in_prog_li and tag == 'a' and 'dropdown-toggle' in cls_tokens:
            self._current_a = {'kind': 'prog_toggle', 'buf': []}

        if self._in_prog_li and tag == 'div' and 'dropdown-menu' in cls_tokens:
            self._in_prog_menu = True

        if tag == 'a':
            if self._in_school_menu and 'dropdown-item' in cls_tokens and '?name=' in href:
                self._current_a = {'kind': 'school', 'href': href, 'buf': []}
            elif self._in_prog_menu and 'dropdown-item' in cls_tokens and 'section=' in href:
                self._current_a = {'kind': 'section', 'href': href, 'buf': []}
            elif 'nav-link' in cls_tokens and 'dept=' in href:
                self._current_a = {'kind': 'branch', 'href': href, 'buf': []}
            elif 'print.php' in href:
                self.print_url = href

        if tag == 'h6' and 'font-weight-bold' in cls_tokens and not self.schedule_title:
            self._capture_title = True
            self._title_buf = []

        # 2. Tables
        if tag == 'table':
            self._table_depth += 1
            if self._table_depth == 1:
                self._current_table = {'headers': [], 'rows': []}
        elif self._table_depth == 1:
            if tag == 'tr':
                self._current_row = []
            elif tag in ('th', 'td') and self._current_row is not None:
                self._current_cell = {
                    'tag': tag,
                    'class': cls,
                    'training_type': '',
                    'raw_text': '',
                    'tokens': [],
                }
                self._cell_tokens = self._current_cell['tokens']
                self._training_class = ''
            elif self._current_cell is not None:
                if tag == 'div':
                    for c in cls_tokens:
                        if c.startswith('training_type_'):
                            self._current_cell['training_type'] = c.replace('training_type_', '').lower()
                elif tag == 'br':
                    self._cell_tokens.append(('br', ''))
                elif tag == 'a':
                    self._active_link = {'href': href, 'buf': []}

    def handle_endtag(self, tag):
        if tag == 'a' and self._current_a is not None:
            text = _clean_ws(''.join(self._current_a['buf']))
            kind = self._current_a['kind']
            href = self._current_a.get('href', '')
            if kind == 'school' and text:
                parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                code = (parsed.get('name') or [text])[0].strip()
                if code:
                    self.schools.append(code)
            elif kind == 'branch' and text:
                parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                dept = (parsed.get('dept') or [text])[0].strip()
                if dept and dept not in self.branches:
                    self.branches.append(dept)
            elif kind == 'prog_toggle' and self._current_prog is not None:
                self._current_prog['code'] = text
            elif kind == 'section' and self._current_prog is not None and text:
                parsed = urllib.parse.parse_qs(urllib.parse.urlparse(href).query)
                sec_id = (parsed.get('section') or [''])[0].strip()
                if sec_id:
                    self._current_prog['sections'].append({
                        'section_id': sec_id,
                        'code': text,
                        'href': href,
                    })
            self._current_a = None

        if tag == 'a' and self._capture_term:
            self.term_label = _clean_ws(''.join(self._term_buf))
            self._capture_term = False

        if tag == 'div' and self._in_school_menu:
            self._in_school_menu = False

        if tag == 'div' and self._in_prog_menu:
            self._in_prog_menu = False

        if tag == 'li' and self._in_prog_li:
            if self._current_prog and self._current_prog['code']:
                self.programmes.append(self._current_prog)
            self._current_prog = None
            self._in_prog_li = False

        if tag == 'nav' and self._in_nav_underline:
            self._in_nav_underline = False

        if tag == 'h6' and self._capture_title:
            self.schedule_title = _clean_ws(''.join(self._title_buf))
            self._capture_title = False

        if self._table_depth == 1:
            if tag == 'a' and self._active_link is not None and self._current_cell is not None:
                link_text = _clean_ws(''.join(self._active_link['buf']))
                self._cell_tokens.append(('link', self._active_link['href'], link_text))
                self._active_link = None
            elif tag in ('th', 'td') and self._current_cell is not None:
                raw_parts = []
                for tok in self._cell_tokens:
                    if tok[0] == 'br':
                        raw_parts.append('\n')
                    elif tok[0] == 'link':
                        raw_parts.append(tok[2])
                    else:
                        raw_parts.append(tok[1])
                self._current_cell['raw_text'] = ''.join(raw_parts).strip()
                self._current_row.append(self._current_cell)
                self._current_cell = None
            elif tag == 'tr' and self._current_row is not None and self._current_table is not None:
                if not self._current_table['headers'] and all(c['tag'] == 'th' for c in self._current_row):
                    self._current_table['headers'] = self._current_row
                else:
                    self._current_table['rows'].append(self._current_row)
                self._current_row = None
            elif tag == 'table':
                self.tables.append(self._current_table)
                self._current_table = None
                self._table_depth = 0
        elif tag == 'table' and self._table_depth > 1:
            self._table_depth -= 1

    def handle_entityref(self, name):
        self.handle_data(html_lib.unescape(f'&{name};'))

    def handle_charref(self, name):
        self.handle_data(html_lib.unescape(f'&#{name};'))

    def handle_data(self, data):
        if self._current_a is not None:
            self._current_a['buf'].append(data)
        if self._capture_term:
            self._term_buf.append(data)
        if self._capture_title:
            self._title_buf.append(data)
        if self._table_depth == 1 and self._current_cell is not None:
            if self._active_link is not None:
                self._active_link['buf'].append(data)
            else:
                self._cell_tokens.append(('text', data))


def _parse_lesson_entries(cell, remarks_by_pair, remarks_by_code):
    """
    Parse one lesson_cell into 1 or more structured class entries.
    Handles single lectures e.g. 'CS307(RBS)\\nIL102' AND multi-group labs
    e.g. 'CS385(RBS)\\nIP102 G-1\\nCS381(SP)\\nIP107 G-2'.
    """
    if cell.get('training_type') == 'none' or not cell.get('raw_text'):
        return []

    # Group tokens into logical lines split by <br>
    lines = [[]]
    for tok in cell['tokens']:
        if tok[0] == 'br':
            lines.append([])
        else:
            lines[-1].append(tok)

    entries = []
    pending = None

    for line_tokens in lines:
        line_text = _clean_ws(''.join(t[2] if t[0] == 'link' else t[1] for t in line_tokens))
        if not line_text:
            continue

        # Extract any links on this line
        teacher_link = next((t for t in line_tokens if t[0] == 'link' and 'tindex.php' in t[1]), None)
        room_link = next((t for t in line_tokens if t[0] == 'link' and 'rindex.php' in t[1]), None)

        if teacher_link or (not room_link and '(' in line_text and ')' in line_text):
            if pending:
                entries.append(pending)
            # Parse subject_code and faculty_abr from e.g. 'CS385(RBS)'
            m = re.match(r'^([A-Za-z0-9\-/]+)\s*\(([^)]+)\)', line_text)
            subject_code = m.group(1).strip() if m else line_text.split('(')[0].strip()
            faculty_abr = (teacher_link[2] if teacher_link else (m.group(2).strip() if m else '')).strip()
            faculty_id = ''
            if teacher_link:
                q = urllib.parse.parse_qs(urllib.parse.urlparse(teacher_link[1]).query)
                faculty_id = (q.get('id') or [''])[0]

            remark = remarks_by_pair.get((subject_code, faculty_abr)) or remarks_by_code.get(subject_code) or {}
            pending = {
                'subject_code': subject_code,
                'subject_name': remark.get('subject_name', '') or subject_code,
                'credits': remark.get('credits', ''),
                'faculty_abr': faculty_abr,
                'faculty_name': remark.get('faculty_name', '') or faculty_abr,
                'faculty_id': faculty_id,
                'faculty_load_hours': remark.get('faculty_load_hours', ''),
                'room': '',
                'room_id': '',
                'group': '',
            }
        elif pending:
            room_name = room_link[2].strip() if room_link else ''
            room_id = ''
            if room_link:
                q = urllib.parse.parse_qs(urllib.parse.urlparse(room_link[1]).query)
                room_id = (q.get('id') or [''])[0]
            # Look for group label (e.g. G-1, G-2) after room name
            remainder = line_text
            if room_name and remainder.startswith(room_name):
                remainder = remainder[len(room_name):].strip()
            elif not room_name:
                # Plain text room line
                parts = line_text.split()
                room_name = parts[0] if parts else ''
                remainder = ' '.join(parts[1:]) if len(parts) > 1 else ''
            pending['room'] = room_name
            pending['room_id'] = room_id
            pending['group'] = remainder

    if pending:
        entries.append(pending)

    return entries


def parse_navigation_context(html):
    parser = _NavAndScheduleParser()
    parser.feed(html)
    return {
        'term_label': parser.term_label,
        'schools': parser.schools,
        'branches': parser.branches,
        'programmes': parser.programmes,
    }


def parse_timetable_page(html, source_url=''):
    parser = _NavAndScheduleParser()
    parser.feed(html)

    schedule_table = parser.tables[0] if len(parser.tables) > 0 else {'headers': [], 'rows': []}
    remarks_table = parser.tables[1] if len(parser.tables) > 1 else {'headers': [], 'rows': []}

    # 1. Parse Remarks table first so grid cells can be enriched with full subject & faculty names
    subjects = []
    remarks_by_pair = {}
    remarks_by_code = {}
    for row in remarks_table.get('rows', []):
        if len(row) < 5:
            continue
        subj_code = _clean_ws(row[0]['raw_text'])
        subj_name = _clean_ws(row[1]['raw_text'])
        credits = _clean_ws(row[2]['raw_text'])
        fac_abr = _clean_ws(row[3]['raw_text'])
        fac_name = _clean_ws(row[4]['raw_text'])
        fac_load = _clean_ws(row[5]['raw_text']) if len(row) > 5 else ''
        if not subj_code or 'no records' in subj_code.lower():
            continue
        rec = {
            'subject_code': subj_code,
            'subject_name': subj_name,
            'credits': credits,
            'faculty_abr': fac_abr,
            'faculty_name': fac_name,
            'faculty_load_hours': fac_load,
        }
        subjects.append(rec)
        remarks_by_pair[(subj_code, fac_abr)] = rec
        remarks_by_code.setdefault(subj_code, rec)

    # 2. Parse Period columns
    time_slots = []
    for idx, hdr in enumerate(schedule_table.get('headers', [])[1:], start=1):
        raw = _clean_ws(hdr['raw_text'])
        roman = raw.split('(')[0].strip() if '(' in raw else raw
        time_range = ''
        m = re.search(r'\(([^)]+)\)', raw)
        if m:
            time_range = m.group(1).strip()
        start_24, end_24 = _parse_24h_time_range(time_range)
        time_slots.append({
            'slot': idx,
            'roman': roman,
            'raw_range': time_range,
            'start_time': start_24,
            'end_time': end_24,
            'display_range': f"{_format_12h(start_24)} – {_format_12h(end_24)}" if start_24 and end_24 else time_range,
        })

    # 3. Parse Day rows
    days = []
    for row in schedule_table.get('rows', []):
        if not row:
            continue
        day_name = _clean_ws(row[0]['raw_text'])
        cells = row[1:]
        slots = []
        busy_indices = []

        for s_idx, cell in enumerate(cells):
            slot_meta = time_slots[s_idx] if s_idx < len(time_slots) else {
                'slot': s_idx + 1,
                'roman': str(s_idx + 1),
                'raw_range': '',
                'start_time': '',
                'end_time': '',
                'display_range': '',
            }
            entries = _parse_lesson_entries(cell, remarks_by_pair, remarks_by_code)
            session_type = cell.get('training_type') or ('none' if not entries else 'lecture')
            if entries:
                busy_indices.append(s_idx)
            slots.append({
                'slot': slot_meta['slot'],
                'roman': slot_meta['roman'],
                'start_time': slot_meta['start_time'],
                'end_time': slot_meta['end_time'],
                'display_range': slot_meta['display_range'],
                'session_type': session_type,
                'entries': entries,
                'is_free': len(entries) == 0,
                'is_free_period': False,
                'is_lunch_window': False,
            })

        # Mark free periods & lunch window strictly inside scheduled span (no invented events)
        if busy_indices:
            first_b, last_b = min(busy_indices), max(busy_indices)
            for s_idx in range(first_b, last_b + 1):
                if slots[s_idx]['is_free']:
                    slots[s_idx]['is_free_period'] = True
                    if slots[s_idx]['start_time'] in ('12:30', '13:30'):
                        slots[s_idx]['is_lunch_window'] = True

        # Build merged consecutive blocks for cleaner card rendering
        blocks = []
        for slot_obj in slots:
            if slot_obj['is_free']:
                continue
            sig = (
                slot_obj['session_type'],
                tuple(
                    (e['subject_code'], e['faculty_abr'], e['room'], e['group'])
                    for e in slot_obj['entries']
                ),
            )
            if (
                blocks
                and blocks[-1]['_sig'] == sig
                and blocks[-1]['end_slot'] == slot_obj['slot'] - 1
            ):
                prev = blocks[-1]
                prev['end_slot'] = slot_obj['slot']
                prev['span'] += 1
                prev['end_time'] = slot_obj['end_time']
                prev['display_range'] = (
                    f"{_format_12h(prev['start_time'])} – {_format_12h(prev['end_time'])}"
                    if prev['start_time'] and prev['end_time']
                    else prev['display_range']
                )
            else:
                blocks.append({
                    '_sig': sig,
                    'start_slot': slot_obj['slot'],
                    'end_slot': slot_obj['slot'],
                    'span': 1,
                    'start_time': slot_obj['start_time'],
                    'end_time': slot_obj['end_time'],
                    'display_range': slot_obj['display_range'],
                    'session_type': slot_obj['session_type'],
                    'entries': slot_obj['entries'],
                })

        for b in blocks:
            b.pop('_sig', None)

        days.append({
            'day': day_name,
            'has_classes': len(busy_indices) > 0,
            'slots': slots,
            'blocks': blocks,
        })

    print_url = parser.print_url or ''
    if print_url and not print_url.startswith('http'):
        print_url = urllib.parse.urljoin(BASE_PORTAL_URL, print_url)
    elif print_url.startswith('http://mygbu.in/'):
        print_url = print_url.replace('http://', 'https://', 1)

    return {
        'term_label': parser.term_label,
        'display_title': parser.schedule_title,
        'source_url': source_url,
        'print_url': print_url,
        'time_slots': time_slots,
        'days': days,
        'subjects': subjects,
    }


def parse_faculty_load_page(html):
    parser = _NavAndScheduleParser()
    parser.feed(html)
    if not parser.tables:
        return []
    table = parser.tables[0]
    records = []
    for row in table.get('rows', []):
        if len(row) < 7:
            continue
        fid = _clean_ws(row[0]['raw_text'])
        if not fid or not fid.isdigit():
            continue
        records.append({
            'faculty_id': fid,
            'name': _clean_ws(row[1]['raw_text']),
            'school': _clean_ws(row[2]['raw_text']),
            'department': _clean_ws(row[3]['raw_text']),
            'total_load': int(_clean_ws(row[4]['raw_text']) or 0),
            'unique_periods': int(_clean_ws(row[5]['raw_text']) or 0),
            'distinct_subjects': int(_clean_ws(row[6]['raw_text']) or 0),
        })
    return records
