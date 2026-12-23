# Access cleanup rehearsal

Rehearse a file-sharing cleanup rule before turning it on: see who would lose access, apply it to a real Google Drive, and undo it.

Live page: https://pranavgudise.dev/access-cleanup-rehearsal/

Turning on a rule like "remove public links from files with patient data" is easy. The hard part is that somebody, somewhere, was using the link. This tool looks at who opened each file and puts every file the rule would touch into one of three groups:

| Group | What it means | What happens |
|---|---|---|
| Ready | Nobody who used the file would lose access | Tell the owner, then make the change |
| Give access first | Coworkers get in only through the setting being removed | Add them by name, then make the change |
| Ask the owner | Someone outside the company used it | Nothing changes until the owner answers |

## What is in here

- `docs/engine.js`: four cleanup rules and the rehearsal, plain JavaScript, used by the page and the tests.
- `drive/Code.gs`: a Google Apps Script web app that closes and reopens ten sample files in a real Google Drive. It writes each change down first, reads the setting back from Drive, and can only close the samples the rehearsal marked ready.
- `scripts/read_files.py`: Claude (`claude-opus-5-6`, Batches API) decides which files hold patient data or tax and pay data. A yes counts only if the words it quotes are in the file.
- `scripts/make_company.py`, `scripts/fill_forms.py`: the made-up company and its files.

## Results

One rule, "remove public links from files with patient data", touches 34 files. Looking back 90 days, 13 are ready, 14 need coworkers added first, and 7 wait for an owner. I checked it against 30 later days the tool never sees.

| | Turned on at once | Rehearsed first |
|---|---|---|
| Opens refused on the 27 files both change | 41 | 9 |
| People refused on those files | 24 | 5 |
| Public links still open, waiting on an owner | 0 | 7 |

"Rehearsed" assumes the approvals come the same day. On the 7 files left open, turning the rule on at once would refuse another 47 opens, some of them from people who should not have the file at all, so I count those apart.

A shorter look back is worse: at 30 days the rehearsed count is 18, because people who open a file monthly or quarterly are missed. I chose how often the made-up staff open files, with many of them on monthly or quarterly habits, so the direction is worth knowing and the size is not evidence about real companies.

Claude's labels matched the answer key on all 175 files in each of three runs, $2.01 in total. The files are short and invented, and I wrote the key, so expect real files to be harder.

## What is made up and what is real

The company, its 400 people, its files, the sharing settings and every open are invented (`scripts/make_company.py`, seeded). So the counts show how the tool behaves, not how often this happens at a real company. The blank W-4, W-9, CMS-40B and CMS-10106 are the official forms, filled in with made-up people and numbers from ranges that are never issued. The ten files in Google Drive are real Drive files with made-up content.

## Run it

```bash
node --test tests/*.test.js          # engine and Drive script, nothing to install
pip install -r requirements.txt
python scripts/make_company.py       # same bytes every time
python scripts/fill_forms.py
python scripts/read_files.py run1    # needs ANTHROPIC_API_KEY, about $0.70
python scripts/merge_runs.py
node scripts/make_drive.js
node scripts/build_page.js
```

To use your own Drive samples, follow the steps at the top of `drive/Code.gs` and put the web app address in `docs/live.json`.
