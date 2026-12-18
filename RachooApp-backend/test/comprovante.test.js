import test from "node:test";
import assert from "node:assert/strict";
import { tipoDoArquivo } from "../src/controllers/comprovante.controller.js";

const bytes = (...partes) => Buffer.concat(partes.map(p => (typeof p === "string" ? Buffer.from(p, "latin1") : Buffer.from(p))));

test("tipo do comprovante vem dos bytes, não do nome", () => {
  assert.equal(tipoDoArquivo(bytes([0xff, 0xd8, 0xff, 0xe0], "0000000000")), "image/jpeg");
  assert.equal(tipoDoArquivo(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "0000")), "image/png");
  assert.equal(tipoDoArquivo(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 ")), "image/webp");
  assert.equal(tipoDoArquivo(bytes("%PDF-1.7\n000000")), "application/pdf");
  assert.equal(tipoDoArquivo(bytes("<html><script>")), null);
  assert.equal(tipoDoArquivo(bytes("GIF89a000000")), null);
  assert.equal(tipoDoArquivo(Buffer.alloc(3)), null);
  assert.equal(tipoDoArquivo("não é buffer"), null);
});
