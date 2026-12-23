/**
 * The live half of the rehearsal: changes real sharing settings on a few sample files in one spare Google account.
 *
 * Setup, once: paste this file into a new project at script.google.com, run `setup`, approve the prompt,
 * then Deploy > New deployment > Web app, "Execute as: Me", "Who has access: Anyone".
 *
 * It can only touch the files that `setup` creates, and only close the ones the rehearsal marked ready. Callers name
 * a sample by its short id; Drive ids are never accepted from outside. Each change is written down before it is made,
 * and undo opens the file to anyone with the link again, which is how every sample starts.
 */
const SAMPLES = [
  {
    "id": "f005",
    "name": "Visit note Ibarra Cedar Hill.txt",
    "ready": true,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nCedar Hill Clinic visit note\nDate of visit: August 10, 2026\nPatient: Joel Ibarra\nDate of birth: 09/23/1992\nRecord number: MR-198676\n\nFollow-up for chronic kidney disease, stage 3. Patient reports feeling about the same since the last visit.\nPlan: nephrology follow-up in 8 weeks. Return in 4 weeks.\n"
  },
  {
    "id": "f025",
    "name": "Referral Pinewater Tran.txt",
    "ready": true,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nReferral from Cedar Hill Clinic to Pinewater Imaging\nSent: August 4, 2026\n\nWe are sending Faye Tran, born 07/14/1977, for a knee MRI.\nReason: high blood pressure.\nPlease send results to the clinic within 7 days.\n"
  },
  {
    "id": "f042",
    "name": "Millbrook schedule 07.txt",
    "ready": true,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic, appointments for August 27, 2026\n\n8:30  Opal Kaplan  follow-up\n9:15  Bram Farrow  follow-up\n10:00  Kai Finch  medication check\n11:30  Opal Tully  new visit\n13:45  Nico Reyes  new visit\n\nCall anyone who has not confirmed by noon.\n"
  },
  {
    "id": "f047",
    "name": "Millbrook schedule 12.txt",
    "ready": true,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic, appointments for August 19, 2026\n\n8:30  Ezra Farrow  medication check\n9:15  Amir Castell  medication check\n10:00  Ines Whitlock  new visit\n11:30  Arlo Kaplan  medication check\n13:45  Jada Lindqvist  new visit\n\nCall anyone who has not confirmed by noon.\n"
  },
  {
    "id": "f049",
    "name": "Open claims batch 2.txt",
    "ready": true,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nClaims still open, batch 2\nUpdated September 15, 2026\n\nEsme Farrow, claim 87314, $686.00, waiting on insurer\nFaye Ekholm, claim 73971, $1288.00, waiting on insurer\nAnya Ashby, claim 78196, $636.00, waiting on insurer\nAnya Vega, claim 90293, $744.00, patient says already paid\n\nSend corrected claims to Fenwick Claims Service.\n"
  },
  {
    "id": "f001",
    "name": "Visit note Reyes Millbrook.txt",
    "ready": false,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic visit note\nDate of visit: September 17, 2026\nPatient: Kira Reyes\nDate of birth: 04/25/1991\nRecord number: MR-667789\n\nFollow-up for high blood pressure. Patient reports feeling about the same since the last visit.\nPlan: lisinopril 10 mg daily. Return in 6 weeks.\n"
  },
  {
    "id": "f011",
    "name": "Visit note Vance Northfield.txt",
    "ready": false,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nNorthfield Clinic visit note\nDate of visit: May 31, 2026\nPatient: Uma Vance\nDate of birth: 03/22/1948\nRecord number: MR-736893\n\nFollow-up for rheumatoid arthritis. Patient reports feeling about the same since the last visit.\nPlan: methotrexate 15 mg weekly. Return in 8 weeks.\n"
  },
  {
    "id": "f012",
    "name": "Visit note Desai Millbrook.txt",
    "ready": false,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic visit note\nDate of visit: May 16, 2026\nPatient: Pia Desai\nDate of birth: 08/02/1946\nRecord number: MR-454708\n\nFollow-up for asthma. Patient reports feeling about the same since the last visit.\nPlan: albuterol inhaler as needed. Return in 12 weeks.\n"
  },
  {
    "id": "f010",
    "name": "Visit note Alder Cedar Hill.txt",
    "ready": false,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nCedar Hill Clinic visit note\nDate of visit: May 13, 2026\nPatient: Ada Alder\nDate of birth: 12/26/1996\nRecord number: MR-566630\n\nFollow-up for rheumatoid arthritis. Patient reports feeling about the same since the last visit.\nPlan: methotrexate 15 mg weekly. Return in 12 weeks.\n"
  },
  {
    "id": "f016",
    "name": "Visit note Drummond Northfield.txt",
    "ready": false,
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nNorthfield Clinic visit note\nDate of visit: May 26, 2026\nPatient: Otto Drummond\nDate of birth: 10/21/1939\nRecord number: MR-330883\n\nFollow-up for atrial fibrillation. Patient reports feeling about the same since the last visit.\nPlan: apixaban 5 mg twice a day. Return in 4 weeks.\n"
  }
];
const FOLDER = 'Access cleanup rehearsal samples';
const RESET_AFTER_MIN = 15;
const COOLDOWN_SEC = 5;
const props = () => PropertiesService.getScriptProperties();

