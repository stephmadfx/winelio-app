const assert = require("node:assert/strict");
const { test } = require("node:test");
const { buildPendingAccountReminderEmail: build } = require("../../src/lib/pending-account-reminder-email.ts");

for (const reminderNumber of [1, 2, 3]) {
  for (const emailConfirmed of [true, false]) {
    test(`relance ${reminderNumber}, adresse confirmée : ${emailConfirmed}`, () => {
      const email = build({ reminderNumber, emailConfirmed, firstName: "Anne <test>",
        sponsorName: "A & B", confirmLink: "https://example.org/?a=1&b=2" });
      for (const part of [email.html, email.text]) {
        assert.equal(part.includes("est bien confirmée"), emailConfirmed);
        assert.equal(part.includes("confirmer votre adresse"), !emailConfirmed);
        assert.match(part, /Créez votre mot de passe.*deuxième fois/);
        assert.match(part, /acceptez les conditions générales d’utilisation \(CGU\) et la politique de confidentialité/);
        assert.match(part, /Cliquez sur « Activer mon compte »/);
        assert.match(part, /Finaliser mon inscription/);
        assert.equal(part.includes("plus de rappel automatique"), reminderNumber === 3);
      }
      assert.doesNotMatch(email.html, /<test>/);
      assert.match(email.html, /A &amp; B/);
      assert.equal(email.html.match(/href="https:\/\/example.org\/\?a=1&amp;b=2"/g)?.length, 2);
    });
  }
}
