import { ServicoDeTokens } from "../src/tokens.js";

const servico = new ServicoDeTokens({ segredo: process.env.JWT_SEGREDO ?? "segredo-de-exemplo-troque-em-producao" });

const entrada = servico.entrar("luis");
console.log("acesso válido:", servico.validarAcesso(entrada.acesso).valido);

const renovado = servico.renovar(entrada.renovacao);
console.log("renovou e trocou o token:", renovado.ok, renovado.renovacao !== entrada.renovacao);

// Reuso do token antigo: família revogada.
console.log("reuso detectado:", servico.renovar(entrada.renovacao).motivo);
console.log("token novo também caiu:", servico.renovar(renovado.renovacao).motivo);
