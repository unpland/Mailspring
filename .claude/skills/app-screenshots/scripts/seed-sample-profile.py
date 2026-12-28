#!/usr/bin/env python3
"""Fictional sample profile for Mailspring dev builds: mail, contacts, calendars, templates, rules.
Usage: seed-sample-profile.py <new-profile-dir> <repo-root> [theme], then run the app with
--dev --config-dir-path=<new-profile-dir>. The accounts point at 127.0.0.1, so nothing syncs."""
import sys, os, json, sqlite3, subprocess, time, datetime as D
prof, repo = sys.argv[1:3]
theme = sys.argv[3] if len(sys.argv) > 3 else 'ui-dark'
os.makedirs(prof)  # refuses an existing folder, which could be a real profile
env = dict(os.environ, CONFIG_DIR_PATH=prof, GMAIL_CLIENT_ID='x', IDENTITY_SERVER='http://localhost')
subprocess.run([f'{repo}/app/mailsync', '--mode', 'migrate'], env=env, check=True, stdout=subprocess.DEVNULL)
now = int(time.time()); ACC = [('acc00001', 'Nova Reyes', 'nova@example.com', '#5ef6ff'), ('acc00002', 'Night Shift Studio', 'studio@example.org', '#f3e600')]
def account(i, name, mail, color):
    s = dict(imap_host='127.0.0.1', imap_port=9, imap_username=mail, imap_password='x', imap_security='none', imap_allow_insecure_ssl=True,
             smtp_host='127.0.0.1', smtp_port=9, smtp_username=mail, smtp_password='x', smtp_security='none', smtp_allow_insecure_ssl=True, container_folder='')
    return dict(id=i, metadata=[], name=name, provider='imap', emailAddress=mail, settings=s, label=mail,
                autoaddress=dict(type='bcc', value=''), aliases=[f'{name} <ops+{mail}>'], syncState='ok', authedAt=now, color=color, __cls='Account')
tips = ['ActivityListButton','CalendarNavRailItem','GrammarCheckToggle','LinkTrackingButton','ModeToggle','OpenTrackingButton','SendLaterButton','SendRemindersComposerButton','SendRemindersPopoverButton','ThreadSearchBar','ToolbarSnooze','ViewsHomeNavRailItem']
cfg = {'*': dict(env='production', fork=dict(theme=theme), core=dict(appearance=dict(useSystemAccent=False), workspace=dict(mode='split'), whatsNew=dict(seen='2.0'), tutorial=dict(seen=tips)),
    accounts=[account(*a) for a in ACC], accountsVersion=2)}
json.dump(cfg, open(f'{prof}/config.json', 'w'), indent=1)
os.makedirs(f'{prof}/templates', exist_ok=True)
open(f'{prof}/templates/Status report.html', 'w').write('<div>Hi <code class="var">first name</code>, here is the weekly status.</div>')
db = sqlite3.connect(f'{prof}/edgehill.db')
def ins(t, **k): db.execute(f"insert into `{t}` ({','.join('`%s`'%c for c in k)}) values ({','.join('?'*len(k))})", list(k.values()))
J = json.dumps
FOLD = {}
for a in ACC:
    for role, path in [('inbox','INBOX'),('sent','Sent'),('drafts','Drafts'),('archive','Archive'),('spam','Spam'),('trash','Trash'),('all',''),('', 'Contracts'),('', 'Contracts/Watson')]:
        if role == 'all': continue
        fid = f'{a[0]}-{path}'.replace('/', '-').lower()[:40]
        d = dict(id=fid, aid=a[0], v=1, path=path, role=role, localStatus={}, __cls='Folder'); FOLD[(a[0], path)] = d
        ins('Folder', id=fid, accountId=a[0], version=1, data=J(d), path=path, role=role, createdAt=now, updatedAt=now)
P = [('Mika Okafor','mika@example.net','Fixer','Afterlight Logistics'),('Dr. Ilse Brandt','ilse.brandt@example.org','Ripperdoc','Brandt Clinic'),('Tomasz Wilk','tomasz@example.net','Netrunner','Quiet Protocol'),
 ('Sana Iqbal','sana@example.com','Producer','Night Shift Studio'),('Juno Park','juno.park@example.net','Industrial designer','Parkworks'),('Leo Marchetti','leo@example.org','Attorney','Marchetti & Sons'),
 ('Ada Lindqvist','ada@example.com','Engineer','Gridline'),('Ruben Castillo','ruben@example.net','Courier','Fastlane'),('Yara Haddad','yara@example.org','Composer','Static Choir'),('Felix Neumann','felix@example.com','Architect','Neumann Bau')]
