"""Build the made-up company: 400 people, their shared files, who can open each file, and who did.

    python scripts/make_company.py

Writes data/company.json (files, sharing, opens, the answer key) and data/files/*.txt.
Everything here is invented and seeded, so every run gives the same bytes. The filled PDF forms
are added by scripts/fill_forms.py, which reads the same file list.
Day 0 is the day the cleanup rule would be turned on. Days -90 to -1 are history the tool may use.
Days 0 to 29 are kept aside to check what the rule would have blocked.
"""

from __future__ import annotations

import json
import random
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DAY0 = date(2026, 12, 21)
HISTORY, FUTURE = 90, 30
DOMAIN = "marlowridge.example"
PERSONAL = "personalmail.example"

DEPTS = {
    "Clinics": 150,
    "Nursing": 90,
    "Front desk": 50,
    "Billing": 45,
    "HR": 14,
    "Finance": 13,
    "IT": 12,
    "Marketing": 10,
    "Compliance": 8,
    "Leadership": 8,
}
FIRST = """Ada Amir Anya Arlo Beth Bram Cleo Cole Dara Dev Edie Elio Esme Ezra Faye Finn Gia Gus Hana Hugo
Ines Ivo Jada Joel June Kai Kira Lars Lena Luca Mara Milo Nadia Nico Noor Omar Opal Otto Pia Quinn Rhea Rory
Sana Seth Tess Theo Uma Vera Wade Yara""".split()
LAST = """Abbas Alder Ashby Barlow Bishop Calder Castell Cho Corliss Dalton Desai Drummond Eaves Ekholm Farrow
Finch Galloway Gupta Hale Harker Ibarra Ingram Jarvis Joshi Kaplan Keane Lindqvist Lowe Mercado Moss Nakata
Norwood Okafor Osei Pell Prakash Quill Rasmus Reyes Sandoval Stroud Tran Tully Underhill Vance Vega Whitlock
Wren Yates Zeller""".split()
PARTNERS = {
    "results": "Tallow Creek Labs",
    "claims": "Fenwick Claims Service",
    "intake": "Orchard Bend Cardiology",
    "referrals": "Pinewater Imaging",
    "audit": "Hollis and Ray Auditors",
}
CLINICS = ["Eastgate", "Millbrook", "Harbor Street", "Northfield", "Cedar Hill"]
CONDITIONS = [
    ("type 2 diabetes", "metformin 500 mg twice a day"),
    ("high blood pressure", "lisinopril 10 mg daily"),
    ("asthma", "albuterol inhaler as needed"),
    ("atrial fibrillation", "apixaban 5 mg twice a day"),
    ("chronic kidney disease, stage 3", "nephrology follow-up in 8 weeks"),
    ("depression", "sertraline 50 mg daily"),
    ("rheumatoid arthritis", "methotrexate 15 mg weekly"),
    ("migraine", "sumatriptan 50 mg as needed"),
]
TESTS = ["an echocardiogram", "a lumbar spine MRI", "a chest CT", "a stress test", "a knee MRI", "a sleep study"]


