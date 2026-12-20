// Laboratório de autenticação com JWT e renovação de token.
//
// Ideia central: o token de acesso é curto e assinado (ninguém precisa
// consultar o servidor para validar), e o token de renovação é longo,
// opaco, guardado no servidor e trocado a cada uso (rotação). Se um
// token de renovação já usado aparecer de novo, alguém copiou o token:
// a família inteira é revogada e a pessoa precisa entrar de novo.
//
// Sem dependências: assinatura HMAC-SHA256 com o módulo crypto do Node.

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

function base64url(texto) {
  return Buffer.from(texto, "utf8").toString("base64url");
}

function deBase64url(texto) {
  return Buffer.from(texto, "base64url").toString("utf8");
}

export class ServicoDeTokens {
  constructor({
    segredo,
    acessoSegundos = 15 * 60,
    renovacaoSegundos = 7 * 24 * 60 * 60,
    agora = () => Math.floor(Date.now() / 1000),
    novoId = () => randomUUID(),
  } = {}) {
    if (!segredo || String(segredo).length < 16) {
      throw new Error("segredo precisa ter pelo menos 16 caracteres");
    }
    if (acessoSegundos <= 0 || renovacaoSegundos <= acessoSegundos) {
      throw new Error("renovação precisa durar mais que o acesso");
    }
    this.segredo = String(segredo);
    this.acessoSegundos = acessoSegundos;
    this.renovacaoSegundos = renovacaoSegundos;
    this.agora = agora;
    this.novoId = novoId;
    // token de renovação -> { familia, usuario, expiraEm, usado }
    this.renovacoes = new Map();
    this.familiasRevogadas = new Set();
  }

  assinar(corpo) {
    return createHmac("sha256", this.segredo).update(corpo).digest("base64url");
  }

  emitirAcesso(usuario, familia) {
    const iat = this.agora();
    const cabecalho = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const carga = base64url(JSON.stringify({
      sub: usuario,
      fam: familia,
      iat,
      exp: iat + this.acessoSegundos,
    }));
    const corpo = `${cabecalho}.${carga}`;
    return `${corpo}.${this.assinar(corpo)}`;
  }

  emitirRenovacao(usuario, familia) {
    const token = this.novoId();
    this.renovacoes.set(token, {
      familia,
      usuario,
      expiraEm: this.agora() + this.renovacaoSegundos,
      usado: false,
    });
    return token;
  }

  // Entrada: cria uma família nova de tokens para o usuário.
  entrar(usuario) {
    if (!usuario) throw new Error("usuário é obrigatório");
    const familia = this.novoId();
    return {
      acesso: this.emitirAcesso(usuario, familia),
      renovacao: this.emitirRenovacao(usuario, familia),
      familia,
    };
  }

  // Valida o token de acesso sem consultar o servidor: assinatura e prazo.
  validarAcesso(token) {
    const partes = String(token ?? "").split(".");
    if (partes.length !== 3) return { valido: false, motivo: "formato" };
    const [cabecalho, carga, assinatura] = partes;
    const esperada = this.assinar(`${cabecalho}.${carga}`);
    const a = Buffer.from(assinatura);
    const b = Buffer.from(esperada);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { valido: false, motivo: "assinatura" };
    }
    let dados;
    try {
      dados = JSON.parse(deBase64url(carga));
    } catch {
      return { valido: false, motivo: "formato" };
    }
    if (this.agora() >= dados.exp) return { valido: false, motivo: "expirado", dados };
    return { valido: true, dados };
  }

  // Renovação com rotação: o token apresentado é gasto e um novo nasce.
  // Reuso de token gasto revoga a família inteira.
  renovar(tokenRenovacao) {
    const registro = this.renovacoes.get(tokenRenovacao);
    if (!registro) return { ok: false, motivo: "desconhecido" };
    if (this.familiasRevogadas.has(registro.familia)) {
      return { ok: false, motivo: "familia-revogada" };
    }
    if (registro.usado) {
      this.familiasRevogadas.add(registro.familia);
      return { ok: false, motivo: "reuso-detectado", familia: registro.familia };
    }
    if (this.agora() >= registro.expiraEm) {
      return { ok: false, motivo: "expirado" };
    }
    registro.usado = true;
    return {
      ok: true,
      acesso: this.emitirAcesso(registro.usuario, registro.familia),
      renovacao: this.emitirRenovacao(registro.usuario, registro.familia),
      familia: registro.familia,
    };
  }

  // Saída: revoga a família do token apresentado.
  sair(tokenRenovacao) {
    const registro = this.renovacoes.get(tokenRenovacao);
    if (!registro) return false;
    this.familiasRevogadas.add(registro.familia);
    return true;
  }

  familiaRevogada(familia) {
    return this.familiasRevogadas.has(familia);
  }
}
