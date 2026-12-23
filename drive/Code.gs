/**
 * The live half of the rehearsal: changes real sharing settings on a few sample files in one spare Google account.
 *
 * Setup, once: paste this file into a new project at script.google.com, run `setup`, approve the prompt,
 * then Deploy > New deployment > Web app, "Execute as: Me", "Who has access: Anyone".
 *
 * It can only touch the files that `setup` creates. Callers name a sample by its short id; Drive ids are never
 * accepted from outside. Every change is written down first, so undo puts back exactly what was there.
 */
const SAMPLES = [
  {
    "id": "f005",
    "name": "Visit note Ibarra Cedar Hill.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nCedar Hill Clinic visit note\nDate of visit: October 24, 2026\nPatient: Joel Ibarra\nDate of birth: 09/23/1992\nRecord number: MR-198676\n\nFollow-up for chronic kidney disease, stage 3. Patient reports feeling about the same since the last visit.\nPlan: nephrology follow-up in 8 weeks. Return in 4 weeks.\n"
  },
  {
    "id": "f025",
    "name": "Referral Pinewater Tran.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nReferral from Cedar Hill Clinic to Pinewater Imaging\nSent: October 18, 2026\n\nWe are sending Faye Tran, born 07/14/1977, for a knee MRI.\nReason: high blood pressure.\nPlease send results to the clinic within 7 days.\n"
  },
  {
    "id": "f042",
    "name": "Millbrook schedule 07.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic, appointments for November 25, 2026\n\n8:30  Opal Kaplan  follow-up\n9:15  Bram Farrow  follow-up\n10:00  Kai Finch  medication check\n11:30  Opal Tully  new visit\n13:45  Nico Reyes  new visit\n\nCall anyone who has not confirmed by noon.\n"
  },
  {
    "id": "f047",
    "name": "Millbrook schedule 12.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic, appointments for November 17, 2026\n\n8:30  Ezra Farrow  medication check\n9:15  Amir Castell  medication check\n10:00  Ines Whitlock  new visit\n11:30  Arlo Kaplan  medication check\n13:45  Jada Lindqvist  new visit\n\nCall anyone who has not confirmed by noon.\n"
  },
  {
    "id": "f049",
    "name": "Open claims batch 2.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nClaims still open, batch 2\nUpdated December 14, 2026\n\nEsme Farrow, claim 87314, $686.00, waiting on insurer\nFaye Ekholm, claim 73971, $1288.00, waiting on insurer\nAnya Ashby, claim 78196, $636.00, waiting on insurer\nAnya Vega, claim 90293, $744.00, patient says already paid\n\nSend corrected claims to Fenwick Claims Service.\n"
  },
  {
    "id": "f001",
    "name": "Visit note Reyes Millbrook.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic visit note\nDate of visit: December 1, 2026\nPatient: Kira Reyes\nDate of birth: 04/25/1991\nRecord number: MR-667789\n\nFollow-up for high blood pressure. Patient reports feeling about the same since the last visit.\nPlan: lisinopril 10 mg daily. Return in 6 weeks.\n"
  },
  {
    "id": "f011",
    "name": "Visit note Vance Northfield.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nNorthfield Clinic visit note\nDate of visit: August 14, 2026\nPatient: Uma Vance\nDate of birth: 03/22/1948\nRecord number: MR-736893\n\nFollow-up for rheumatoid arthritis. Patient reports feeling about the same since the last visit.\nPlan: methotrexate 15 mg weekly. Return in 8 weeks.\n"
  },
  {
    "id": "f012",
    "name": "Visit note Desai Millbrook.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nMillbrook Clinic visit note\nDate of visit: July 30, 2026\nPatient: Pia Desai\nDate of birth: 08/02/1946\nRecord number: MR-454708\n\nFollow-up for asthma. Patient reports feeling about the same since the last visit.\nPlan: albuterol inhaler as needed. Return in 12 weeks.\n"
  },
  {
    "id": "f010",
    "name": "Visit note Alder Cedar Hill.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nCedar Hill Clinic visit note\nDate of visit: July 27, 2026\nPatient: Ada Alder\nDate of birth: 12/26/1996\nRecord number: MR-566630\n\nFollow-up for rheumatoid arthritis. Patient reports feeling about the same since the last visit.\nPlan: methotrexate 15 mg weekly. Return in 12 weeks.\n"
  },
  {
    "id": "f016",
    "name": "Visit note Drummond Northfield.txt",
    "text": "SAMPLE FILE. Every person and detail below is made up.\n\nNorthfield Clinic visit note\nDate of visit: August 9, 2026\nPatient: Otto Drummond\nDate of birth: 10/21/1939\nRecord number: MR-330883\n\nFollow-up for atrial fibrillation. Patient reports feeling about the same since the last visit.\nPlan: apixaban 5 mg twice a day. Return in 4 weeks.\n"
  }
];
const FOLDER = 'Access cleanup rehearsal samples';
const RESET_AFTER_MIN = 15;
const props = () => PropertiesService.getScriptProperties();

/** Creates the sample files, each open to anyone with the link. Safe to run twice. */
function setup() {
  const known = JSON.parse(props().getProperty('files') || '{}');
  const found = DriveApp.getFoldersByName(FOLDER);
  const folder = found.hasNext() ? found.next() : DriveApp.createFolder(FOLDER);
  SAMPLES.forEach(s => {
    if (!known[s.id]) {
      known[s.id] = folder.createFile('SAMPLE ' + s.name, s.text, MimeType.PLAIN_TEXT).getId();
      props().setProperty('files', JSON.stringify(known));
    }
    setPublic_(known[s.id], true);
  });
  props().setProperty('log', '[]');
  Logger.log('Ready: ' + SAMPLES.length + ' sample files.');
}

function doGet() { return answer_(() => state_()); }

function doPost(e) {
  return answer_(() => {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'apply') return apply_(body.ids);
    if (body.action === 'undo') return undo_();
    throw new Error('Unknown action');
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

/** What Drive itself says about each sample right now. */
function state_() {
  const log = log_();
  if (log.length && Date.now() - log[log.length - 1].at > RESET_AFTER_MIN * 60000) undo_();
  const files = files_();
  return {
    files: SAMPLES.filter(s => files[s.id]).map(s => ({
      id: s.id, public: isPublic_(files[s.id]), url: 'https://drive.google.com/file/d/' + files[s.id] + '/view',
    })),
    log: log_(),
    resetAfterMin: RESET_AFTER_MIN,
  };
}

function apply_(ids) {
  const files = files_();
  if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== 'string' || !Object.hasOwn(files, id))) {
    throw new Error('Unknown sample file');
  }
  [...new Set(ids)].forEach(id => {
    if (!isPublic_(files[id])) return;
    const log = log_();
    log.push({ id: id, at: Date.now(), before: 'anyone with the link can view', after: 'private' });
    props().setProperty('log', JSON.stringify(log));
    setPublic_(files[id], false);
  });
  return state_();
}

function undo_() {
  const files = files_();
  log_().slice().reverse().forEach(c => setPublic_(files[c.id], true));
  props().setProperty('log', '[]');
  return state_();
}

function isPublic_(driveId) {
  return DriveApp.getFileById(driveId).getSharingAccess() === DriveApp.Access.ANYONE_WITH_LINK;
}

/** Change the setting, then read it back from Drive. A change that did not take is an error, not a success. */
function setPublic_(driveId, on) {
  const file = DriveApp.getFileById(driveId);
  if (on) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  else file.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  if (isPublic_(driveId) !== on) throw new Error('Drive did not accept the change');
}
