const crypto = require("crypto");

/**
 * NOTE: SHA-1 password hashing is implemented strictly to satisfy the explicit
 * project requirement ("SHA1 (project requirement only)").
 * Do NOT use SHA-1 for passwords in production; prefer Argon2id, bcrypt, or scrypt.
 */
function sha1Hash(plainText) {
  return crypto.createHash("sha1").update(String(plainText), "utf8").digest("hex");
}

function verifyPassword(plainText, storedHash) {
  if (!plainText || !storedHash) return false;
  const computed = Buffer.from(sha1Hash(plainText), "hex");
  const expected = Buffer.from(String(storedHash), "hex");
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

module.exports = { sha1Hash, verifyPassword };
