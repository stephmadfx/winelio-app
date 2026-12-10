// Vérifie le circuit R2 des médias messagerie : URL signée d'envoi → PUT → HEAD → URL de lecture (Range).
// Usage : npx tsx --env-file=.env.local scripts/check-messaging-media.mts
import assert from "node:assert";
import { deleteAvatar, getDownloadUrl, getUploadUrl, headObject } from "../src/lib/r2-avatars.ts";

const key = `messaging/00000000-0000-0000-0000-000000000000/check-${Date.now()}.pdf`;
const body = Buffer.from("%PDF-1.4 test winelio\n");

const put = await fetch(await getUploadUrl(key, "application/pdf", body.length), {
  method: "PUT",
  headers: { "Content-Type": "application/pdf" },
  body,
});
assert.equal(put.status, 200, `PUT refusé : ${put.status} ${await put.text()}`);

const head = await headObject(key);
assert.deepEqual(head, { contentType: "application/pdf", size: body.length });

const get = await fetch(await getDownloadUrl(key, "Présentation.pdf"), { headers: { Range: "bytes=0-3" } });
assert.equal(get.status, 206, "Range non pris en charge");
assert.equal(await get.text(), "%PDF");
assert.match(get.headers.get("content-disposition") || "", /inline/);

await deleteAvatar(key);
assert.equal(await headObject(key), null);
console.log("OK : envoi signé, vérification, lecture partielle et suppression fonctionnent.");
