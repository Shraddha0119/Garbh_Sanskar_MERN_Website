/*
  Sends the website's emails (OTP codes, contact messages) from this Gmail account.
  Runs on script.google.com, signed in as garbhsanskarcenter@gmail.com. Free: 100 emails a day.

  Setup:
  1. Paste this file into a new project on script.google.com and save.
  2. Choose "setup" above, press Run and allow access. Copy the secret from the log.
  3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
  4. On Render set GMAIL_SCRIPT_URL (the web app URL) and GMAIL_SCRIPT_SECRET (the secret).
*/
function setup() {
  const store = PropertiesService.getScriptProperties();
  let secret = store.getProperty('SECRET');
  if (!secret) {
    secret = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    store.setProperty('SECRET', secret);
  }
  console.log('GMAIL_SCRIPT_SECRET (do not share): ' + secret);
  console.log('Emails left today: ' + MailApp.getRemainingDailyQuota());
}

function doPost(e) {
  const reply = (data) =>
    ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  try {
    const mail = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    // Only the website knows the secret, so nobody else can send from this Gmail.
    if (!secret || mail.secret !== secret) return reply({ ok: false, error: 'Wrong secret' });
    // One person per email.
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(String(mail.to))) return reply({ ok: false, error: 'Bad address' });
    const message = { to: mail.to, subject: mail.subject, body: mail.text, name: 'Garbh Sanskar' };
    if (mail.html) message.htmlBody = mail.html;
    if (mail.replyTo) message.replyTo = mail.replyTo;
    MailApp.sendEmail(message);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  }
}