def C(n, e, a): return dict(name=n, email=e, aid=a, id='', __cls='Contact')
SUB = ['Delivery window for sector 9','Your implant check-up results','Trace on the relay node is done','Mix v4 is ready for review','Prototype housing, second print','Contract redlines before Monday','Power budget for the rooftop array','Package held at checkpoint','Vocals for Static Choir','Floor plan revision C','Invoice 2077-14','Re: Badge access for the night crew','Schedule for launch week','Weekly digest: 14 new signals','Dinner on Thursday?']
BODY = '<p>Hey Nova,</p><p>The courier can make the 22:40 slot if the east gate stays open. Two crates, both marked <b>fragile</b>, and one needs a signature.</p><ul><li>Crate A: relay boards</li><li>Crate B: spare antennas</li></ul><p>Can you confirm before 18:00? See the <a href="https://example.com/route">route plan</a>.</p><p>Thanks,<br>%s</p>'
for i, s in enumerate(SUB * 2):
    a = ACC[0] if i % 4 else ACC[1]; p = P[i % len(P)]; ts = now - 1500 - i * 9800; tid = f't:{i:04d}'
    path = 'INBOX' if i < 24 else 'Archive'; f = FOLD[(a[0], path)]; un = i in (0, 1, 4, 7, 12); st = i in (2, 5)
    frm, me = C(p[0], p[1], a[0]), C(a[1], a[2], a[0]); n = 3 if i % 5 == 0 else 1
    th = dict(id=tid, aid=a[0], v=1, metadata=[], snippet='The courier can make the 22:40 slot if the east gate stays open.', subject=s, unread=un, starred=st, categories=[f], folders=[f], labels=[], participants=[frm, me], attachmentCount=int(i % 3 == 0), fmt=ts - 7200, lmrt=ts, lmst=ts, inAllMail=True, __cls='Thread')
    ins('Thread', id=tid, accountId=a[0], version=1, data=J(th), subject=s, snippet=th['snippet'], unread=un, starred=st, firstMessageTimestamp=ts-7200, lastMessageTimestamp=ts, lastMessageReceivedTimestamp=ts, lastMessageSentTimestamp=ts, inAllMail=1, isSearchIndexed=1, participants='', hasAttachments=int(i%3==0))
    ins('ThreadCategory', id=tid, value=f['id'], inAllMail=1, unread=un, lastMessageReceivedTimestamp=ts, lastMessageSentTimestamp=ts)
    for m in range(n):
        mid, mts = f'm{i:04d}{m}', ts - (n - 1 - m) * 3000; out = m == 1
        files = [dict(id=f'f{i}{m}', aid=a[0], filename='route-plan.pdf', size=482133, contentType='application/pdf', messageId=mid, __cls='File')] if i % 3 == 0 and m == n - 1 else []
        md = dict(id=mid, aid=a[0], v=1, metadata=[], to=[frm if out else me], cc=[], bcc=[], **{'from': [me if out else frm]}, replyTo=[], date=mts, files=files, unread=un and m == n - 1, events=[], starred=st, snippet=th['snippet'], threadId=tid, hMsgId=f'{mid}@example.com', subject=s, draft=False, pristine=False, plaintext=False, folder=f, __cls='Message')
        ins('Message', id=mid, accountId=a[0], version=1, data=J(md), headerMessageId=md['hMsgId'], subject=s, date=mts, draft=0, unread=int(md['unread']), starred=st, threadId=tid)
        ins('MessageBody', id=mid, value=BODY % (a[1] if out else p[0]), fetchedAt=now)
for a in ACC:
    b = f'book-{a[0]}'; ins('ContactBook', id=b, accountId=a[0], version=1, data=J(dict(id=b, aid=a[0], v=1, source='carddav', readonly=False, url='https://example.com/dav', __cls='ContactBook')))
    for g in (['Crew', 'Clients'] if a is ACC[0] else ['Studio']):
        ins('ContactGroup', id=f'g-{g}', accountId=a[0], bookId=b, version=1, name=g, data=J(dict(id=f'g-{g}', aid=a[0], v=1, bid=b, name=g, __cls='ContactGroup')))