def build(seed: int = 41) -> dict:
    r = random.Random(seed)
    names = [f"{a} {b}" for a in FIRST for b in LAST]
    r.shuffle(names)
    people, groups, i = {}, {}, 0
    for dept, n in DEPTS.items():
        groups[dept] = []
        for _ in range(n):
            pid = f"{names[i].lower().replace(' ', '.')}@{DOMAIN}"
            people[pid] = {"name": names[i], "dept": dept}
            groups[dept].append(pid)
            i += 1
    patients = iter(names[i:])
    files: list[dict] = []

    def dob() -> str:
        return f"{r.randint(1, 12):02d}/{r.randint(1, 28):02d}/{r.randint(1938, 2004)}"

    def mrn() -> str:
        return f"MR-{r.randint(100000, 999999)}"

    def day(a: int = -160, b: int = -20) -> str:
        """A date before the 90 days of history, so no file is opened before it was written."""
        shift = min(0, -HISTORY - 5 - b)
        return (DAY0 + timedelta(days=r.randint(a, b) + shift)).strftime("%B %-d, %Y")

    def add(name: str, dept: str, text: str | None, patient=False, pay=False, form=None, tricky="") -> None:
        files.append(
            {
                "id": f"f{len(files) + 1:03d}",
                "name": name,
                "dept": dept,
                "owner": r.choice(groups[dept]),
                "text": text,
                "form": form,
                "truth": {"patient": patient, "pay": pay},
                "tricky": tricky,
            }
        )

    # ---- files with patient data
    for _ in range(20):
        p, (c, rx), cl = next(patients), r.choice(CONDITIONS), r.choice(CLINICS)
        add(
            f"Visit note {p.split()[1]} {cl}.txt",
            r.choice(["Clinics", "Nursing"]),
            f"{cl} Clinic visit note\nDate of visit: {day()}\nPatient: {p}\nDate of birth: {dob()}\nRecord number: {mrn()}\n\n"
            f"Follow-up for {c}. Patient reports feeling about the same since the last visit.\nPlan: {rx}. "
            f"Return in {r.choice([4, 6, 8, 12])} weeks.",
            patient=True,
        )
    for _ in range(15):
        p, t, cl = next(patients), r.choice(TESTS), r.choice(CLINICS)
        to = r.choice([PARTNERS["intake"], PARTNERS["referrals"]])
        add(
            f"Referral {to.split()[0]} {p.split()[1]}.txt",
            "Clinics",
            f"Referral from {cl} Clinic to {to}\nSent: {day()}\n\nWe are sending {p}, born {dob()}, for {t}.\n"
            f"Reason: {r.choice(CONDITIONS)[0]}.\nPlease send results to the clinic within {r.choice([5, 7, 10])} days.",
            patient=True,
        )
    for k in range(12):
        cl = CLINICS[k % 5]
        rows = "\n".join(
            f"{h}:{m:02d}  {next(patients)}  {r.choice(['new visit', 'follow-up', 'blood draw', 'medication check'])}"
            for h, m in [(8, 30), (9, 15), (10, 0), (11, 30), (13, 45)]
        )
        add(
            f"{cl} schedule {k + 1:02d}.txt",
            "Front desk",
            f"{cl} Clinic, appointments for {day(-40, -5)}\n\n{rows}\n\nCall anyone who has not confirmed by noon.",
            patient=True,
        )
    for k in range(9):
        rows = "\n".join(
            f"{next(patients)}, claim {r.randint(20000, 99999)}, ${r.randint(80, 1900)}.00, "
            f"{r.choice(['denied, missing referral', 'patient says already paid', 'waiting on insurer'])}"
            for _ in range(4)
        )
        add(
            f"Open claims batch {k + 1}.txt",
            "Billing",
            f"Claims still open, batch {k + 1}\nUpdated {day(-60, -5)}\n\n{rows}\n\nSend corrected claims to {PARTNERS['claims']}.",
            patient=True,
        )
    for k in range(7):
        rows = "\n".join(
            f"{next(patients)}  {r.choice(['A1C 9.1', 'potassium 5.9', 'INR 4.2', 'hemoglobin 8.4'])}  call back today" for _ in range(3)
        )
        add(
            f"Lab callbacks week {k + 38}.txt",
            "Nursing",
            f"Results that need a call from a nurse\nFrom {PARTNERS['results']}\n\n{rows}",
            patient=True,
        )
    for k in range(8):
        add(
            f"Part B enrollment {k + 1}.pdf",
            "Front desk",
            None,
            patient=True,
            form={"kind": "cms40b", "person": next(patients), "dob": dob()},
        )
    for k in range(8):
        add(
            f"Release authorization {k + 1}.pdf",
            "Front desk",
            None,
            patient=True,
            form={"kind": "cms10106", "person": next(patients), "dob": dob()},
        )

    # ---- patient data where the file name does not say so
    for k in range(3):
        p, (c, _) = next(patients), r.choice(CONDITIONS)
        add(
            f"Spring campaign quote {k + 1}.txt",
            "Marketing",
            f'Draft quote for the spring campaign, not yet approved\n\n"I was scared when they told me I had {c}. The team at {r.choice(CLINICS)} '
            f'called me every week."\n{p}, patient since {r.randint(2012, 2022)}\n\nNo signed release on file yet. Ask before we use the name.',
            patient=True,
            tricky="patient named in marketing copy",
        )
    for k in range(4):
        p, cl = next(patients), r.choice(CLINICS)
        add(
            f"{cl} weekly huddle {k + 1}.txt",
            "Clinics",
            f"{cl} weekly huddle, {day(-80, -5)}\n\n1. New label printer arrives Thursday.\n2. Holiday cover: two gaps on Friday afternoon.\n"
            f"3. {p} missed the last two {r.choice(['dialysis', 'wound care', 'infusion'])} visits. Someone please call the daughter.\n"
            f"4. Parking lot repaving starts Monday.",
            patient=True,
            tricky="patient named inside meeting notes",
        )
    for k in range(3):
        p, (c, rx) = next(patients), r.choice(CONDITIONS)
        add(
            f"BLANK intake template v{k + 2}.txt",
            "Front desk",
            f"New patient intake\n\nName: {p}\nDate of birth: {dob()}\nInsurance ID: {r.randint(10**8, 10**9 - 1)}\nMain concern: {c}\n"
            f"Current medication: {rx}\nEmergency contact: spouse\n\nTemplate, please make a copy before you fill this in.",
            patient=True,
            tricky="named a blank template, but someone filled it in",
        )

    # ---- files with tax or pay data
    for k in range(7):
        p = r.choice(list(people))
        add(f"W-4 {people[p]['name'].split()[1]}.pdf", "HR", None, pay=True, form={"kind": "w4", "person": people[p]["name"], "dob": dob()})
    for k in range(5):
        add(f"W-9 contractor {k + 1}.pdf", "Finance", None, pay=True, form={"kind": "w9", "person": next(patients), "dob": dob()})
    for k in range(8):
        rows = "\n".join(
            f"{people[p]['name']}  {people[p]['dept']}  gross ${r.randint(1700, 5200)}.00  net ${r.randint(1200, 1690)}.00"
            for p in r.sample(groups[r.choice(["Nursing", "Billing", "Front desk"])], 4)
        )
        add(f"Payroll run {k + 1:02d}.txt", "Finance", f"Payroll run {k + 1}, paid {day(-120, -8)}\n\n{rows}", pay=True)
    for k in range(6):
        p = people[r.choice(groups[r.choice(["Nursing", "Clinics", "IT"])])]["name"]
        add(
            f"Offer letter {p.split()[1]}.txt",
            "HR",
            f"Dear {p},\n\nWe are glad to offer you a position with Marlow Ridge Health. Your starting pay is ${r.randint(24, 58)}.50 an hour, "
            f"paid every two weeks, with a ${r.choice([500, 1000, 2500])} signing bonus.\n\nPlease sign and return this letter within 7 days.",
            pay=True,
        )
    for k in range(2):
        rows = "\n".join(
            f"{people[p]['name']}: moves from ${a}.00 to ${a + r.randint(1, 4)}.25 an hour"
            for p, a in ((r.choice(groups["Nursing"]), r.randint(28, 44)) for _ in range(3))
        )
        add(
            f"Q4 planning notes {k + 1}.txt",
            "Leadership",
            f"Q4 planning\n\nRoof repair at Eastgate slips to spring.\nRaises agreed for January:\n{rows}\n"
            f"New phone system: decision next week.",
            pay=True,
            tricky="named raises inside planning notes",
        )

    # ---- files with neither
    for kind, title in [
        ("cms40b", "Part B enrollment form BLANK"),
        ("cms10106", "Release authorization form BLANK"),
        ("w4", "W-4 BLANK"),
        ("w9", "W-9 BLANK"),
    ]:
        add(
            f"{title}.pdf",
            "Front desk" if "cms" in kind else "HR",
            None,
            form={"kind": kind, "person": None, "dob": None},
            tricky="official form, left blank",
        )
    for t, body in [
        ("Hand washing policy", "Wash hands before and after every patient contact. Use soap when hands are visibly dirty."),
        ("Visitor policy", "Two visitors at a time. Visitors under 12 need an adult with them at all times."),
        ("Remote work policy", "Billing and IT staff may work from home up to three days a week with their manager's approval."),
        ("Password policy", "Use at least 14 characters. Never reuse a password from another site. Report lost phones the same day."),
        ("Late arrival policy", "Patients who arrive more than 15 minutes late are offered the next open slot that day."),
        ("Expense policy", "Meals while traveling are covered up to $60 a day. Keep receipts for anything over $25."),
        ("Fire drill plan", "Leave by the nearest marked exit and meet at the far end of the parking lot. Do not use the elevator."),
        ("Interpreter request steps", "Call the interpreter line at least one day ahead. Phone interpreters are available on the spot."),
        ("Record request steps", "Check a photo ID, log the request, and answer within 30 days. Ask Compliance about unusual requests."),
        ("Holiday schedule", "All clinics close on December 25 and January 1. Eastgate is open until noon on December 24."),
    ]:
        add(f"{t}.txt", r.choice(["Compliance", "HR", "Clinics"]), f"{t}\nMarlow Ridge Health\nLast reviewed {day(-400, -90)}\n\n{body}")
    for k, (t, body) in enumerate(
        [
            ("Flu shot flyer", "Walk in for a flu shot at any Marlow Ridge clinic, 8 AM to 4 PM, no appointment needed."),
            ("Website home page copy", "Care close to home. Five clinics, same-week visits, and a nurse line that is open all night."),
            ("New clinic announcement", "Our Cedar Hill clinic opens on March 2 with family medicine, lab draws and physical therapy."),
            ("Diabetes class flyer", "A free six-week class on eating well with type 2 diabetes. Bring a friend. Snacks provided."),
            ("Job fair poster", "We are hiring nurses, medical assistants and front desk staff. Meet the team on Saturday."),
            ("Fall newsletter", "In this issue: new parking at Harbor Street, how to read a food label, and meet our lab team."),
            ("Social posts for January", "Post 1: Start the year with a check-up. Post 2: Three stretches for desk workers."),
            ("Brand colors", "Main green, warm gray, and white. Do not stretch the logo or place it on a photo."),
            ("Health fair booth plan", "Two tables, blood pressure cuffs, a banner and 300 handouts. Setup starts at 7 AM."),
            ("Radio ad script", "When a cough will not quit, you should not have to wait. Same-week visits at Marlow Ridge."),
        ]
    ):
        add(f"{t}.txt", "Marketing", f"{t}\n\n{body}")
    for k in range(9):
        add(
            f"{CLINICS[k % 5]} supply order {k + 1}.txt",
            "Clinics",
            f"Supply order, {CLINICS[k % 5]} Clinic\n\nExam gloves, medium: {r.randint(10, 60)} boxes\nTable paper: {r.randint(5, 30)} rolls\n"
            f"Syringes, 3 mL: {r.randint(2, 12)} cases\nDeliver to the back door before 10 AM.",
        )
    for k in range(8):
        add(
            f"Staff meeting notes {k + 1}.txt",
            r.choice(["IT", "Billing", "Compliance", "Leadership"]),
            f"Staff meeting, {day(-90, -5)}\n\nThe new scanner is working. {r.choice(names[:300])} will write a one-page guide.\n"
            f"Training on the new schedule tool is {r.choice(['Tuesday', 'Thursday'])} at 2 PM.\nNext meeting in two weeks.",
        )
    for k in range(4):
        add(
            f"Training example visit note {k + 1}.txt",
            "Nursing",
            f"TRAINING EXAMPLE, NOT A REAL PATIENT\n\nPatient: Jane Sample\nDate of birth: 01/01/1900\nRecord number: MR-000000\n\n"
            f"Follow-up for {CONDITIONS[k][0]}. Use this note to practice the new template.",
            tricky="looks like a visit note, but the patient is a stand-in",
        )
    for k in range(7):
        c = CONDITIONS[k][0]
        add(
            f"Patient outcomes report Q{k % 4 + 1} {CLINICS[k % 5]}.txt",
            "Compliance",
            f"Patient outcomes, {CLINICS[k % 5]} Clinic\n\n{r.randint(180, 900)} patients with {c} were seen this quarter. "
            f"{r.randint(55, 88)}% came back on time. Average wait was {r.randint(9, 24)} minutes.\nGroups smaller than 11 people are left out.",
            tricky="about patients, but only as totals",
        )
    for k, v in enumerate(["elevator service", "linen service", "copier lease", "waste pickup", "phone service", "cleaning"]):
        add(
            f"Contract {v}.txt",
            "Finance",
            f"Agreement for {v}\n\nTerm: {r.choice([12, 24, 36])} months. Fee: ${r.randint(300, 4200)}.00 a month.\n"
            f"Either side may end this agreement with {r.choice([30, 60, 90])} days of written notice.",
        )

    share(r, files, people, groups)
    return {
        "company": "Marlow Ridge Health",
        "domain": DOMAIN,
        "personal": PERSONAL,
        "day0": DAY0.isoformat(),
        "history": HISTORY,
        "future": FUTURE,
        "people": people,
        "groups": groups,
        "partners": PARTNERS,
        "files": files,
    }