/** Creates the sample files, each open to anyone with the link. Safe to run twice. */
function setup() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const known = files_();
    const found = DriveApp.getFoldersByName(FOLDER);
    const folder = found.hasNext() ? found.next() : DriveApp.createFolder(FOLDER);
    SAMPLES.forEach(s => {
      if (!known[s.id]) {
        known[s.id] = folder.createFile('SAMPLE ' + s.name, s.text, MimeType.PLAIN_TEXT).getId();
        props().setProperty('files', JSON.stringify(known));
      } else {
        DriveApp.getFileById(known[s.id]).setContent(s.text);
      }
      setPublic_(known[s.id], true);
    });
    props().setProperty('log', '[]');
    Logger.log('Ready: ' + SAMPLES.length + ' sample files.');
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return answer_(() => {
    const log = log_();
    if (log.length && Date.now() - log[log.length - 1].at > RESET_AFTER_MIN * 60000) undo_();
    return state_();
  });
}

function doPost(e) {
  return answer_(() => {
    const body = JSON.parse(e.postData.contents);
    if (body.action !== 'apply' && body.action !== 'undo') throw new Error('Unknown action');
    const ids = body.action === 'apply' ? check_(body.ids) : [];
    const last = Number(props().getProperty('last') || 0);
    if (Date.now() - last < COOLDOWN_SEC * 1000) throw new Error('Someone just changed these files. Try again in a few seconds.');
    props().setProperty('last', String(Date.now()));
    const failed = body.action === 'apply' ? apply_(ids) : undo_();
    return Object.assign(state_(), { failed: failed });
  });
}

/** One request at a time, and errors come back as JSON instead of an HTML page. */
function answer_(work) {
  const lock = LockService.getScriptLock();
  let out;
  try {
    lock.waitLock(20000);
    out = Object.assign({ ok: true }, work());
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

const files_ = () => JSON.parse(props().getProperty('files') || '{}');
const log_ = () => JSON.parse(props().getProperty('log') || '[]');
const save_ = log => props().setProperty('log', JSON.stringify(log));

/** Only samples the rehearsal marked ready may be closed. The page follows the same rule; this enforces it. */
function check_(ids) {
  const ready = new Set(SAMPLES.filter(s => s.ready).map(s => s.id));
  if (!Array.isArray(ids) || !ids.length || ids.some(id => !ready.has(id))) throw new Error('Only the ready sample files can be closed');
  return [...new Set(ids)];
}

/** What Drive itself says about each sample right now. A file Drive cannot read shows as unknown (null). */
function state_() {
  const files = files_();
  return {
    files: SAMPLES.filter(s => files[s.id]).map(s => {
      let open = null;
      try { open = isPublic_(files[s.id]); } catch (err) { /* stays unknown */ }
      return { id: s.id, public: open, url: 'https://drive.google.com/file/d/' + files[s.id] + '/view' };
    }),
    resetAfterMin: RESET_AFTER_MIN,
  };
}

/** Closes files one by one and returns the ids Drive refused. One bad file does not stop the others. */
function apply_(ids) {
  const files = files_();
  return ids.filter(id => {
    try {
      if (!isPublic_(files[id])) return false;
      save_(log_().filter(c => c.id !== id).concat({ id: id, at: Date.now() }));
      setPublic_(files[id], false);
      return false;
    } catch (err) {
      return true;
    }
  });
}

/** Opens every file in the log again. A file leaves the log once Drive has been asked, so one bad file cannot block the rest. */
function undo_() {
  const files = files_();
  return log_().map(c => c.id).filter(id => {
    let bad = false;
    try { setPublic_(files[id], true); } catch (err) { bad = true; }
    save_(log_().filter(c => c.id !== id));
    return bad;
  });
}

function isPublic_(driveId) {
  return DriveApp.getFileById(driveId).getSharingAccess() === DriveApp.Access.ANYONE_WITH_LINK;
}

/** Change the setting, then read it back from Drive. A change that did not take is an error, not a success. */
function setPublic_(driveId, on) {
  // Drive refuses Permission.NONE together with Access.PRIVATE, so a private file is set to PRIVATE + VIEW.
  DriveApp.getFileById(driveId).setSharing(on ? DriveApp.Access.ANYONE_WITH_LINK : DriveApp.Access.PRIVATE, DriveApp.Permission.VIEW);
  if (isPublic_(driveId) !== on) throw new Error('Drive did not accept the change');
}
