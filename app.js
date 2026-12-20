// Simulação da regra de src/tokens.js: rotação e detecção de reuso.
let familia = null, atual = null, antigo = null, contador = 0;
const $ = (id) => document.getElementById(id);
function registrar(texto, classe) {
  const linha = document.createElement("div");
  linha.className = "linha-log " + classe;
  linha.innerHTML = '<span class="ponto"></span>';
  linha.append(document.createTextNode(texto));
  $("log").prepend(linha);
}
function selo(id, texto, classe) {
  const el = $(id);
  el.className = "selo " + classe;
  el.innerHTML = '<span class="ponto"></span>';
  el.append(document.createTextNode(texto));
}
function emitir() {
  contador++;
  antigo = atual;
  atual = "renovacao-" + familia + "-" + contador;
  $("acesso").textContent = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJsdWlzIiwiZXhwIjo...assinatura-" + contador;
  $("renovacao").textContent = atual;
  selo("estado-acesso", "válido por 15 minutos", "baixa");
  selo("estado-renovacao", "válido, ainda não usado", "media");
}
$("entrar").onclick = () => {
  familia = Math.random().toString(36).slice(2, 8);
  contador = 0; atual = null; antigo = null;
  emitir();
  $("renovar").disabled = false; $("sair").disabled = false; $("reusar").disabled = true;
  registrar("Entrada feita. Família " + familia + " criada com acesso de 15 minutos e renovação de 7 dias.", "ok");
};
$("renovar").onclick = () => {
  emitir();
  $("reusar").disabled = false;
  registrar("Renovação aceita: o token anterior foi gasto e um novo foi emitido.", "ok");
};
$("reusar").onclick = () => {
  selo("estado-acesso", "família revogada", "alta");
  selo("estado-renovacao", "família revogada", "alta");
  $("renovar").disabled = true; $("reusar").disabled = true; $("sair").disabled = true;
  registrar("Reuso detectado: o token gasto (" + antigo + ") voltou. Família " + familia + " revogada por inteiro, é preciso entrar de novo.", "bloqueada");
};
$("sair").onclick = () => {
  selo("estado-acesso", "sessão encerrada", "alta");
  selo("estado-renovacao", "família revogada", "alta");
  $("renovar").disabled = true; $("reusar").disabled = true; $("sair").disabled = true;
  registrar("Saída feita: a família " + familia + " foi revogada no servidor.", "ok");
};