for i, (n, e, title, org) in enumerate(P + [('Priya Raman','priya@example.org','Pilot','Skyhook'),('Oskar Dahl','oskar@example.net','Bartender','Low Orbit'),('Wren Takeda','wren@example.com','Photographer','Takeda Foto')]):
    a = ACC[0][0]; cid = f'c{i:03d}'; ln, fn = n.split()[-1], ' '.join(n.split()[:-1])
    vcf = '\r\n'.join(['BEGIN:VCARD','VERSION:3.0',f'UID:{cid}',f'FN:{n}',f'N:{ln};{fn};;;',f'ORG:{org}',f'TITLE:{title}',f'EMAIL;TYPE=WORK:{e}',f'TEL;TYPE=CELL:+49 30 5550 {1000+i*37}',f'ADR;TYPE=WORK:;;Neonstrasse {i+4};Berlin;;10115;Germany',f'URL:https://example.com/{ln.lower()}','NOTE:Prefers encrypted channels after 20:00.','END:VCARD',''])
    gi = ['g-Crew'] if i % 2 else ['g-Clients']
    ins('Contact', id=cid, accountId=a, email=e, version=1, refs=5, hidden=0, source='carddav', bookId=f'book-{a}', etag='1', data=J(dict(id=cid, aid=a, v=1, name=n, email=e, h=False, s='carddav', refs=5, gis=gi, bid=f'book-{a}', info=dict(vcf=vcf, href=f'/{cid}.vcf'), __cls='Contact')))
    for g in gi: ins('ContactContactGroup', id=cid, value=g)
    ins('ContactSearch', content_id=cid, content=f'{n} {e}')
CAL = [('cal-ops','Operations','#5ef6ff',0),('cal-crew','Crew','#ff5a52',0),('cal-studio','Studio','#f3e600',1),('cal-personal','Personal','#4ade80',0)]
for o, (i, n, c, k) in enumerate(CAL): ins('Calendar', id=i, accountId=ACC[k][0], data=J(dict(id=i, aid=ACC[k][0], v=1, name=n, description='', read_only=False, owner='owner', path=f'/{i}', color=c, order=o, __cls='Calendar')))
mon = D.datetime.now().replace(hour=0, minute=0, second=0, microsecond=0); mon -= D.timedelta(days=mon.weekday())
EV = [(0,9,0,60,'Grid status briefing',0,1),(0,13,0,90,'Relay board assembly',1,0),(1,10,30,45,'Clinic check-up',3,0),(1,14,0,120,'Prototype review with Juno',2,1),(2,9,30,60,'Route planning',0,0),(2,10,0,60,'Contract redlines',1,1),(2,16,0,60,'Vocal session',2,0),(3,11,0,90,'Rooftop array install',0,1),(3,19,0,120,'Dinner with Mika',3,0),(4,9,0,30,'Stand-up',1,0),(4,15,0,60,'Mix v4 listening',2,1),(5,12,0,180,'Night market run',3,0),(6,18,0,60,'Week prep',0,0),(7,9,0,60,'Grid status briefing',0,0),(9,14,0,60,'Courier hand-off',1,0),(-4,10,0,60,'Antenna survey',0,0),(12,11,0,90,'Launch rehearsal',2,0)]
Z = lambda t: t.astimezone(D.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
def event(i, cal, title, ds, de, s, e, extra=''):
    k = next(c for c in CAL if c[0] == cal); a = ACC[k[3]][0]
    ics = '\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//sample//EN','BEGIN:VEVENT',f'UID:{i}@example.com',f'DTSTAMP:{Z(D.datetime.now())}',ds,de,f'SUMMARY:{title}','LOCATION:Dock 4\\, Level 2','DESCRIPTION:Bring the badge and the spare relay.'] + ([extra] if extra else []) + ['STATUS:CONFIRMED','END:VEVENT','END:VCALENDAR',''])
    ins('Event', id=i, accountId=a, etag='1', calendarId=cal, recurrenceStart=s, recurrenceEnd=e, icsuid=f'{i}@example.com', recurrenceId='', data=J(dict(id=i, aid=a, v=1, cid=cal, ics=ics, icsuid=f'{i}@example.com', rid='', status='CONFIRMED', rs=s, re=e, __cls='Event')))
for i, (d, h, m, dur, t, c, att) in enumerate(EV):
    s = mon + D.timedelta(days=d, hours=h, minutes=m); e = s + D.timedelta(minutes=dur)
    x = '' if not att else 'ORGANIZER;CN=Nova Reyes:mailto:nova@example.com\r\nATTENDEE;CN=Nova Reyes;PARTSTAT=ACCEPTED:mailto:nova@example.com\r\nATTENDEE;CN=Mika Okafor;PARTSTAT=ACCEPTED:mailto:mika@example.net\r\nATTENDEE;CN=Juno Park;PARTSTAT=TENTATIVE:mailto:juno.park@example.net\r\nATTENDEE;CN=Leo Marchetti;PARTSTAT=DECLINED:mailto:leo@example.org'
    event(f'ev{i:03d}', CAL[c][0], t, f'DTSTART:{Z(s)}', f'DTEND:{Z(e)}', int(s.timestamp()), int(e.timestamp()), x)
s = mon + D.timedelta(days=2); e = s + D.timedelta(days=3)
event('ev900', 'cal-crew', 'Sector 9 lockdown', f'DTSTART;VALUE=DATE:{s:%Y%m%d}', f'DTEND;VALUE=DATE:{e:%Y%m%d}', int(s.timestamp()), int(e.timestamp()))
db.commit(); print('seeded', prof)