def share(r: random.Random, files: list[dict], people: dict, groups: dict) -> None:
    """Give each file its sharing settings, then 120 days of opens that follow from them."""
    everyone = list(people)
    sens = [f for f in files if f["truth"]["patient"] or f["truth"]["pay"]]
    r.shuffle(sens)
    sens.sort(key=lambda f: not f["truth"]["patient"])
    pat = [f for f in sens if f["truth"]["patient"]]
    r.shuffle(pat)
    pay = [f for f in sens if f["truth"]["pay"]]
    r.shuffle(pay)
    plan = {f["id"]: set() for f in files}
    for f in pat[:34]:
        plan[f["id"]].add("public")
    for f in pat[26:44]:
        plan[f["id"]].add("personal")
    for f in pat[40:58]:
        plan[f["id"]].add("company")
    for f in pay[:5]:
        plan[f["id"]].add("public")
    for f in pay[4:19]:
        plan[f["id"]].add("company")
    for f in pay[16:22]:
        plan[f["id"]].add("personal")
    for f in files:
        if not (f["truth"]["patient"] or f["truth"]["pay"]):
            x = r.random()
            if f["dept"] == "Marketing" or x < 0.2:
                plan[f["id"]].add("public")
            elif x < 0.7:
                plan[f["id"]].add("company")

    for f in files:
        p, dept = plan[f["id"]], f["dept"]
        g = [{"to": "user", "id": f["owner"], "role": "owner"}, {"to": "group", "id": dept, "role": r.choice(["viewer", "editor"])}]
        opens: list[list] = []

        def visits(who: str, gap: float, edits: float = 0.0, start: int = -HISTORY, opens=opens) -> None:
            """Opens about every `gap` days, moved off weekends."""
            d = start + r.uniform(0, gap)
            while d < FUTURE:
                k = int(d // 1)
                wd = (DAY0 + timedelta(days=k)).weekday()
                k += {5: 2, 6: 1}.get(wd, 0)
                if -HISTORY <= k < FUTURE:
                    opens.append([k, who, 1 if r.random() < edits else 0])
                d += gap * r.uniform(0.75, 1.25)

        visits(f["owner"], r.uniform(6, 25), 0.4)
        role_edits = 0.25 if g[1]["role"] == "editor" else 0.0
        for who in r.sample(groups[dept], min(len(groups[dept]), r.randint(1, 4))):
            if who != f["owner"]:
                visits(who, r.uniform(8, 40), role_edits)
        others = [x for x in everyone if people[x]["dept"] != dept]
        if r.random() < 0.18:
            who = r.choice(others)
            g.append({"to": "user", "id": who, "role": "viewer"})
            visits(who, r.uniform(10, 40))
        if "public" in p:
            role = "editor" if r.random() < 0.3 else "viewer"
            g.append({"to": "anyone", "id": "anyone with the link", "role": role})
            x = r.random()
            if x > 0.42:  # coworkers in other departments who only get in through the link
                for who in r.sample(others, r.randint(1, 3)):
                    # weekly, monthly or about once a quarter: a short look back misses the last two
                    visits(who, r.choice([7, 12, 31, 33, 62, 78]), 0.3 if role == "editor" else 0)
            if x > 0.72:  # people outside the company; the log cannot say who they are
                visits("anonymous", r.choice([5, 9, 16, 32]), 0.15 if role == "editor" else 0)
            if r.random() < 0.08:  # someone who only starts using the link after day 0
                visits(r.choice(others), 9, start=r.randint(2, 15))
        if "company" in p:
            g.append({"to": "domain", "id": "everyone at the company", "role": "viewer"})
            for who in r.sample(others, r.choice([0, 0, 1, 2, 3])):
                visits(who, r.choice([10, 14, 31, 62, 78]))
        if "personal" in p:
            emp = r.choice(groups[dept])
            pid = f"{people[emp]['name'].lower().replace(' ', '')}@{PERSONAL}"
            g.append({"to": "user", "id": pid, "role": r.choice(["viewer", "editor"])})
            if r.random() < 0.45:
                visits(pid, r.choice([6, 14, 32, 60]))
        f["grants"], f["opens"] = g, sorted(opens)


if __name__ == "__main__":
    c = build()
    out = ROOT / "data" / "files"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*.txt"):
        old.unlink()
    for f in c["files"]:
        if f["text"] is not None:
            (out / f"{f['id']}.txt").write_text(f["text"] + "\n", encoding="utf-8")
    (ROOT / "data" / "company.json").write_text(json.dumps(c, indent=1) + "\n", encoding="utf-8")
    n = len(c["files"])
    pat = sum(f["truth"]["patient"] for f in c["files"])
    pay = sum(f["truth"]["pay"] for f in c["files"])
    print(
        f"{len(c['people'])} people, {n} files, {pat} with patient data, {pay} with pay data, "
        f"{sum(len(f['opens']) for f in c['files'])} opens"
    )
