import { test } from "node:test";
import assert from "node:assert/strict";
import { ServicoDeTokens } from "../src/tokens.js";

function servico() {
  let relogio = 1_000_000;
  let contador = 0;
  const s = new ServicoDeTokens({
    segredo: "segredo-de-teste-com-mais-de-16",
    acessoSegundos: 900,
    renovacaoSegundos: 604800,
    agora: () => relogio,
    novoId: () => `id-${++contador}`,
  });
  return { s, avancar: (seg) => { relogio += seg; } };
}

test("entrada emite acesso válido com usuário e prazo", () => {
  const { s } = servico();
  const { acesso } = s.entrar("luis");
  const r = s.validarAcesso(acesso);
  assert.equal(r.valido, true);
  assert.equal(r.dados.sub, "luis");
  assert.equal(r.dados.exp - r.dados.iat, 900);
});

test("token de acesso adulterado é recusado pela assinatura", () => {
  const { s } = servico();
  const { acesso } = s.entrar("luis");
  const partes = acesso.split(".");
  const cargaFalsa = Buffer.from(JSON.stringify({ sub: "admin", exp: 9999999999 })).toString("base64url");
  const falso = `${partes[0]}.${cargaFalsa}.${partes[2]}`;
  assert.deepEqual(s.validarAcesso(falso), { valido: false, motivo: "assinatura" });
});

test("token de acesso expira no prazo", () => {
  const { s, avancar } = servico();
  const { acesso } = s.entrar("luis");
  avancar(901);
  assert.equal(s.validarAcesso(acesso).motivo, "expirado");
});

test("formato inválido é recusado sem exceção", () => {
  const { s } = servico();
  assert.equal(s.validarAcesso("qualquer-coisa").motivo, "formato");
  assert.equal(s.validarAcesso("").motivo, "formato");
  assert.equal(s.validarAcesso(null).motivo, "formato");
});

test("renovação troca o token e mantém a família", () => {
  const { s } = servico();
  const entrada = s.entrar("luis");
  const r = s.renovar(entrada.renovacao);
  assert.equal(r.ok, true);
  assert.notEqual(r.renovacao, entrada.renovacao);
  assert.equal(r.familia, entrada.familia);
  assert.equal(s.validarAcesso(r.acesso).valido, true);
});

test("reuso do token gasto revoga a família inteira", () => {
  const { s } = servico();
  const entrada = s.entrar("luis");
  const r = s.renovar(entrada.renovacao);
  assert.equal(r.ok, true);
  // O token antigo aparece de novo: sinal de cópia.
  const reuso = s.renovar(entrada.renovacao);
  assert.equal(reuso.ok, false);
  assert.equal(reuso.motivo, "reuso-detectado");
  // Nem o token novo da família funciona mais.
  assert.equal(s.renovar(r.renovacao).motivo, "familia-revogada");
  assert.equal(s.familiaRevogada(entrada.familia), true);
});

test("token de renovação desconhecido é recusado", () => {
  const { s } = servico();
  assert.equal(s.renovar("nao-existe").motivo, "desconhecido");
});

test("token de renovação expira no prazo longo", () => {
  const { s, avancar } = servico();
  const entrada = s.entrar("luis");
  avancar(604801);
  assert.equal(s.renovar(entrada.renovacao).motivo, "expirado");
});

test("sair revoga a família", () => {
  const { s } = servico();
  const entrada = s.entrar("luis");
  assert.equal(s.sair(entrada.renovacao), true);
  assert.equal(s.renovar(entrada.renovacao).motivo, "familia-revogada");
  assert.equal(s.sair("nao-existe"), false);
});

test("famílias diferentes não se afetam", () => {
  const { s } = servico();
  const a = s.entrar("luis");
  const b = s.entrar("luis");
  s.sair(a.renovacao);
  assert.equal(s.renovar(b.renovacao).ok, true);
});

test("segredo curto é recusado na construção", () => {
  assert.throws(() => new ServicoDeTokens({ segredo: "curto" }), /16 caracteres/);
});

test("renovação precisa durar mais que o acesso", () => {
  assert.throws(
    () => new ServicoDeTokens({ segredo: "segredo-com-mais-de-16-chars", acessoSegundos: 100, renovacaoSegundos: 100 }),
    /durar mais/,
  );
});

test("cadeia de renovações funciona várias vezes", () => {
  const { s } = servico();
  let atual = s.entrar("luis");
  for (let i = 0; i < 5; i++) {
    const r = s.renovar(atual.renovacao);
    assert.equal(r.ok, true);
    atual = r;
  }
});

test("usuário vazio é recusado", () => {
  const { s } = servico();
  assert.throws(() => s.entrar(""), /obrigatório/);
});
